import { describe, it, expect, beforeEach } from 'vitest';
import { OpenClawStore, resetToDemoState, setChatForSession } from './store';

describe('OpenClawStore', () => {
  beforeEach(() => {
    // Reset to known state before each test
    resetToDemoState();
  });

  describe('setState', () => {
    it('should merge partial state object', () => {
      const initialAgents = OpenClawStore.getState().agents;
      
      OpenClawStore.setState({
        connectionInfo: {
          ...OpenClawStore.getState().connectionInfo,
          status: 'connected',
        },
      });

      const state = OpenClawStore.getState();
      expect(state.connectionInfo.status).toBe('connected');
      // Ensure other state is preserved
      expect(state.agents).toBe(initialAgents);
    });

    it('should accept function updater returning partial state', () => {
      OpenClawStore.setState((prev) => ({
        connectionInfo: {
          ...prev.connectionInfo,
          messagesReceived: prev.connectionInfo.messagesReceived + 5,
        },
      }));

      expect(OpenClawStore.getState().connectionInfo.messagesReceived).toBe(5);
    });

    it('should merge nested objects correctly', () => {
      const originalStatus = OpenClawStore.getState().systemStatus;
      
      OpenClawStore.setState({
        systemStatus: {
          ...originalStatus,
          activeAgents: 10,
        },
      });

      const state = OpenClawStore.getState();
      expect(state.systemStatus.activeAgents).toBe(10);
      // Other systemStatus properties should be preserved
      expect(state.systemStatus.tasksInQueue).toBe(originalStatus.tasksInQueue);
    });

    it('should notify subscribers when state changes', () => {
      let notifyCount = 0;
      const unsubscribe = OpenClawStore.subscribe(() => {
        notifyCount++;
      });

      OpenClawStore.setState({ nodes: [] });
      OpenClawStore.setState({ approvals: [] });

      expect(notifyCount).toBe(2);
      unsubscribe();
    });

    it('should allow unsubscribing from store', () => {
      let notifyCount = 0;
      const unsubscribe = OpenClawStore.subscribe(() => {
        notifyCount++;
      });

      OpenClawStore.setState({ nodes: [] });
      expect(notifyCount).toBe(1);

      unsubscribe();
      OpenClawStore.setState({ approvals: [] });
      expect(notifyCount).toBe(1); // Should not increase after unsubscribe
    });

    it('should handle multiple sequential updates', () => {
      OpenClawStore.setState((prev) => ({
        connectionInfo: { ...prev.connectionInfo, messagesReceived: 1 },
      }));
      OpenClawStore.setState((prev) => ({
        connectionInfo: { ...prev.connectionInfo, messagesReceived: prev.connectionInfo.messagesReceived + 1 },
      }));
      OpenClawStore.setState((prev) => ({
        connectionInfo: { ...prev.connectionInfo, messagesReceived: prev.connectionInfo.messagesReceived + 1 },
      }));

      expect(OpenClawStore.getState().connectionInfo.messagesReceived).toBe(3);
    });

    it('should preserve unrelated state slices', () => {
      const initialState = OpenClawStore.getState();
      
      OpenClawStore.setState({
        selectedSessionKey: 'new-session-key',
      });

      const newState = OpenClawStore.getState();
      expect(newState.selectedSessionKey).toBe('new-session-key');
      expect(newState.agents).toBe(initialState.agents);
      expect(newState.missions).toBe(initialState.missions);
      expect(newState.skills).toBe(initialState.skills);
      expect(newState.activities).toBe(initialState.activities);
    });
  });

  describe('resetToDemoState', () => {
    it('should reset connection info to demo mode', () => {
      OpenClawStore.setState({
        connectionInfo: {
          ...OpenClawStore.getState().connectionInfo,
          status: 'connected',
          isDemoMode: false,
          messagesReceived: 100,
        },
      });

      resetToDemoState();

      const state = OpenClawStore.getState();
      expect(state.connectionInfo.status).toBe('disconnected');
      expect(state.connectionInfo.isDemoMode).toBe(true);
      expect(state.systemStatus.gatewayConnected).toBe(false);
    });
  });

  describe('setChatForSession', () => {
    it('should set chat messages for a session', () => {
      const sessionKey = 'test-session';
      const messages = [
        { id: '1', role: 'user' as const, content: 'Hello', timestamp: new Date() },
        { id: '2', role: 'assistant' as const, content: 'Hi there!', timestamp: new Date() },
      ];

      setChatForSession(sessionKey, messages);

      const state = OpenClawStore.getState();
      expect(state.chatBySession[sessionKey]).toEqual(messages);
    });

    it('should update session transcript when setting chat', () => {
      const sessions = OpenClawStore.getState().sessions;
      if (sessions.length === 0) return; // Skip if no sessions

      const sessionKey = sessions[0].sessionKey;
      const messages = [
        { id: '1', role: 'user' as const, content: 'Test message', timestamp: new Date() },
      ];

      setChatForSession(sessionKey, messages);

      const updatedSession = OpenClawStore.getState().sessions.find(s => s.sessionKey === sessionKey);
      expect(updatedSession?.transcript).toEqual(messages);
    });
  });
});
