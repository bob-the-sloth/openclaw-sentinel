import { etc, getPublicKey, sign, utils } from "@noble/ed25519";
import { sha256 } from "@noble/hashes/sha256";
import { sha512 } from "@noble/hashes/sha512";
import { bytesToHex } from "@noble/hashes/utils";

const DEVICE_STORAGE_KEY = "openclaw-device-identity-v1";

// Configure noble hash implementation for browser usage.
const sha512Sync = (...messages: Uint8Array[]) => {
  if (messages.length === 1) return sha512(messages[0]);
  const total = messages.reduce((acc, msg) => acc + msg.length, 0);
  const combined = new Uint8Array(total);
  let offset = 0;
  messages.forEach((msg) => {
    combined.set(msg, offset);
    offset += msg.length;
  });
  return sha512(combined);
};

etc.sha512Sync = sha512Sync;
etc.sha512Async = async (...messages: Uint8Array[]) => sha512Sync(...messages);

export interface StoredDeviceIdentity {
  id: string;
  publicKey: string; // base64
  privateKey: string; // base64
  createdAt: number;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function computeDeviceId(publicKey: Uint8Array): string {
  const digest = sha256(publicKey);
  return bytesToHex(digest);
}

export function loadDeviceIdentity(): StoredDeviceIdentity | null {
  try {
    const raw = localStorage.getItem(DEVICE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDeviceIdentity;
    if (!parsed?.id || !parsed.publicKey || !parsed.privateKey) return null;
    return parsed;
  } catch (error) {
    console.warn("[OpenClaw] Failed to load device identity", error);
    return null;
  }
}

export async function getOrCreateDeviceIdentity(): Promise<StoredDeviceIdentity> {
  const existing = loadDeviceIdentity();
  if (existing) return existing;

  const privateKey = utils.randomPrivateKey();
  const publicKey = await getPublicKey(privateKey);
  const id = computeDeviceId(publicKey);

  const identity: StoredDeviceIdentity = {
    id,
    publicKey: bytesToBase64Url(publicKey),
    privateKey: bytesToBase64(privateKey),
    createdAt: Date.now(),
  };

  try {
    localStorage.setItem(DEVICE_STORAGE_KEY, JSON.stringify(identity));
  } catch (error) {
    console.warn("[OpenClaw] Failed to persist device identity", error);
  }

  return identity;
}

export interface DeviceAuthPayloadParams {
  deviceId: string;
  clientId: string;
  clientMode: string;
  role: string;
  scopes: string[];
  signedAtMs: number;
  token?: string | null;
  nonce?: string | null;
  version?: "v1" | "v2";
}

export function buildDeviceAuthPayload(
  params: DeviceAuthPayloadParams,
): string {
  const version = params.version ?? (params.nonce ? "v2" : "v1");
  const scopes = params.scopes.join(",");
  const token = params.token ?? "";
  const base = [
    version,
    params.deviceId,
    params.clientId,
    params.clientMode,
    params.role,
    scopes,
    String(params.signedAtMs),
    token,
  ];
  if (version === "v2") {
    base.push(params.nonce ?? "");
  }
  return base.join("|");
}

export async function signDevicePayload(
  payload: string,
  identity: StoredDeviceIdentity,
): Promise<string> {
  const message = new TextEncoder().encode(payload);
  const signature = await sign(message, base64ToBytes(identity.privateKey));
  return bytesToBase64Url(signature);
}

export function getDevicePublicKey(identity: StoredDeviceIdentity): string {
  return identity.publicKey;
}
