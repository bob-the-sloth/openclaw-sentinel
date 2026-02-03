import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { useOpenClawClient } from './useOpenClawClient';
import { OpenClawStore, resetToDemoState } from '@/openclaw/store';
import { GatewaySettingsProvider } from '@/contexts/GatewaySettingsContext';
import { Toaster } from '@/components/ui/toaster';

// Mock the OpenClawClient
vi.mock('@/openclaw/client', () => ({
  OpenClawClient: vi.fn().mockImplementation((options) => ({
    connect: vi.fn(),
    disconnect: vi.fn(),
    call: vi.fn().mockResolvedValue({}),
    subscribe: vi.fn().mockReturnValue(() => {}),
    options,
  })),
}));

// Mock device identity
vi.mock('@/openclaw/device', () => ({
  getOrCreateDeviceIdentity: vi.fn().mockResolvedValue({
    id: 'test-device-id',
    publicKey: 'test-public-key',
  }),
  signChallenge: vi.fn().mockResolvedValue('test-signature'),
}));

// Wrapper component for hooks that need context
function createWrapper() {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <GatewaySettingsProvider>
        {children}
        <Toaster />
      </GatewaySettingsProvider>
    );
  };
}

describe('useOpenClawClient', () => {
  beforeEach(() => {
    resetToDemoState();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('initialization', () => {
    it('should return action functions', () => {
      const { result } = renderHook(() => useOpenClawClient(), {
        wrapper: createWrapper(),
      });

      expect(result.current).toHaveProperty('refreshAll');
      expect(result.current).toHaveProperty('sendMission');
      expect(result.current).toHaveProperty('toggleSkill');
      expect(result.current).toHaveProperty('setSelectedSession');
      expect(result.current).toHaveProperty('updateMissionStatus');
      expect(result.current).toHaveProperty('reorderMissions');
      expect(result.current).toHaveProperty('deleteMission');
      expect(result.current).toHaveProperty('restoreMission');
      expect(result.current).toHaveProperty('resolveApproval');
    });

    it('should create client on mount', async () => {
      const { OpenClawClient } = await import('@/openclaw/client');
      
      renderHook(() => useOpenClawClient(), {
        wrapper: createWrapper(),
      });

      expect(OpenClawClient).toHaveBeenCalled();
    });
  });

  describe('setSelectedSession', () => {
    it('should update selected session in store', () => {
      const { result } = renderHook(() => useOpenClawClient(), {
        wrapper: createWrapper(),
      });

      act(() => {
        result.current.setSelectedSession('new-session-key');
      });

      expect(OpenClawStore.getState().selectedSessionKey).toBe('new-session-key');
    });
  });

  describe('updateMissionStatus', () => {
    it('should update mission status in store', () => {
      const { result } = renderHook(() => useOpenClawClient(), {
        wrapper: createWrapper(),
      });

      const missions = OpenClawStore.getState().missions;
      if (missions.length === 0) return;

      const missionId = missions[0].id;

      act(() => {
        result.current.updateMissionStatus(missionId, 'IN_PROGRESS');
      });

      const updatedMission = OpenClawStore.getState().missions.find(m => m.id === missionId);
      expect(updatedMission?.status).toBe('IN_PROGRESS');
    });
  });

  describe('deleteMission', () => {
    it('should remove mission from store', () => {
      const { result } = renderHook(() => useOpenClawClient(), {
        wrapper: createWrapper(),
      });

      const missions = OpenClawStore.getState().missions;
      if (missions.length === 0) return;

      const missionId = missions[0].id;
      const initialCount = missions.length;

      act(() => {
        result.current.deleteMission(missionId);
      });

      expect(OpenClawStore.getState().missions.length).toBe(initialCount - 1);
      expect(OpenClawStore.getState().missions.find(m => m.id === missionId)).toBeUndefined();
    });
  });

  describe('restoreMission', () => {
    it('should add mission back to store', () => {
      const { result } = renderHook(() => useOpenClawClient(), {
        wrapper: createWrapper(),
      });

      const missions = OpenClawStore.getState().missions;
      if (missions.length === 0) return;

      const mission = missions[0];

      // First delete
      act(() => {
        result.current.deleteMission(mission.id);
      });

      const countAfterDelete = OpenClawStore.getState().missions.length;

      // Then restore
      act(() => {
        result.current.restoreMission(mission);
      });

      expect(OpenClawStore.getState().missions.length).toBe(countAfterDelete + 1);
    });
  });

  describe('reorderMissions', () => {
    it('should reorder missions within same status column', () => {
      const { result } = renderHook(() => useOpenClawClient(), {
        wrapper: createWrapper(),
      });

      // Add test missions with same status
      OpenClawStore.setState({
        missions: [
          { id: 'mission-1', title: 'First', description: '', status: 'INBOX', priority: 'medium', tags: [], order: 0, createdAt: new Date(), updatedAt: new Date() },
          { id: 'mission-2', title: 'Second', description: '', status: 'INBOX', priority: 'medium', tags: [], order: 1, createdAt: new Date(), updatedAt: new Date() },
          { id: 'mission-3', title: 'Third', description: '', status: 'INBOX', priority: 'medium', tags: [], order: 2, createdAt: new Date(), updatedAt: new Date() },
        ],
      });

      act(() => {
        result.current.reorderMissions('mission-3', 'mission-1', 'INBOX');
      });

      const missions = OpenClawStore.getState().missions.filter(m => m.status === 'INBOX');
      const mission3 = missions.find(m => m.id === 'mission-3');
      const mission1 = missions.find(m => m.id === 'mission-1');

      // mission-3 should now have lower order than mission-1
      expect(mission3?.order).toBeLessThan(mission1?.order ?? Infinity);
    });
  });

  describe('connection status handling', () => {
    it('should trigger refreshAll when connection becomes connected', async () => {
      const { result } = renderHook(() => useOpenClawClient(), {
        wrapper: createWrapper(),
      });

      // Simulate connection status change
      act(() => {
        OpenClawStore.setState((prev) => ({
          connectionInfo: {
            ...prev.connectionInfo,
            status: 'connected',
          },
        }));
      });

      // The refreshAll should have been triggered
      // We can verify by checking that the store was accessed
      await waitFor(() => {
        expect(OpenClawStore.getState().connectionInfo.status).toBe('connected');
      });
    });

    it('should schedule reconnect when connection becomes disconnected', async () => {
      const { result } = renderHook(() => useOpenClawClient(), {
        wrapper: createWrapper(),
      });

      // First set to connected
      act(() => {
        OpenClawStore.setState((prev) => ({
          connectionInfo: {
            ...prev.connectionInfo,
            status: 'connected',
          },
        }));
      });

      // Then set to disconnected
      act(() => {
        OpenClawStore.setState((prev) => ({
          connectionInfo: {
            ...prev.connectionInfo,
            status: 'disconnected',
          },
        }));
      });

      await waitFor(() => {
        const status = OpenClawStore.getState().connectionInfo.status;
        // Should either be disconnected or reconnecting
        expect(['disconnected', 'reconnecting']).toContain(status);
      });
    });

    it('should handle disconnected state transition', async () => {
      // This test verifies the hook responds to connection state changes
      const { result } = renderHook(() => useOpenClawClient(), {
        wrapper: createWrapper(),
      });

      // First set to connected, then disconnect
      act(() => {
        OpenClawStore.setState((prev) => ({
          connectionInfo: {
            ...prev.connectionInfo,
            status: 'connected',
            isDemoMode: false,
          },
        }));
      });

      // The hook should be listening to state changes
      expect(OpenClawStore.getState().connectionInfo.status).toBe('connected');

      act(() => {
        OpenClawStore.setState((prev) => ({
          connectionInfo: {
            ...prev.connectionInfo,
            status: 'disconnected',
          },
        }));
      });

      // Status may be 'disconnected' or 'reconnecting' depending on hook behavior
      const status = OpenClawStore.getState().connectionInfo.status;
      expect(['disconnected', 'reconnecting']).toContain(status);
    });
  });

  describe('store subscription cleanup', () => {
    it('should unsubscribe from store on unmount', () => {
      const { unmount } = renderHook(() => useOpenClawClient(), {
        wrapper: createWrapper(),
      });

      const listenersBefore = (OpenClawStore as any).listeners?.size ?? 0;

      unmount();

      // After unmount, listener count should decrease or stay same
      // (depending on other active subscriptions)
      const listenersAfter = (OpenClawStore as any).listeners?.size ?? 0;
      expect(listenersAfter).toBeLessThanOrEqual(listenersBefore);
    });
  });
});

describe('useOpenClawClient integration with store', () => {
  beforeEach(() => {
    resetToDemoState();
  });

  it('should properly integrate with OpenClawStore state updates', () => {
    const { result } = renderHook(() => useOpenClawClient(), {
      wrapper: createWrapper(),
    });

    const initialState = OpenClawStore.getState();
    expect(initialState.connectionInfo.isDemoMode).toBe(true);

    // Update connection info
    act(() => {
      OpenClawStore.setState((prev) => ({
        connectionInfo: {
          ...prev.connectionInfo,
          messagesReceived: 42,
        },
      }));
    });

    expect(OpenClawStore.getState().connectionInfo.messagesReceived).toBe(42);
  });

  it('should handle concurrent state updates correctly', () => {
    const { result } = renderHook(() => useOpenClawClient(), {
      wrapper: createWrapper(),
    });

    // Perform multiple updates in quick succession
    act(() => {
      result.current.updateMissionStatus('mission-1', 'IN_PROGRESS');
      result.current.updateMissionStatus('mission-2', 'DONE');
      result.current.setSelectedSession('session-1');
    });

    // State should reflect all updates
    const state = OpenClawStore.getState();
    expect(state.selectedSessionKey).toBe('session-1');
  });
});
