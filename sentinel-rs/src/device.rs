//! Ed25519 device identity — keypair generation, storage, and challenge signing.
//!
//! Identity is persisted to `~/.openclaw-sentinel/device.json`.

use base64::{Engine as _, engine::general_purpose::{STANDARD as B64, URL_SAFE_NO_PAD as B64URL}};
use ed25519_dalek::{Signer, SigningKey, VerifyingKey};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::path::PathBuf;

/// Stored device identity.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeviceIdentity {
    pub id: String,
    pub public_key: String,   // base64url
    pub private_key: String,  // base64 (kept local)
    pub created_at: u64,
}

impl DeviceIdentity {
    /// Load from disk or generate a fresh identity.
    pub fn load_or_create() -> Self {
        let path = Self::storage_path();
        if let Ok(data) = std::fs::read_to_string(&path) {
            if let Ok(id) = serde_json::from_str::<DeviceIdentity>(&data) {
                return id;
            }
        }
        let id = Self::generate();
        // Best-effort persist
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let _ = std::fs::write(&path, serde_json::to_string_pretty(&id).unwrap());
        id
    }

    fn generate() -> Self {
        let mut rng = rand::thread_rng();
        let signing_key = SigningKey::generate(&mut rng);
        let verifying_key: VerifyingKey = (&signing_key).into();

        let pub_bytes = verifying_key.to_bytes();
        let priv_bytes = signing_key.to_bytes();

        let mut hasher = Sha256::new();
        hasher.update(pub_bytes);
        let device_id = hex::encode(hasher.finalize());

        Self {
            id: device_id,
            public_key: B64URL.encode(pub_bytes),
            private_key: B64.encode(priv_bytes),
            created_at: now_ms(),
        }
    }

    fn storage_path() -> PathBuf {
        dirs::config_dir()
            .unwrap_or_else(|| PathBuf::from("."))
            .join("openclaw-sentinel")
            .join("device.json")
    }

    /// Reconstruct the Ed25519 signing key.
    fn signing_key(&self) -> SigningKey {
        let bytes = B64.decode(&self.private_key).expect("corrupt private key");
        let mut arr = [0u8; 32];
        arr.copy_from_slice(&bytes[..32]);
        SigningKey::from_bytes(&arr)
    }

    /// Sign an authentication payload for the gateway.
    ///
    /// Format: `v2|deviceId|clientId|mode|role|scopes|signedAtMs|token|nonce`
    pub fn sign_connect(
        &self,
        client_id: &str,
        mode: &str,
        role: &str,
        scopes: &[String],
        token: Option<&str>,
        nonce: Option<&str>,
    ) -> (String, u64) {
        let signed_at = now_ms();
        let scope_str = scopes.join(",");
        let token_str = token.unwrap_or("");

        let payload = match nonce {
            Some(n) => format!(
                "v2|{}|{}|{}|{}|{}|{}|{}|{}",
                self.id, client_id, mode, role, scope_str, signed_at, token_str, n
            ),
            None => format!(
                "v1|{}|{}|{}|{}|{}|{}|{}",
                self.id, client_id, mode, role, scope_str, signed_at, token_str
            ),
        };

        let key = self.signing_key();
        let sig = key.sign(payload.as_bytes());
        let sig_b64 = B64URL.encode(sig.to_bytes());
        (sig_b64, signed_at)
    }
}

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_millis() as u64
}

/// Tiny hex encoding (avoids pulling in the `hex` crate for just this).
mod hex {
    pub fn encode(bytes: impl AsRef<[u8]>) -> String {
        bytes
            .as_ref()
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect()
    }
}
