// URL validation utilities for gateway connection security
// Prevents CVE-2026-25253 (1-click RCE via malicious gatewayUrl query parameter)

/**
 * Check if a URL is a local address (localhost, 127.0.0.1, ::1)
 */
export function isLocalUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    const localHosts = ["localhost", "127.0.0.1", "::1"];
    return localHosts.includes(url.hostname);
  } catch {
    // If URL parsing fails, check for common local patterns
    return /^wss?:\/\/(localhost|127\.0\.0\.1|\[::1\])/.test(rawUrl);
  }
}

/**
 * Check if a URL is a private network address (RFC 1918)
 * Includes: 10.x.x.x, 172.16-31.x.x, 192.168.x.x, and link-local addresses
 */
export function isPrivateNetworkUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    const hostname = url.hostname;

    // IPv4 private ranges
    if (/^10\./.test(hostname)) return true;
    if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname)) return true;
    if (/^192\.168\./.test(hostname)) return true;

    // Link-local
    if (/^169\.254\./.test(hostname)) return true;

    // IPv6 private/link-local (fc00::/7, fe80::/10)
    if (/^(fc|fd)/i.test(hostname.replace(/[\[\]]/g, ""))) return true;
    if (/^fe80/i.test(hostname.replace(/[\[\]]/g, ""))) return true;

    return false;
  } catch {
    return false;
  }
}

/**
 * Check if a URL requires user confirmation before connecting
 * Returns false for local URLs, true for everything else
 */
export function requiresConnectionConfirmation(rawUrl: string): boolean {
  // Local URLs don't require confirmation (safe for auto-connect)
  if (isLocalUrl(rawUrl)) {
    return false;
  }

  // Private network URLs are safer but still external
  // Require confirmation for transparency
  if (isPrivateNetworkUrl(rawUrl)) {
    return true;
  }

  // All other URLs (public internet) definitely require confirmation
  return true;
}

/**
 * Validate a gateway URL format
 */
export function isValidGatewayUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    return url.protocol === "ws:" || url.protocol === "wss:";
  } catch {
    return false;
  }
}

/**
 * Get a human-readable description of the URL location
 */
export function describeUrlLocation(
  rawUrl: string
): "local" | "private" | "external" {
  if (isLocalUrl(rawUrl)) return "local";
  if (isPrivateNetworkUrl(rawUrl)) return "private";
  return "external";
}

/**
 * Extract the host from a URL for display
 */
export function extractHostFromUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    return url.host;
  } catch {
    return rawUrl;
  }
}
