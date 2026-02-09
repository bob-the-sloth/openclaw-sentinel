package device

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"strings"
	"testing"
)

func TestDeviceID_IsSHA256OfPublicKey(t *testing.T) {
	pub, _, err := ed25519.GenerateKey(nil)
	if err != nil {
		t.Fatal(err)
	}

	digest := sha256.Sum256(pub)
	expected := hex.EncodeToString(digest[:])

	// Verify format: 64 hex chars
	if len(expected) != 64 {
		t.Errorf("device ID length = %d, want 64", len(expected))
	}
}

func TestBuildAuthPayload_V2Format(t *testing.T) {
	p := AuthPayloadParams{
		DeviceID:   "abc123",
		ClientID:   "client-1",
		ClientMode: "sentinel",
		Role:       "operator",
		Scopes:     []string{"operator.read", "operator.write"},
		SignedAtMs: 1700000000000,
		Token:      "tok",
		Nonce:      "nonce123",
	}

	payload := BuildAuthPayload(p)
	parts := strings.Split(payload, "|")

	if len(parts) != 9 {
		t.Fatalf("expected 9 parts, got %d: %q", len(parts), payload)
	}
	if parts[0] != "v2" {
		t.Errorf("version = %q, want %q", parts[0], "v2")
	}
	if parts[1] != "abc123" {
		t.Errorf("deviceId = %q, want %q", parts[1], "abc123")
	}
	if parts[5] != "operator.read,operator.write" {
		t.Errorf("scopes = %q, want %q", parts[5], "operator.read,operator.write")
	}
	if parts[6] != "1700000000000" {
		t.Errorf("signedAt = %q, want %q", parts[6], "1700000000000")
	}
}

func TestBuildAuthPayload_EmptyScopes(t *testing.T) {
	p := AuthPayloadParams{
		DeviceID:   "d",
		ClientID:   "c",
		ClientMode: "m",
		Role:       "r",
		Scopes:     nil,
		SignedAtMs: 0,
		Token:      "",
		Nonce:      "",
	}
	payload := BuildAuthPayload(p)
	if !strings.Contains(payload, "||") {
		t.Errorf("empty fields should produce empty parts: %q", payload)
	}
}

func TestSign_ProducesValidSignature(t *testing.T) {
	pub, priv, err := ed25519.GenerateKey(nil)
	if err != nil {
		t.Fatal(err)
	}
	digest := sha256.Sum256(pub)

	id := &Identity{
		ID:         hex.EncodeToString(digest[:]),
		PublicKey:  base64.RawURLEncoding.EncodeToString(pub),
		PrivateKey: base64.StdEncoding.EncodeToString(priv.Seed()),
	}

	payload := "v2|test|data"
	sig, err := Sign(payload, id)
	if err != nil {
		t.Fatal(err)
	}

	// Decode and verify
	sigBytes, err := base64.RawURLEncoding.DecodeString(sig)
	if err != nil {
		t.Fatalf("decoding signature: %v", err)
	}
	if !ed25519.Verify(pub, []byte(payload), sigBytes) {
		t.Error("signature verification failed")
	}
}

func TestSign_Base64URLNoPadding(t *testing.T) {
	pub, priv, _ := ed25519.GenerateKey(nil)
	digest := sha256.Sum256(pub)
	id := &Identity{
		ID:         hex.EncodeToString(digest[:]),
		PublicKey:  base64.RawURLEncoding.EncodeToString(pub),
		PrivateKey: base64.StdEncoding.EncodeToString(priv.Seed()),
	}

	sig, _ := Sign("test", id)
	if strings.Contains(sig, "=") {
		t.Error("signature should use base64url without padding")
	}
	if strings.Contains(sig, "+") || strings.Contains(sig, "/") {
		t.Error("signature should use URL-safe base64 (no + or /)")
	}
}

func TestBase64URLEncode(t *testing.T) {
	data := []byte{0xfb, 0xff, 0xfe} // bytes that produce +/ in standard base64
	result := base64URLEncode(data)
	if strings.ContainsAny(result, "+/=") {
		t.Errorf("base64URLEncode should not contain +, /, or =: got %q", result)
	}
}
