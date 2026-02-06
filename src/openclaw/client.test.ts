import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { OpenClawClient, type OpenClawClientOptions } from './client';
import type { GatewaySettings } from '@/config/gateway';
import { signDevicePayload } from './device';

vi.mock('./device', () => ({
  getOrCreateDeviceIdentity: vi.fn().mockResolvedValue({
    id: 'test-device-id',
    publicKey: 'test-public-key',
    privateKey: 'test-private-key',
  }),
  buildDeviceAuthPayload: vi.fn().mockReturnValue('signed-payload'),
  signDevicePayload: vi.fn().mockResolvedValue('test-signature'),
}));

// Mock WebSocket
class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.OPEN; // Start as OPEN for simpler testing
  onopen: (() => void) | null = null;
  onclose: ((event: { code: number; reason: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;

  constructor(public url: string) {}

  send = vi.fn();
  close = vi.fn((code?: number, reason?: string) => {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({ code: code ?? 1000, reason: reason ?? '' });
  });

  // Helper to simulate receiving a message
  simulateMessage(data: object) {
    this.onmessage?.({ data: JSON.stringify(data) });
  }

  // Helper to simulate connection error
  simulateError() {
    this.onerror?.();
  }

  // Helper to simulate connection close
  simulateClose(code = 1000, reason = '') {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({ code, reason });
  }

  // Helper to trigger onopen
  triggerOpen() {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.();
  }
}

describe('OpenClawClient', () => {
  let mockWebSocket: MockWebSocket;
  let client: OpenClawClient;
  let mockSettings: GatewaySettings;
  let mockOptions: OpenClawClientOptions;

  beforeEach(() => {
    // Clear all mocks
    vi.clearAllMocks();
    
    // Mock WebSocket globally
    vi.stubGlobal('WebSocket', vi.fn((url: string) => {
      mockWebSocket = new MockWebSocket(url);
      return mockWebSocket;
    }));

    // Add WebSocket constants
    const webSocketWithStatics = global.WebSocket as unknown as {
      OPEN: number;
      CONNECTING: number;
      CLOSING: number;
      CLOSED: number;
    };
    webSocketWithStatics.OPEN = MockWebSocket.OPEN;
    webSocketWithStatics.CONNECTING = MockWebSocket.CONNECTING;
    webSocketWithStatics.CLOSING = MockWebSocket.CLOSING;
    webSocketWithStatics.CLOSED = MockWebSocket.CLOSED;

    // Mock crypto.randomUUID
    vi.stubGlobal('crypto', {
      randomUUID: () => 'test-uuid-123',
      subtle: {
        generateKey: vi.fn(),
        exportKey: vi.fn(),
        sign: vi.fn(),
      },
    });

    mockSettings = {
      url: 'ws://test-gateway:8080',
      token: 'test-token',
      password: '',
      deviceToken: '',
      scopes: ['operator'],
      reconnect: {
        maxAttempts: 5,
        baseDelay: 1000,
        maxDelay: 30000,
        backoffMultiplier: 2,
      },
      heartbeat: {
        interval: 30000,
        timeout: 5000,
      },
      client: {
        id: 'test-client',
        instanceId: 'test-instance',
        version: '1.0.0',
        platform: 'web',
        mode: 'interactive',
        displayName: 'Test Client',
      },
    };

    mockOptions = {
      settings: mockSettings,
      onConnectionInfo: vi.fn(),
      onEvent: vi.fn(),
      onSeqGap: vi.fn(),
      onHello: vi.fn(),
      onError: vi.fn(),
    };

    client = new OpenClawClient(mockOptions);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  describe('connect', () => {
    it('should create WebSocket connection with correct URL', () => {
      client.connect();

      expect(global.WebSocket).toHaveBeenCalledWith('ws://test-gateway:8080');
    });

    it('should update connection info to connecting', () => {
      client.connect();

      expect(mockOptions.onConnectionInfo).toHaveBeenCalledWith({
        status: 'connecting',
        lastError: null,
      });
    });

    it('should not create multiple connections if already open', () => {
      client.connect();
      
      // First connection creates a new WebSocket
      expect(global.WebSocket).toHaveBeenCalledTimes(1);
      
      // Subsequent calls should not create new connections
      client.connect();
      client.connect();
      
      expect(global.WebSocket).toHaveBeenCalledTimes(1);
    });

    it('should update connection info when socket opens', () => {
      client.connect();
      mockWebSocket.triggerOpen();

      expect(mockOptions.onConnectionInfo).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'connecting',
          isDemoMode: false,
        })
      );
    });

    it('should send connect immediately for local URLs', async () => {
      mockSettings.url = 'ws://127.0.0.1:18789';
      client = new OpenClawClient({ ...mockOptions, settings: mockSettings });

      client.connect();
      mockWebSocket.triggerOpen();

      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(mockWebSocket.send).toHaveBeenCalledWith(
        expect.stringContaining('"method":"connect"')
      );
    });

    it('should wait for challenge before sending connect on remote URLs', async () => {
      mockSettings.url = 'wss://remote-gateway.example';
      client = new OpenClawClient({ ...mockOptions, settings: mockSettings });

      client.connect();
      mockWebSocket.triggerOpen();

      expect(mockWebSocket.send).not.toHaveBeenCalled();

      mockWebSocket.simulateMessage({
        type: 'event',
        event: 'connect.challenge',
        payload: { nonce: 'abc123' },
      });

      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(mockWebSocket.send).toHaveBeenCalledWith(
        expect.stringContaining('"method":"connect"')
      );
    });

    it('should invoke onHello when connect returns hello-ok payload', async () => {
      mockSettings.url = 'ws://127.0.0.1:18789';
      client = new OpenClawClient({ ...mockOptions, settings: mockSettings });

      client.connect();
      mockWebSocket.triggerOpen();

      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(mockWebSocket.send).toHaveBeenCalledWith(
        expect.stringContaining('"method":"connect"')
      );

      mockWebSocket.simulateMessage({
        type: 'res',
        id: 'test-uuid-123',
        ok: true,
        payload: {
          type: 'hello-ok',
          auth: { deviceToken: 'device-token-123' },
          policy: { tickIntervalMs: 1000 },
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(mockOptions.onHello).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'hello-ok' })
      );
      expect(mockOptions.onConnectionInfo).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'connected' })
      );
    });

    it('should sign device payload when challenge is received', async () => {
      mockSettings.url = 'wss://remote-gateway.example';
      client = new OpenClawClient({ ...mockOptions, settings: mockSettings });

      client.connect();
      mockWebSocket.triggerOpen();

      mockWebSocket.simulateMessage({
        type: 'event',
        event: 'connect.challenge',
        payload: { nonce: 'abc123' },
      });

      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(signDevicePayload).toHaveBeenCalled();
    });
  });

  describe('disconnect', () => {
    it('should close WebSocket connection', () => {
      client.connect();
      client.disconnect();

      expect(mockWebSocket.close).toHaveBeenCalledWith(1000, 'Client disconnect');
    });

    it('should handle disconnect when not connected', () => {
      // Should not throw
      expect(() => client.disconnect()).not.toThrow();
    });
  });

  describe('call', () => {
    it('should throw error when not connected', async () => {
      await expect(client.call('health')).rejects.toThrow('Gateway not connected');
    });

    it('should send request frame when connected', async () => {
      client.connect();
      mockWebSocket.triggerOpen();

      // Start call (will timeout, but we just want to verify send was called)
      const promise = client.call('health');

      expect(mockWebSocket.send).toHaveBeenCalledWith(
        expect.stringContaining('"type":"req"')
      );
      expect(mockWebSocket.send).toHaveBeenCalledWith(
        expect.stringContaining('"method":"health"')
      );

      // Simulate response to avoid timeout
      mockWebSocket.simulateMessage({
        type: 'res',
        id: 'test-uuid-123',
        ok: true,
        payload: { status: 'healthy' },
      });

      await promise;
    });

    it('should resolve when response received', async () => {
      client.connect();
      mockWebSocket.triggerOpen();

      const promise = client.call('health');

      // Simulate response
      mockWebSocket.simulateMessage({
        type: 'res',
        id: 'test-uuid-123',
        ok: true,
        payload: { status: 'healthy' },
      });

      const result = await promise;
      expect(result).toEqual({ status: 'healthy' });
    });

    it('should reject on error response', async () => {
      client.connect();
      mockWebSocket.triggerOpen();

      const promise = client.call('health');

      // Simulate error response
      mockWebSocket.simulateMessage({
        type: 'res',
        id: 'test-uuid-123',
        ok: false,
        error: { message: 'Server error' },
      });

      await expect(promise).rejects.toThrow('Server error');
    });

    it('should include idempotency key when provided', async () => {
      client.connect();
      mockWebSocket.triggerOpen();

      const promise = client.call('agent', { input: 'test' }, { idempotencyKey: 'idem-key-123' });

      expect(mockWebSocket.send).toHaveBeenCalledWith(
        expect.stringContaining('"idempotencyKey":"idem-key-123"')
      );

      // Clean up promise
      mockWebSocket.simulateMessage({
        type: 'res',
        id: 'test-uuid-123',
        ok: true,
        payload: {},
      });

      await promise;
    });
  });

  describe('sequence handling', () => {
    it('should call onSeqGap when sequence jumps', () => {
      client.connect();
      mockWebSocket.triggerOpen();

      mockWebSocket.simulateMessage({
        type: 'event',
        event: 'tick',
        seq: 1,
        payload: {},
      });

      mockWebSocket.simulateMessage({
        type: 'event',
        event: 'tick',
        seq: 3,
        payload: {},
      });

      expect(mockOptions.onSeqGap).toHaveBeenCalledWith(2, 3);
    });
  });

  describe('subscribe', () => {
    it('should register event handler', () => {
      const handler = vi.fn();
      client.subscribe('chat', handler);

      client.connect();
      mockWebSocket.triggerOpen();

      mockWebSocket.simulateMessage({
        type: 'event',
        event: 'chat',
        payload: { message: 'Hello' },
      });

      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          event: 'chat',
          payload: { message: 'Hello' },
        })
      );
    });

    it('should return unsubscribe function', () => {
      const handler = vi.fn();
      const unsubscribe = client.subscribe('chat', handler);

      client.connect();
      mockWebSocket.triggerOpen();

      unsubscribe();

      mockWebSocket.simulateMessage({
        type: 'event',
        event: 'chat',
        payload: { message: 'Hello' },
      });

      expect(handler).not.toHaveBeenCalled();
    });

    it('should support multiple handlers for same event', () => {
      const handler1 = vi.fn();
      const handler2 = vi.fn();

      client.subscribe('presence', handler1);
      client.subscribe('presence', handler2);

      client.connect();
      mockWebSocket.triggerOpen();

      mockWebSocket.simulateMessage({
        type: 'event',
        event: 'presence',
        payload: { agents: [] },
      });

      expect(handler1).toHaveBeenCalled();
      expect(handler2).toHaveBeenCalled();
    });
  });

  describe('message handling', () => {
    it('should call onEvent for gateway events', () => {
      client.connect();
      mockWebSocket.triggerOpen();

      mockWebSocket.simulateMessage({
        type: 'event',
        event: 'health',
        payload: { uptime: 1000 },
      });

      expect(mockOptions.onEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          event: 'health',
          payload: { uptime: 1000 },
        })
      );
    });

    it('should detect sequence gaps and call onSeqGap', () => {
      client.connect();
      mockWebSocket.triggerOpen();

      // First event with seq 1
      mockWebSocket.simulateMessage({
        type: 'event',
        event: 'test',
        seq: 1,
        payload: {},
      });

      // Skip to seq 5 (gap of 2,3,4)
      mockWebSocket.simulateMessage({
        type: 'event',
        event: 'test',
        seq: 5,
        payload: {},
      });

      expect(mockOptions.onSeqGap).toHaveBeenCalledWith(2, 5);
    });

    it('should handle invalid JSON gracefully', () => {
      client.connect();
      mockWebSocket.triggerOpen();

      // Trigger invalid JSON message
      mockWebSocket.onmessage?.({ data: 'not valid json{' });

      expect(mockOptions.onError).toHaveBeenCalled();
    });

    it('should call onHello for hello-ok events', () => {
      client.connect();
      mockWebSocket.triggerOpen();

      mockWebSocket.simulateMessage({
        type: 'event',
        event: 'hello-ok',
        payload: { auth: { deviceToken: 'new-token' } },
      });

      expect(mockOptions.onHello).toHaveBeenCalledWith({ auth: { deviceToken: 'new-token' } });
      expect(mockOptions.onConnectionInfo).toHaveBeenCalledWith({ status: 'connected' });
    });
  });

  describe('error handling', () => {
    it('should update connection info on socket error', () => {
      client.connect();
      mockWebSocket.triggerOpen();

      mockWebSocket.simulateError();

      expect(mockOptions.onConnectionInfo).toHaveBeenCalledWith({
        lastError: 'Connection error',
      });
    });

    it('should update connection info on socket close', () => {
      client.connect();
      mockWebSocket.triggerOpen();

      mockWebSocket.simulateClose(1006, 'Abnormal closure');

      expect(mockOptions.onConnectionInfo).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'disconnected',
        })
      );
    });

    it('should reject pending requests on connection close', async () => {
      client.connect();
      mockWebSocket.triggerOpen();

      const promise = client.call('health');

      mockWebSocket.simulateClose(1006, 'Connection lost');

      await expect(promise).rejects.toThrow('Connection closed before response');
    });
  });
});
