//! RPC action wrappers — high-level operations that combine RPC calls with
//! state updates. The main app calls these; they talk to the gateway and
//! update the Store.

use crate::client::ClientHandle;
use crate::mapping::*;
use crate::state::*;
use serde_json::{json, Value};
use std::sync::Arc;

/// Perform a full data refresh from the gateway.
pub async fn refresh_all(client: &ClientHandle, store: &Arc<Store>) {
    let (agents_res, sessions_res, skills_res, nodes_res, approvals_res) = tokio::join!(
        client.call("agents.list", None),
        client.call("sessions.list", None),
        try_skills_rpc(client),
        client.call("node.list", None),
        try_approvals_rpc(client),
    );

    store.update(|state| {
        let mut s = state.clone();

        if let Ok(val) = &agents_res {
            s.agents = extract_array(val, "agents")
                .into_iter()
                .map(|v| map_agent(v))
                .collect();
        }

        if let Ok(val) = &sessions_res {
            s.sessions = extract_array(val, "sessions")
                .into_iter()
                .map(|v| map_session(v))
                .collect();
        }

        if let Ok(val) = &skills_res {
            s.skills = extract_array(val, "skills")
                .into_iter()
                .map(|v| map_skill(v))
                .collect();
        }

        if let Ok(val) = &nodes_res {
            s.nodes = extract_array(val, "nodes")
                .into_iter()
                .map(|v| map_node(v))
                .collect();
        }

        if let Ok(val) = &approvals_res {
            let mut list: Vec<_> = extract_array(val, "approvals")
                .into_iter()
                .map(|v| map_approval(v))
                .collect();
            let pending: Vec<_> = extract_array(val, "pending")
                .into_iter()
                .map(|v| map_approval(v))
                .collect();
            list.extend(pending);
            s.approvals = list;
        }

        s.system_status.active_agents = s.agents.iter().filter(|a| a.status == AgentStatus::Working).count() as u32;
        s.system_status.tasks_in_queue = s.missions.len() as u32;
        s.system_status.total_sessions = s.sessions.len() as u32;
        s.system_status.gateway_connected = true;
        s.connection.is_demo_mode = false;

        s
    });
}

/// Fetch chat history for a session.
pub async fn fetch_chat_history(client: &ClientHandle, store: &Arc<Store>, session_key: &str) {
    let params = json!({ "sessionKey": session_key });
    if let Ok(val) = client.call("chat.history", Some(params)).await {
        let messages: Vec<_> = extract_array(&val, "messages")
            .into_iter()
            .map(|v| map_chat_message(v))
            .collect();
        let key = session_key.to_string();
        store.update(move |state| {
            let mut s = state.clone();
            s.chat_by_session.insert(key, messages);
            s
        });
    }
}

/// Send a chat message.
pub async fn send_chat(
    client: &ClientHandle,
    session_key: &str,
    text: &str,
) -> Result<Value, String> {
    let params = json!({
        "sessionKey": session_key,
        "text": text,
    });
    client.call("chat.send", Some(params)).await
}

/// Abort an active chat.
#[allow(dead_code)]
pub async fn abort_chat(client: &ClientHandle, session_key: &str) -> Result<Value, String> {
    let params = json!({ "sessionKey": session_key });
    client.call("chat.abort", Some(params)).await
}

/// Toggle a skill on/off.
pub async fn toggle_skill(
    client: &ClientHandle,
    store: &Arc<Store>,
    skill_id: &str,
) -> Result<(), String> {
    let current_enabled = {
        let state = store.load();
        state.skills.iter().find(|s| s.id == skill_id).map(|s| s.enabled).unwrap_or(false)
    };

    let params = json!({ "skillKey": skill_id, "disabled": current_enabled });

    let result = client.call("skills.update", Some(params)).await;
    if result.is_err() {
        let params = json!({ "id": skill_id });
        client.call("skills.toggle", Some(params)).await?;
    }

    let id = skill_id.to_string();
    store.update(move |state| {
        let mut s = state.clone();
        if let Some(skill) = s.skills.iter_mut().find(|sk| sk.id == id) {
            skill.enabled = !skill.enabled;
        }
        s
    });

    Ok(())
}

/// Resolve an execution approval.
pub async fn resolve_approval(
    client: &ClientHandle,
    store: &Arc<Store>,
    approval_id: &str,
    approve: bool,
) -> Result<(), String> {
    let decision = if approve { "approve" } else { "deny" };
    let params = json!({ "id": approval_id, "decision": decision });
    client.call("exec.approval.resolve", Some(params)).await?;

    let id = approval_id.to_string();
    let new_status = if approve { ApprovalStatus::Approved } else { ApprovalStatus::Denied };
    store.update(move |state| {
        let mut s = state.clone();
        if let Some(a) = s.approvals.iter_mut().find(|a| a.id == id) {
            a.status = new_status;
        }
        s
    });

    Ok(())
}

/// Start/stop log streaming.
#[allow(dead_code)]
pub async fn tail_logs(client: &ClientHandle, enable: bool) -> Result<Value, String> {
    if enable {
        let params = json!({ "follow": true, "levels": ["info", "warn", "error"] });
        client.call("logs.tail", Some(params)).await
    } else {
        client.call("logs.stop", None).await
    }
}

// ── Helpers ──────────────────────────────────────────────────────────

async fn try_skills_rpc(client: &ClientHandle) -> Result<Value, String> {
    match client.call("skills.status", None).await {
        Ok(v) => Ok(v),
        Err(_) => client.call("skills.list", None).await,
    }
}

async fn try_approvals_rpc(client: &ClientHandle) -> Result<Value, String> {
    match client.call("exec.approvals.list", None).await {
        Ok(v) => Ok(v),
        Err(_) => client.call("exec.approvals.get", None).await,
    }
}

fn extract_array<'a>(val: &'a Value, field: &str) -> Vec<&'a Value> {
    if let Some(arr) = val.as_array() {
        return arr.iter().collect();
    }
    if let Some(arr) = val.get(field).and_then(|v| v.as_array()) {
        return arr.iter().collect();
    }
    Vec::new()
}
