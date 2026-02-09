//! WebSocket client — connects to OpenClaw gateway, handles Ed25519 auth,
//! sends RPC requests, and dispatches events via channels.
//!
//! Architecture: one tokio task owns the WebSocket. It communicates with the
//! rest of the app through two channel pairs:
//!   - `cmd_tx/cmd_rx`: outbound commands (RPC calls) from app → WS
//!   - `evt_tx`:        inbound events from WS → app

use crate::device::DeviceIdentity;
use crate::protocol::*;
use futures_util::{SinkExt, StreamExt};
use serde_json::Value;
use std::collections::HashMap;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::{mpsc, oneshot};
use tokio_tungstenite::tungstenite::Message;

// ── Public types ─────────────────────────────────────────────────────

/// Events sent from the WS task to the main app.
#[derive(Debug)]
pub enum ClientEvent {
    /// Connection state changed.
    ConnectionStatus(ConnectionState),
    /// Gateway event received.
    GatewayEvent {
        event: String,
        payload: Option<Value>,
    },
    /// Hello-ok received with full payload.
    HelloOk(Box<HelloOk>),
    /// Error from the WS layer.
    Error(String),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ConnectionState {
    Connecting,
    Connected,
    Disconnected,
    Reconnecting,
}

/// An outbound RPC command.
struct RpcCommand {
    method: String,
    params: Option<Value>,
    reply: oneshot::Sender<Result<Value, String>>,
}

// ── Client settings ──────────────────────────────────────────────────

#[derive(Debug, Clone)]
pub struct ClientSettings {
    pub url: String,
    pub token: Option<String>,
    pub scopes: Vec<String>,
    pub max_reconnect_attempts: u32,
    pub base_delay_ms: u64,
    pub max_delay_ms: u64,
}

impl Default for ClientSettings {
    fn default() -> Self {
        Self {
            url: "ws://127.0.0.1:18789".into(),
            token: None,
            scopes: vec![
                "operator.read".into(),
                "operator.write".into(),
                "operator.approvals".into(),
            ],
            max_reconnect_attempts: 5,
            base_delay_ms: 1000,
            max_delay_ms: 30000,
        }
    }
}

// ── Client handle ────────────────────────────────────────────────────

/// Cloneable sender for RPC calls. Safe to share.
#[derive(Clone)]
pub struct ClientHandle {
    cmd_tx: mpsc::Sender<RpcCommand>,
}

impl ClientHandle {
    /// Call an RPC method and await the response.
    pub async fn call(
        &self,
        method: impl Into<String>,
        params: Option<Value>,
    ) -> Result<Value, String> {
        let (tx, rx) = oneshot::channel();
        let cmd = RpcCommand {
            method: method.into(),
            params,
            reply: tx,
        };
        self.cmd_tx
            .send(cmd)
            .await
            .map_err(|_| "client task gone".to_string())?;
        rx.await.map_err(|_| "client task dropped reply".to_string())?
    }
}

/// Receiver for gateway events. Not cloneable — only one consumer.
pub struct ClientEventReceiver {
    pub evt_rx: mpsc::Receiver<ClientEvent>,
}

// ── Spawn ────────────────────────────────────────────────────────────

/// Spawn the WebSocket client as a background tokio task.
/// Returns a `ClientHandle` (for RPCs) and `ClientEventReceiver` (for events).
pub fn spawn_client(settings: ClientSettings, device: Arc<DeviceIdentity>) -> (ClientHandle, ClientEventReceiver) {
    let (cmd_tx, cmd_rx) = mpsc::channel::<RpcCommand>(64);
    let (evt_tx, evt_rx) = mpsc::channel::<ClientEvent>(256);

    tokio::spawn(client_task(settings, device, cmd_rx, evt_tx));

    (ClientHandle { cmd_tx }, ClientEventReceiver { evt_rx })
}

// ── Client task ──────────────────────────────────────────────────────

async fn client_task(
    settings: ClientSettings,
    device: Arc<DeviceIdentity>,
    mut cmd_rx: mpsc::Receiver<RpcCommand>,
    evt_tx: mpsc::Sender<ClientEvent>,
) {
    let mut attempt: u32 = 0;

    loop {
        let _ = evt_tx
            .send(ClientEvent::ConnectionStatus(if attempt == 0 {
                ConnectionState::Connecting
            } else {
                ConnectionState::Reconnecting
            }))
            .await;

        match run_connection(&settings, &device, &mut cmd_rx, &evt_tx).await {
            Ok(()) => {
                // Clean disconnect — don't reconnect
                let _ = evt_tx
                    .send(ClientEvent::ConnectionStatus(ConnectionState::Disconnected))
                    .await;
                break;
            }
            Err(e) => {
                let _ = evt_tx.send(ClientEvent::Error(e.clone())).await;
                attempt += 1;
                if attempt > settings.max_reconnect_attempts {
                    let _ = evt_tx
                        .send(ClientEvent::ConnectionStatus(ConnectionState::Disconnected))
                        .await;
                    break;
                }
                let delay = std::cmp::min(
                    settings.base_delay_ms * 2u64.pow(attempt - 1),
                    settings.max_delay_ms,
                );
                tokio::time::sleep(Duration::from_millis(delay)).await;
            }
        }
    }
}

/// Run a single WebSocket connection. Returns Ok(()) on clean close,
/// Err on failure (will trigger reconnect).
async fn run_connection(
    settings: &ClientSettings,
    device: &DeviceIdentity,
    cmd_rx: &mut mpsc::Receiver<RpcCommand>,
    evt_tx: &mpsc::Sender<ClientEvent>,
) -> Result<(), String> {
    // Validate URL, then pass as &str (connect_async doesn't impl IntoClientRequest for Url)
    let _parsed = url::Url::parse(&settings.url).map_err(|e| format!("bad URL: {e}"))?;
    let (ws, _) = tokio_tungstenite::connect_async(&settings.url)
        .await
        .map_err(|e| format!("connect failed: {e}"))?;

    let (mut sink, mut stream) = ws.split();
    let mut pending: HashMap<String, oneshot::Sender<Result<Value, String>>> = HashMap::new();
    let mut connect_sent = false;
    let is_local = is_local_url(&settings.url);

    // For non-local gateways, set a fallback timer to send connect
    // even if no challenge arrives (some gateways skip the challenge).
    let mut fallback_deadline = if !is_local {
        Some(tokio::time::Instant::now() + Duration::from_secs(2))
    } else {
        None
    };

    // If local, send connect immediately (no challenge expected usually,
    // but if challenge arrives we'll re-send with nonce).
    if is_local {
        let frame = build_connect_frame(device, settings, None);
        let json = serde_json::to_string(&frame).unwrap();
        sink.send(Message::Text(json.into()))
            .await
            .map_err(|e| format!("send error: {e}"))?;
        connect_sent = true;
    }

    loop {
        let fallback_sleep = async {
            match fallback_deadline {
                Some(deadline) => tokio::time::sleep_until(deadline).await,
                None => std::future::pending().await,
            }
        };

        tokio::select! {
            // Inbound WS message
            msg = stream.next() => {
                match msg {
                    Some(Ok(Message::Text(text))) => {
                        let text: &str = &text;
                        match serde_json::from_str::<InboundFrame>(text) {
                            Ok(InboundFrame::Response(res)) => {
                                if let Some(reply) = pending.remove(&res.id) {
                                    if res.ok {
                                        let _ = reply.send(Ok(res.payload.unwrap_or(Value::Null)));
                                    } else {
                                        let err_msg = res.error
                                            .as_ref()
                                            .and_then(|e| e.message.as_deref())
                                            .unwrap_or("unknown error");
                                        let _ = reply.send(Err(err_msg.to_string()));
                                    }
                                }
                            }
                            Ok(InboundFrame::Event(ev)) => {
                                match ev.event.as_str() {
                                    "connect.challenge" => {
                                        let nonce = ev.payload
                                            .as_ref()
                                            .and_then(|p| p.get("nonce"))
                                            .and_then(|n| n.as_str())
                                            .map(String::from);
                                        let frame = build_connect_frame(device, settings, nonce.as_deref());
                                        let json = serde_json::to_string(&frame).unwrap();
                                        sink.send(Message::Text(json.into()))
                                            .await
                                            .map_err(|e| format!("send error: {e}"))?;
                                        connect_sent = true;
                                        fallback_deadline = None;
                                    }
                                    "hello-ok" => {
                                        let hello: HelloOk = ev.payload
                                            .as_ref()
                                            .map(|p| serde_json::from_value(p.clone()).unwrap_or_default())
                                            .unwrap_or_default();
                                        let _ = evt_tx.send(ClientEvent::ConnectionStatus(ConnectionState::Connected)).await;
                                        let _ = evt_tx.send(ClientEvent::HelloOk(Box::new(hello))).await;
                                    }
                                    "tick" => {
                                        // Keepalive — no action needed
                                    }
                                    _ => {
                                        let _ = evt_tx.send(ClientEvent::GatewayEvent {
                                            event: ev.event,
                                            payload: ev.payload,
                                        }).await;
                                    }
                                }
                            }
                            Err(_) => {
                                // Try parsing as a raw hello-ok (some gateways send it without event wrapper)
                                if let Ok(hello) = serde_json::from_str::<HelloOk>(text) {
                                    if hello.frame_type.as_deref() == Some("hello-ok") {
                                        let _ = evt_tx.send(ClientEvent::ConnectionStatus(ConnectionState::Connected)).await;
                                        let _ = evt_tx.send(ClientEvent::HelloOk(Box::new(hello))).await;
                                    }
                                }
                            }
                        }
                    }
                    Some(Ok(Message::Close(_))) | None => {
                        return Err("connection closed".into());
                    }
                    Some(Err(e)) => {
                        return Err(format!("ws error: {e}"));
                    }
                    _ => {} // Ping/Pong/Binary — ignore
                }
            }

            // Outbound RPC command from app
            cmd = cmd_rx.recv() => {
                match cmd {
                    Some(rpc) => {
                        let id = uuid::Uuid::new_v4().to_string();
                        let req = GatewayRequest::new(id.clone(), &rpc.method, rpc.params);
                        let json = serde_json::to_string(&req).unwrap();
                        match sink.send(Message::Text(json.into())).await {
                            Ok(()) => {
                                pending.insert(id, rpc.reply);
                            }
                            Err(e) => {
                                let _ = rpc.reply.send(Err(format!("send error: {e}")));
                                return Err(format!("send error: {e}"));
                            }
                        }
                    }
                    None => {
                        // App dropped the handle — clean shutdown
                        let _ = sink.send(Message::Close(None)).await;
                        return Ok(());
                    }
                }
            }

            // Fallback: send connect if no challenge received
            _ = fallback_sleep => {
                if !connect_sent {
                    let frame = build_connect_frame(device, settings, None);
                    let json = serde_json::to_string(&frame).unwrap();
                    sink.send(Message::Text(json.into()))
                        .await
                        .map_err(|e| format!("send error: {e}"))?;
                    connect_sent = true;
                }
                fallback_deadline = None;
            }
        }
    }
}

// ── Helpers ──────────────────────────────────────────────────────────

fn build_connect_frame(
    device: &DeviceIdentity,
    settings: &ClientSettings,
    nonce: Option<&str>,
) -> GatewayRequest {
    let instance_id = uuid::Uuid::new_v4().to_string();
    let client_id = "openclaw-sentinel-tui";
    let mode = "ui";
    let role = "operator";

    let (signature, signed_at) = device.sign_connect(
        client_id,
        mode,
        role,
        &settings.scopes,
        settings.token.as_deref(),
        nonce,
    );

    let params = ConnectParams {
        role: role.to_string(),
        scopes: Some(settings.scopes.clone()),
        auth: settings.token.as_ref().map(|t| AuthParams {
            token: Some(t.clone()),
            password: None,
        }),
        device: Some(DeviceParams {
            id: device.id.clone(),
            name: Some("Sentinel TUI".into()),
            public_key: Some(device.public_key.clone()),
            signature: Some(signature),
            signed_at: Some(signed_at),
            nonce: nonce.map(String::from),
        }),
        client: Some(ClientParams {
            id: client_id.to_string(),
            instance_id,
            version: env!("CARGO_PKG_VERSION").to_string(),
            platform: std::env::consts::OS.to_string(),
            mode: mode.to_string(),
            display_name: Some("Sentinel TUI".into()),
        }),
        min_protocol: Some(PROTOCOL_VERSION),
        max_protocol: Some(PROTOCOL_VERSION),
    };

    let params_value = serde_json::to_value(params).unwrap();
    GatewayRequest::new(uuid::Uuid::new_v4().to_string(), "connect", Some(params_value))
}

fn is_local_url(url: &str) -> bool {
    url.contains("localhost") || url.contains("127.0.0.1")
}
