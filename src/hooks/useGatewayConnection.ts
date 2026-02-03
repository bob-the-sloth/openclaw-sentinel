import { useCallback, useEffect, useRef, useState } from 'react';
import { GATEWAY_DEFAULTS, type ConnectionStatus, type ConnectionInfo, type GatewaySettings } from '@/config/gateway';
import type { Agent, Task, Session, ActivityEvent, SystemStatus, RealtimeEvent } from '@/types/openclaw';

interface GatewayEventHandlers {
  onAgentUpdate?: (agent: Agent) => void;
  onTaskUpdate?: (task: Task) => void;
  onSessionUpdate?: (session: Session) => void;
  onActivityEvent?: (activity: ActivityEvent) => void;
  onSystemStatus?: (status: SystemStatus) => void;
  onConnectionChange?: (info: ConnectionInfo) => void;
}

interface UseGatewayConnectionOptions extends GatewayEventHandlers {
  config?: GatewaySettings;
}

interface UseGatewayConnectionReturn {
  connectionInfo: ConnectionInfo;
  connect: () => void;
  disconnect: () => void;
  send: (message: object) => boolean;
}

export function useGatewayConnection(options: UseGatewayConnectionOptions = {}): UseGatewayConnectionReturn {
  const { config = GATEWAY_DEFAULTS, ...handlers } = options;
  const [connectionInfo, setConnectionInfo] = useState<ConnectionInfo>({
    status: 'disconnected',
    reconnectAttempts: 0,
    lastConnected: null,
    messagesReceived: 0,
    lastError: null,
    isDemoMode: true,
    devicePaired: false,
    policyTickIntervalMs: null,
  });

  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const heartbeatIntervalRef = useRef<number | null>(null);
  const heartbeatTimeoutRef = useRef<number | null>(null);
  const handlersRef = useRef(handlers);
  const reconnectAttemptsRef = useRef(0);
  const messagesReceivedRef = useRef(0);

  // Keep handlers ref updated
  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  const clearTimers = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
      heartbeatIntervalRef.current = null;
    }
    if (heartbeatTimeoutRef.current) {
      clearTimeout(heartbeatTimeoutRef.current);
      heartbeatTimeoutRef.current = null;
    }
  }, []);

  const updateConnectionInfo = useCallback((updates: Partial<ConnectionInfo>) => {
    setConnectionInfo(prev => {
      const newInfo = { ...prev, ...updates };
      handlersRef.current.onConnectionChange?.(newInfo);
      return newInfo;
    });
  }, []);

  const configRef = useRef(config);
  
  // Update config ref when it changes
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const startHeartbeat = useCallback(() => {
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
    }

    heartbeatIntervalRef.current = window.setInterval(() => {
      if (socketRef.current?.readyState === WebSocket.OPEN) {
        // Send ping
        socketRef.current.send(JSON.stringify({ action: 'ping', timestamp: Date.now() }));
        
        // Set timeout for pong response
        heartbeatTimeoutRef.current = window.setTimeout(() => {
          console.warn('[Gateway] Heartbeat timeout, reconnecting...');
          socketRef.current?.close();
        }, configRef.current.heartbeat.timeout);
      }
    }, configRef.current.heartbeat.interval);
  }, []);

  const handleMessage = useCallback((event: MessageEvent) => {
    // Clear heartbeat timeout on any message (including pong)
    if (heartbeatTimeoutRef.current) {
      clearTimeout(heartbeatTimeoutRef.current);
      heartbeatTimeoutRef.current = null;
    }

    try {
      const data = JSON.parse(event.data);
      
      // Handle pong response
      if (data.action === 'pong') {
        return;
      }

      // Validate as RealtimeEvent
      const realtimeEvent = data as RealtimeEvent;
      
      messagesReceivedRef.current += 1;
      updateConnectionInfo({ messagesReceived: messagesReceivedRef.current });

      // Route to appropriate handler based on event type
      switch (realtimeEvent.type) {
        case 'agent_update':
          handlersRef.current.onAgentUpdate?.(realtimeEvent.payload as Agent);
          break;
        case 'task_update':
          handlersRef.current.onTaskUpdate?.(realtimeEvent.payload as Task);
          break;
        case 'session_update':
          handlersRef.current.onSessionUpdate?.(realtimeEvent.payload as Session);
          break;
        case 'activity':
          handlersRef.current.onActivityEvent?.(realtimeEvent.payload as ActivityEvent);
          break;
        case 'system_status':
          handlersRef.current.onSystemStatus?.(realtimeEvent.payload as SystemStatus);
          break;
        default:
          console.warn('[Gateway] Unknown event type:', realtimeEvent.type);
      }
    } catch (error) {
      console.error('[Gateway] Failed to parse message:', error);
    }
  }, [updateConnectionInfo]);

  const scheduleReconnect = useCallback(() => {
    const { maxAttempts, baseDelay, maxDelay, backoffMultiplier } = configRef.current.reconnect;

    if (reconnectAttemptsRef.current >= maxAttempts) {
      console.log('[Gateway] Max reconnect attempts reached, staying in demo mode');
      updateConnectionInfo({
        status: 'disconnected',
        isDemoMode: true,
        lastError: 'Max reconnection attempts reached',
      });
      return;
    }

    const delay = Math.min(
      baseDelay * Math.pow(backoffMultiplier, reconnectAttemptsRef.current),
      maxDelay
    );

    reconnectAttemptsRef.current += 1;
    updateConnectionInfo({
      status: 'reconnecting',
      reconnectAttempts: reconnectAttemptsRef.current,
    });

    console.log(`[Gateway] Reconnecting in ${delay}ms (attempt ${reconnectAttemptsRef.current}/${maxAttempts})`);

    reconnectTimeoutRef.current = window.setTimeout(() => {
      connect();
    }, delay);
  }, [updateConnectionInfo]);

  const connect = useCallback(() => {
    // Don't connect if we're already connecting or connected
    if (socketRef.current?.readyState === WebSocket.CONNECTING || 
        socketRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    clearTimers();
    updateConnectionInfo({ status: 'connecting', lastError: null });

    try {
      const socket = new WebSocket(configRef.current.url);
      socketRef.current = socket;

      socket.onopen = () => {
        console.log('[Gateway] Connected to', configRef.current.url);
        reconnectAttemptsRef.current = 0;
        messagesReceivedRef.current = 0;
        
        updateConnectionInfo({
          status: 'connected',
          reconnectAttempts: 0,
          lastConnected: new Date(),
          messagesReceived: 0,
          isDemoMode: false,
          lastError: null,
        });

        // Start heartbeat
        startHeartbeat();

        // Subscribe to all channels
        socket.send(JSON.stringify({
          action: 'subscribe',
          channels: ['agents', 'tasks', 'sessions', 'activities', 'system'],
        }));
      };

      socket.onclose = (event) => {
        console.log('[Gateway] Connection closed:', event.code, event.reason);
        clearTimers();
        
        // Don't reconnect if this was intentional (code 1000)
        if (event.code !== 1000) {
          scheduleReconnect();
        } else {
          updateConnectionInfo({
            status: 'disconnected',
            isDemoMode: true,
          });
        }
      };

      socket.onerror = (error) => {
        console.error('[Gateway] Connection error:', error);
        updateConnectionInfo({
          lastError: 'Connection failed',
        });
      };

      socket.onmessage = handleMessage;

    } catch (error) {
      console.error('[Gateway] Failed to create WebSocket:', error);
      updateConnectionInfo({
        status: 'disconnected',
        lastError: error instanceof Error ? error.message : 'Failed to connect',
        isDemoMode: true,
      });
      scheduleReconnect();
    }
  }, [clearTimers, updateConnectionInfo, startHeartbeat, handleMessage, scheduleReconnect]);

  const disconnect = useCallback(() => {
    clearTimers();
    reconnectAttemptsRef.current = 0;
    
    if (socketRef.current) {
      socketRef.current.close(1000, 'User initiated disconnect');
      socketRef.current = null;
    }
    
    updateConnectionInfo({
      status: 'disconnected',
      reconnectAttempts: 0,
      isDemoMode: true,
    });
  }, [clearTimers, updateConnectionInfo]);

  const send = useCallback((message: object): boolean => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(message));
      return true;
    }
    return false;
  }, []);

  // Connect on mount
  useEffect(() => {
    connect();

    // Handle browser online/offline events
    const handleOnline = () => {
      console.log('[Gateway] Browser online, attempting reconnect');
      connect();
    };

    const handleOffline = () => {
      console.log('[Gateway] Browser offline');
      clearTimers();
      updateConnectionInfo({
        status: 'disconnected',
        lastError: 'Browser offline',
        isDemoMode: true,
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      disconnect();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    connectionInfo,
    connect,
    disconnect,
    send,
  };
}
