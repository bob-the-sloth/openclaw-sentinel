import { describe, it, expect } from 'vitest';
import { mapAgent, mapSkill, mapSystemStatus } from './mapping';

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

  it('maps skills.status payloads to UI skill shape', () => {
    const skill = mapSkill({
      skillKey: 'apple-notes',
      name: 'apple-notes',
      description: 'Notes integration',
      disabled: true,
      eligible: false,
      emoji: '📝',
      source: 'openclaw-bundled',
      requirements: {
        bins: ['memo'],
        anyBins: [],
        env: ['OPENAI_API_KEY'],
        config: [],
        os: [],
      },
      missing: {
        bins: ['memo'],
        anyBins: [],
        env: [],
        config: [],
        os: [],
      },
    });

    expect(skill.id).toBe('apple-notes');
    expect(skill.skillKey).toBe('apple-notes');
    expect(skill.enabled).toBe(false);
    expect(skill.disabled).toBe(true);
    expect(skill.icon).toBe('📝');
    expect(skill.eligible).toBe(false);
    expect(skill.requirements).toEqual([
      { type: 'binary', name: 'memo', installed: false },
      { type: 'api_key', name: 'OPENAI_API_KEY', installed: true },
    ]);
  });

  it('keeps legacy skill requirements array as-is', () => {
    const skill = mapSkill({
      id: 'legacy-skill',
      name: 'Legacy Skill',
      enabled: true,
      requirements: [{ type: 'binary', name: 'python3', installed: true }],
    });

    expect(skill.requirements).toEqual([
      { type: 'binary', name: 'python3', installed: true },
    ]);
  });
});
