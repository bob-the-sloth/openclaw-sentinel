import { describe, it, expect } from 'vitest';
import { mapAgent, mapSystemStatus } from './mapping';

describe('mapping', () => {
  it('maps presence payloads to agents with derived status', () => {
    const agent = mapAgent({
      id: 'client-1',
      displayName: 'Control UI',
      mode: 'operator',
      lastInputSeconds: 5,
    });

    expect(agent.id).toBe('client-1');
    expect(agent.identity.name).toBe('Control UI');
    expect(agent.status).toBe('WORKING');
  });

  it('marks agents offline when last input is stale', () => {
    const agent = mapAgent({
      id: 'client-2',
      displayName: 'Remote Node',
      lastInputSeconds: 600,
    });

    expect(agent.status).toBe('OFFLINE');
  });

  it('normalizes health uptime seconds to milliseconds', () => {
    const status = mapSystemStatus({ uptimeSeconds: 42 });
    expect(status.uptime).toBe(42000);
  });
});
