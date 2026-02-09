// Package device manages Ed25519 device identity for gateway authentication.
package device

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

const configDir = ".sentinel-zero"
const deviceFile = "device.json"

// Identity holds the Ed25519 keypair and derived device ID.
type Identity struct {
	ID         string `json:"id"`
	PublicKey  string `json:"publicKey"`  // base64url (no padding)
	PrivateKey string `json:"privateKey"` // base64 (standard)
	CreatedAt  int64  `json:"createdAt"`
}

// Load reads the stored identity from ~/.sentinel-zero/device.json.
func Load() (*Identity, error) {
	p := identityPath()
	data, err := os.ReadFile(p)
	if err != nil {
		return nil, err
	}
	var id Identity
	if err := json.Unmarshal(data, &id); err != nil {
		return nil, err
	}
	if id.ID == "" || id.PublicKey == "" || id.PrivateKey == "" {
		return nil, fmt.Errorf("incomplete device identity")
	}
	return &id, nil
}

// LoadOrCreate returns the stored identity or generates a new one.
func LoadOrCreate() (*Identity, error) {
	id, err := Load()
	if err == nil {
		return id, nil
	}
	return generate()
}

func generate() (*Identity, error) {
	pub, priv, err := ed25519.GenerateKey(nil)
	if err != nil {
		return nil, fmt.Errorf("generating ed25519 key: %w", err)
	}

	digest := sha256.Sum256(pub)
	id := &Identity{
		ID:         hex.EncodeToString(digest[:]),
		PublicKey:  base64URLEncode(pub),
		PrivateKey: base64.StdEncoding.EncodeToString(priv.Seed()),
		CreatedAt:  time.Now().UnixMilli(),
	}

	if err := save(id); err != nil {
		// Non-fatal: continue with ephemeral identity
		fmt.Fprintf(os.Stderr, "warning: could not persist device identity: %v\n", err)
	}
	return id, nil
}

func save(id *Identity) error {
	dir := filepath.Join(homeDir(), configDir)
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return err
	}
	data, err := json.MarshalIndent(id, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(dir, deviceFile), data, 0o600)
}

func identityPath() string {
	return filepath.Join(homeDir(), configDir, deviceFile)
}

func homeDir() string {
	if h, err := os.UserHomeDir(); err == nil {
		return h
	}
	return "."
}

// AuthPayloadParams holds the fields for constructing the challenge payload.
type AuthPayloadParams struct {
	DeviceID   string
	ClientID   string
	ClientMode string
	Role       string
	Scopes     []string
	SignedAtMs int64
	Token      string
	Nonce      string
}

// BuildAuthPayload constructs the v2 payload string for signing.
// Format: v2|deviceId|clientId|clientMode|role|scopes|signedAt|token|nonce
func BuildAuthPayload(p AuthPayloadParams) string {
	scopes := strings.Join(p.Scopes, ",")
	parts := []string{
		"v2",
		p.DeviceID,
		p.ClientID,
		p.ClientMode,
		p.Role,
		scopes,
		strconv.FormatInt(p.SignedAtMs, 10),
		p.Token,
		p.Nonce,
	}
	return strings.Join(parts, "|")
}

// Sign signs the payload with the identity's private key, returning base64url.
func Sign(payload string, id *Identity) (string, error) {
	seed, err := base64.StdEncoding.DecodeString(id.PrivateKey)
	if err != nil {
		return "", fmt.Errorf("decoding private key: %w", err)
	}
	priv := ed25519.NewKeyFromSeed(seed)
	sig := ed25519.Sign(priv, []byte(payload))
	return base64URLEncode(sig), nil
}

func base64URLEncode(data []byte) string {
	return base64.RawURLEncoding.EncodeToString(data)
}
