package protocol

import (
	"encoding/json"
	"testing"
)

func TestParseFrame_Response(t *testing.T) {
	data := `{"type":"res","id":"abc-123","ok":true,"payload":{"foo":"bar"}}`
	frame, err := ParseFrame([]byte(data))
	if err != nil {
		t.Fatal(err)
	}
	res, ok := frame.(*GatewayResponse)
	if !ok {
		t.Fatalf("expected *GatewayResponse, got %T", frame)
	}
	if res.ID != "abc-123" {
		t.Errorf("ID = %q, want %q", res.ID, "abc-123")
	}
	if !res.OK {
		t.Error("OK = false, want true")
	}
}

func TestParseFrame_Event(t *testing.T) {
	seq := 42
	data := `{"type":"event","event":"tick","seq":42}`
	frame, err := ParseFrame([]byte(data))
	if err != nil {
		t.Fatal(err)
	}
	ev, ok := frame.(*GatewayEvent)
	if !ok {
		t.Fatalf("expected *GatewayEvent, got %T", frame)
	}
	if ev.Event != "tick" {
		t.Errorf("Event = %q, want %q", ev.Event, "tick")
	}
	if ev.Seq == nil || *ev.Seq != seq {
		t.Errorf("Seq = %v, want %d", ev.Seq, seq)
	}
}

func TestParseFrame_Request(t *testing.T) {
	data := `{"type":"req","id":"r1","method":"connect","params":{"role":"operator"}}`
	frame, err := ParseFrame([]byte(data))
	if err != nil {
		t.Fatal(err)
	}
	req, ok := frame.(*GatewayRequest)
	if !ok {
		t.Fatalf("expected *GatewayRequest, got %T", frame)
	}
	if req.Method != "connect" {
		t.Errorf("Method = %q, want %q", req.Method, "connect")
	}
	if req.Params["role"] != "operator" {
		t.Errorf("Params[role] = %v, want %q", req.Params["role"], "operator")
	}
}

func TestParseFrame_UnknownType(t *testing.T) {
	data := `{"type":"unknown_type"}`
	frame, err := ParseFrame([]byte(data))
	if err != nil {
		t.Fatal(err)
	}
	header, ok := frame.(*GatewayFrame)
	if !ok {
		t.Fatalf("expected *GatewayFrame, got %T", frame)
	}
	if header.Type != "unknown_type" {
		t.Errorf("Type = %q, want %q", header.Type, "unknown_type")
	}
}

func TestParseFrame_InvalidJSON(t *testing.T) {
	_, err := ParseFrame([]byte("not json"))
	if err == nil {
		t.Error("expected error for invalid JSON")
	}
}

func TestGatewayRequest_RoundTrip(t *testing.T) {
	req := GatewayRequest{
		Type:   FrameTypeReq,
		ID:     "test-1",
		Method: MethodAgentsList,
		Params: map[string]interface{}{"limit": float64(10)},
	}
	data, err := json.Marshal(req)
	if err != nil {
		t.Fatal(err)
	}
	frame, err := ParseFrame(data)
	if err != nil {
		t.Fatal(err)
	}
	got, ok := frame.(*GatewayRequest)
	if !ok {
		t.Fatalf("expected *GatewayRequest, got %T", frame)
	}
	if got.Method != req.Method {
		t.Errorf("Method = %q, want %q", got.Method, req.Method)
	}
	if got.ID != req.ID {
		t.Errorf("ID = %q, want %q", got.ID, req.ID)
	}
}

func TestGatewayResponse_WithError(t *testing.T) {
	data := `{"type":"res","id":"e1","ok":false,"error":{"code":"NOT_FOUND","message":"method not found"}}`
	frame, err := ParseFrame([]byte(data))
	if err != nil {
		t.Fatal(err)
	}
	res := frame.(*GatewayResponse)
	if res.OK {
		t.Error("OK should be false")
	}
	if res.Error == nil {
		t.Fatal("Error should not be nil")
	}
	if res.Error.Code != "NOT_FOUND" {
		t.Errorf("Error.Code = %q, want %q", res.Error.Code, "NOT_FOUND")
	}
}
