import { gatewayFrameSchema, type GatewayEvent, type GatewayFrame, type GatewayRequest, type GatewayResponse, type GatewayMethod, type ConnectParams, PROTOCOL_VERSION } from './protocol';
import { getOrCreateDeviceIdentity, signChallenge } from './device';
import type { GatewaySettings, ConnectionInfo } from '@/config/gateway';

export interface OpenClawClientOptions {
  settings: GatewaySettings;
  onConnectionInfo?: (info: Partial<ConnectionInfo>) => void;
  onEvent?: (event: GatewayEvent) => void;
  onSeqGap?: (expected: number, actual: number) => void;
  onHello?: (payload: unknown) => void;
  onError?: (error: Error) => void;
}

export type EventHandler = (event: GatewayEvent) => void;

export class OpenClawClient {
  private socket: WebSocket | null = null;
  private options: OpenClawClientOptions;
  private pending = new Map<string, { resolve: (payload: unknown) => void; reject: (error: Error) => void }>();
  private handlers = new Map<string, Set<EventHandler>>();
  private lastSeq: number | null = null;
  private connectSent = false;

  constructor(options: OpenClawClientOptions) {
    this.options = options;
  }

  connect() {
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.connectSent = false;
    this.socket = new WebSocket(this.options.settings.url);
    this.options.onConnectionInfo?.({ status: 'connecting', lastError: null });

    this.socket.onopen = () => {
      this.options.onConnectionInfo?.({ status: 'connecting', lastConnected: new Date(), isDemoMode: false });
      this.scheduleConnectFallback();
    };

    this.socket.onmessage = (event) => {
      this.handleMessage(event.data);
    };

    this.socket.onerror = () => {
      this.options.onConnectionInfo?.({ lastError: 'Connection error' });
    };

    this.socket.onclose = (event) => {
      this.cleanup();
      this.options.onConnectionInfo?.({ status: 'disconnected' });
    };
  }

  disconnect() {
    this.cleanup();
    this.socket?.close(1000, 'Client disconnect');
    this.socket = null;
  }

  async call(method: GatewayMethod, params?: Record<string, unknown>, options?: { idempotencyKey?: string }): Promise<unknown> {
    const id = crypto.randomUUID();
    const frame: GatewayRequest = {
      type: 'req',
      id,
      method,
      params,
      idempotencyKey: options?.idempotencyKey,
    };

    const payload = JSON.stringify(frame);
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error('Gateway not connected');
    }

    this.socket.send(payload);

    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`Request timeout: ${method}`));
        }
      }, 15000);
    });
  }

  subscribe(event: string, handler: EventHandler): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set());
    }
    this.handlers.get(event)!.add(handler);
    return () => {
      this.handlers.get(event)?.delete(handler);
    };
  }

  private handleMessage(raw: string) {
    let parsed: GatewayFrame;
    try {
      const json = JSON.parse(raw);
      const validated = gatewayFrameSchema.safeParse(json);
      if (!validated.success) {
        return;
      }
      parsed = validated.data as GatewayFrame;
    } catch (error) {
      this.options.onError?.(error as Error);
      return;
    }

    if (parsed.type === 'res') {
      this.handleResponse(parsed);
      return;
    }

    if (parsed.type === 'event') {
      this.handleEvent(parsed);
    }
  }

  private handleResponse(response: GatewayResponse) {
    const pending = this.pending.get(response.id);
    if (!pending) return;
    this.pending.delete(response.id);

    if (response.ok) {
      pending.resolve(response.payload);
    } else {
      const message = response.error?.message ?? 'Gateway error';
      pending.reject(new Error(message));
    }
  }

  private async handleEvent(event: GatewayEvent) {
    if (typeof event.seq === 'number') {
      if (this.lastSeq !== null && event.seq > this.lastSeq + 1) {
        this.options.onSeqGap?.(this.lastSeq + 1, event.seq);
      }
      this.lastSeq = event.seq;
    }

    if (event.event === 'connect.challenge' && !this.connectSent) {
      await this.sendConnect(event.payload as { nonce?: string });
      return;
    }

    if (event.event === 'hello-ok') {
      this.options.onConnectionInfo?.({ status: 'connected' });
      this.options.onHello?.(event.payload);
    }

    this.options.onEvent?.(event);
    this.handlers.get(event.event)?.forEach((handler) => handler(event));
  }

  private scheduleConnectFallback() {
    window.setTimeout(() => {
      if (!this.connectSent) {
        this.sendConnect();
      }
    }, 500);
  }

  private async sendConnect(challenge?: { nonce?: string }) {
    if (this.connectSent) return;
    this.connectSent = true;

    const { settings } = this.options;
    const identity = await getOrCreateDeviceIdentity();

    const params: ConnectParams = {
      role: 'operator',
      scopes: settings.scopes,
      auth: {
        token: settings.token || undefined,
        password: settings.password || undefined,
        deviceToken: settings.deviceToken || undefined,
      },
      device: {
        id: identity.id,
        name: settings.client.displayName,
        publicKey: identity.publicKey,
      },
      client: {
        id: settings.client.id,
        instanceId: settings.client.instanceId,
        version: settings.client.version,
        platform: settings.client.platform,
        mode: settings.client.mode,
        displayName: settings.client.displayName,
      },
      minProtocol: PROTOCOL_VERSION,
      maxProtocol: PROTOCOL_VERSION,
    };

    if (challenge?.nonce) {
      params.device = {
        ...params.device,
        nonce: challenge.nonce,
        signedAt: Date.now(),
        signature: await signChallenge(challenge.nonce, identity),
      };
    }

    try {
      await this.call('connect', { ...params });
      this.options.onConnectionInfo?.({ status: 'connected', lastError: null });
    } catch (error) {
      this.options.onError?.(error as Error);
    }
  }

  private cleanup() {
    this.pending.forEach(({ reject }, id) => {
      reject(new Error(`Connection closed before response: ${id}`));
    });
    this.pending.clear();
    this.connectSent = false;
  }
}
