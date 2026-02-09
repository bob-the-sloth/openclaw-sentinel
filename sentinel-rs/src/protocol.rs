//! OpenClaw Gateway Protocol v3 — frame types and serialization.
//!
//! All communication with the gateway uses JSON frames over WebSocket.
//! Three frame types: request (req), response (res), and event.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Protocol version we speak.
pub const PROTOCOL_VERSION: u32 = 3;

// ── Outbound frames ──────────────────────────────────────────────────

/// A JSON-RPC-style request sent to the gateway.
#[derive(Debug, Clone, Serialize)]
pub struct GatewayRequest {
    #[serde(rename = "type")]
    pub frame_type: &'static str, // always "req"
    pub id: String,
    pub method: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub params: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(rename = "idempotencyKey")]
    pub idempotency_key: Option<String>,
}

impl GatewayRequest {
    pub fn new(id: String, method: impl Into<String>, params: Option<serde_json::Value>) -> Self {
        Self {
            frame_type: "req",
            id,
            method: method.into(),
            params,
            idempotency_key: None,
        }
    }
}

// ── Inbound frames ───────────────────────────────────────────────────

/// Discriminated union for all inbound frames.
#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "type")]
pub enum InboundFrame {
    #[serde(rename = "res")]
    Response(GatewayResponse),
    #[serde(rename = "event")]
    Event(GatewayEvent),
}

/// A response to a previous request.
#[derive(Debug, Clone, Deserialize)]
pub struct GatewayResponse {
    pub id: String,
    pub ok: bool,
    pub payload: Option<serde_json::Value>,
    pub error: Option<RpcError>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct RpcError {
    pub code: Option<String>,
    pub message: Option<String>,
    pub details: Option<serde_json::Value>,
}

/// A server-pushed event.
#[derive(Debug, Clone, Deserialize)]
pub struct GatewayEvent {
    pub event: String,
    pub payload: Option<serde_json::Value>,
    pub seq: Option<u64>,
    #[serde(rename = "stateVersion")]
    pub state_version: Option<HashMap<String, u64>>,
}

// ── Connect / Hello payloads ─────────────────────────────────────────

/// Challenge sent by gateway before auth.
#[derive(Debug, Clone, Deserialize)]
pub struct ConnectChallenge {
    pub nonce: Option<String>,
    pub ts: Option<u64>,
}

/// Successful connection response.
#[derive(Debug, Clone, Deserialize, Default)]
pub struct HelloOk {
    #[serde(rename = "type")]
    pub frame_type: Option<String>,
    pub protocol: Option<u32>,
    pub server: Option<ServerInfo>,
    pub auth: Option<AuthInfo>,
    pub snapshot: Option<Snapshot>,
    #[serde(rename = "stateVersion")]
    pub state_version: Option<HashMap<String, u64>>,
    pub policy: Option<PolicyInfo>,
    #[serde(rename = "uptimeMs")]
    pub uptime_ms: Option<u64>,
    pub capabilities: Option<Capabilities>,
}

#[derive(Debug, Clone, Deserialize, Default)]
pub struct ServerInfo {
    pub id: Option<String>,
    pub name: Option<String>,
    pub version: Option<String>,
    #[serde(rename = "startedAt")]
    pub started_at: Option<u64>,
}

#[derive(Debug, Clone, Deserialize, Default)]
pub struct AuthInfo {
    #[serde(rename = "deviceToken")]
    pub device_token: Option<String>,
    pub token: Option<String>,
    pub role: Option<String>,
    pub scopes: Option<Vec<String>>,
}

#[derive(Debug, Clone, Deserialize, Default)]
pub struct Snapshot {
    pub presence: Option<Vec<serde_json::Value>>,
    pub health: Option<serde_json::Value>,
    #[serde(rename = "stateVersion")]
    pub state_version: Option<HashMap<String, u64>>,
    #[serde(rename = "uptimeMs")]
    pub uptime_ms: Option<u64>,
}

#[derive(Debug, Clone, Deserialize, Default)]
pub struct PolicyInfo {
    #[serde(rename = "tickIntervalMs")]
    pub tick_interval_ms: Option<u64>,
    #[serde(rename = "maxPayloadBytes")]
    pub max_payload_bytes: Option<u64>,
    #[serde(rename = "maxBufferedBytes")]
    pub max_buffered_bytes: Option<u64>,
}

#[derive(Debug, Clone, Deserialize, Default)]
pub struct Capabilities {
    pub methods: Option<Vec<String>>,
    pub events: Option<Vec<String>>,
}

// ── Connect params ───────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize)]
pub struct ConnectParams {
    pub role: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub scopes: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub auth: Option<AuthParams>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub device: Option<DeviceParams>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub client: Option<ClientParams>,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(rename = "minProtocol")]
    pub min_protocol: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(rename = "maxProtocol")]
    pub max_protocol: Option<u32>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AuthParams {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub token: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub password: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct DeviceParams {
    pub id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(rename = "publicKey")]
    pub public_key: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub signature: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(rename = "signedAt")]
    pub signed_at: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub nonce: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ClientParams {
    pub id: String,
    #[serde(rename = "instanceId")]
    pub instance_id: String,
    pub version: String,
    pub platform: String,
    pub mode: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(rename = "displayName")]
    pub display_name: Option<String>,
}
