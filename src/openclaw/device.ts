import { etc, getPublicKey, sign, utils } from '@noble/ed25519';
import { sha256 } from '@noble/hashes/sha256';
import { sha512 } from '@noble/hashes/sha512';
import { bytesToHex } from '@noble/hashes/utils';

const DEVICE_STORAGE_KEY = 'openclaw-device-identity-v1';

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
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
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
  return `device_${bytesToHex(digest).slice(0, 32)}`;
}

export function loadDeviceIdentity(): StoredDeviceIdentity | null {
  try {
    const raw = localStorage.getItem(DEVICE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDeviceIdentity;
    if (!parsed?.id || !parsed.publicKey || !parsed.privateKey) return null;
    return parsed;
  } catch (error) {
    console.warn('[OpenClaw] Failed to load device identity', error);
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
    publicKey: bytesToBase64(publicKey),
    privateKey: bytesToBase64(privateKey),
    createdAt: Date.now(),
  };

  try {
    localStorage.setItem(DEVICE_STORAGE_KEY, JSON.stringify(identity));
  } catch (error) {
    console.warn('[OpenClaw] Failed to persist device identity', error);
  }

  return identity;
}

export async function signChallenge(nonce: string, identity: StoredDeviceIdentity): Promise<string> {
  const message = new TextEncoder().encode(nonce);
  const signature = await sign(message, base64ToBytes(identity.privateKey));
  return bytesToBase64(signature);
}

export function getDevicePublicKey(identity: StoredDeviceIdentity): string {
  return identity.publicKey;
}
