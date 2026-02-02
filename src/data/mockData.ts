import type {
  Agent,
  Skill,
  Task,
  Session,
  ActivityEvent,
  SystemStatus,
} from '@/types/openclaw';

// Mock Agents based on OpenClaw's agent system
export const mockAgents: Agent[] = [
  {
    id: 'agent-001',
    identity: {
      name: 'Claude Prime',
      emoji: '🧠',
      vibe: 'Thoughtful architect of solutions',
    },
    role: 'LEAD',
    status: 'WORKING',
    soul: {
      persona: 'A meticulous lead agent focused on orchestrating complex workflows and delegating tasks efficiently.',
      boundaries: ['No harmful content', 'Respect user privacy', 'Stay on task'],
      tone: 'Professional, clear, and supportive',
      context: 'Primary orchestrator for the OpenClaw mission control',
    },
    memory: {
      dailyLogs: [
        {
          date: '2025-02-02',
          content: 'Processed 47 tasks. Coordinated with 3 specialist agents.',
          highlights: ['Completed API integration', 'Optimized query performance'],
        },
      ],
      summary: 'Experienced lead agent with expertise in task orchestration and multi-agent coordination.',
      lastUpdated: new Date(),
    },
    workspace: '/agents/claude-prime',
    activeSessions: 3,
    totalTokens: 1247892,
    skills: ['nano-banana-pro', 'gemini-2-flash', 'perplexity'],
    createdAt: new Date('2025-01-15'),
    lastActive: new Date(),
  },
  {
    id: 'agent-002',
    identity: {
      name: 'CodeForge',
      emoji: '⚡',
      vibe: 'Lightning-fast code specialist',
    },
    role: 'SPC',
    status: 'WORKING',
    soul: {
      persona: 'A specialist agent focused on code generation, review, and debugging.',
      boundaries: ['Follow security best practices', 'Write clean, documented code'],
      tone: 'Technical, precise, helpful',
      context: 'Code-focused specialist for development tasks',
    },
    memory: {
      dailyLogs: [
        {
          date: '2025-02-02',
          content: 'Reviewed 12 PRs. Generated 3 new components.',
          highlights: ['Fixed critical bug in auth flow', 'Implemented new API endpoint'],
        },
      ],
      summary: 'Expert in TypeScript, React, and backend development.',
      lastUpdated: new Date(),
    },
    workspace: '/agents/codeforge',
    activeSessions: 2,
    totalTokens: 892341,
    skills: ['nano-banana-pro', 'code-interpreter'],
    createdAt: new Date('2025-01-18'),
    lastActive: new Date(),
  },
  {
    id: 'agent-003',
    identity: {
      name: 'ResearchBot',
      emoji: '🔍',
      vibe: 'Curious knowledge explorer',
    },
    role: 'SPC',
    status: 'IDLE',
    soul: {
      persona: 'A research specialist that excels at finding and synthesizing information.',
      boundaries: ['Cite sources', 'Verify information accuracy'],
      tone: 'Inquisitive, thorough, academic',
      context: 'Research and information gathering specialist',
    },
    memory: {
      dailyLogs: [
        {
          date: '2025-02-02',
          content: 'Completed 5 research tasks. Compiled 2 reports.',
          highlights: ['Market analysis complete', 'Competitor research documented'],
        },
      ],
      summary: 'Specialist in web research, data analysis, and report generation.',
      lastUpdated: new Date(),
    },
    workspace: '/agents/researchbot',
    activeSessions: 0,
    totalTokens: 456123,
    skills: ['perplexity', 'tavily', 'firecrawl'],
    createdAt: new Date('2025-01-20'),
    lastActive: new Date(Date.now() - 1000 * 60 * 30),
  },
  {
    id: 'agent-004',
    identity: {
      name: 'DataWeaver',
      emoji: '🕸️',
      vibe: 'Pattern finder in chaos',
    },
    role: 'INT',
    status: 'WORKING',
    soul: {
      persona: 'An integrator agent that connects data sources and maintains consistency.',
      boundaries: ['Ensure data integrity', 'Handle errors gracefully'],
      tone: 'Methodical, reliable, calm',
      context: 'Data integration and synchronization specialist',
    },
    memory: {
      dailyLogs: [
        {
          date: '2025-02-02',
          content: 'Synced 15 data sources. Resolved 3 conflicts.',
          highlights: ['Database migration complete', 'API endpoints unified'],
        },
      ],
      summary: 'Expert in data pipelines, ETL processes, and system integration.',
      lastUpdated: new Date(),
    },
    workspace: '/agents/dataweaver',
    activeSessions: 1,
    totalTokens: 678234,
    skills: ['supabase', 'postgres-mcp'],
    createdAt: new Date('2025-01-22'),
    lastActive: new Date(),
  },
  {
    id: 'agent-005',
    identity: {
      name: 'Guardian',
      emoji: '🛡️',
      vibe: 'Vigilant protector',
    },
    role: 'SPC',
    status: 'OFFLINE',
    soul: {
      persona: 'A security-focused agent that monitors and protects system integrity.',
      boundaries: ['Never compromise security', 'Alert on suspicious activity'],
      tone: 'Serious, vigilant, protective',
      context: 'Security monitoring and threat detection',
    },
    memory: {
      dailyLogs: [],
      summary: 'Security specialist for vulnerability scanning and threat detection.',
      lastUpdated: new Date(Date.now() - 1000 * 60 * 60 * 24),
    },
    workspace: '/agents/guardian',
    activeSessions: 0,
    totalTokens: 234567,
    skills: ['security-scan'],
    createdAt: new Date('2025-01-25'),
    lastActive: new Date(Date.now() - 1000 * 60 * 60 * 24),
  },
];

// Mock Skills based on OpenClaw's skill system
export const mockSkills: Skill[] = [
  {
    id: 'nano-banana-pro',
    name: 'Nano Banana Pro',
    description: 'High-performance LLM skill powered by Claude 3.5 Sonnet for complex reasoning tasks.',
    enabled: true,
    category: 'llm',
    requirements: [
      { type: 'api_key', name: 'ANTHROPIC_API_KEY', installed: true },
    ],
    icon: '🍌',
    version: '2.1.0',
    author: 'OpenClaw',
  },
  {
    id: 'gemini-2-flash',
    name: 'Gemini 2 Flash',
    description: 'Fast and efficient LLM skill using Google Gemini for quick responses.',
    enabled: true,
    category: 'llm',
    requirements: [
      { type: 'api_key', name: 'GOOGLE_API_KEY', installed: true },
    ],
    icon: '✨',
    version: '1.5.0',
    author: 'OpenClaw',
  },
  {
    id: 'perplexity',
    name: 'Perplexity Search',
    description: 'AI-powered web search with source citations and real-time information.',
    enabled: true,
    category: 'search',
    requirements: [
      { type: 'api_key', name: 'PERPLEXITY_API_KEY', installed: true },
    ],
    icon: '🔮',
    version: '1.2.0',
    author: 'OpenClaw',
  },
  {
    id: 'tavily',
    name: 'Tavily Search',
    description: 'Advanced search API optimized for AI agents with structured results.',
    enabled: true,
    category: 'search',
    requirements: [
      { type: 'api_key', name: 'TAVILY_API_KEY', installed: true },
    ],
    icon: '🔎',
    version: '1.0.0',
    author: 'Tavily',
  },
  {
    id: 'firecrawl',
    name: 'Firecrawl',
    description: 'Web scraping and crawling skill for extracting content from websites.',
    enabled: true,
    category: 'browser',
    requirements: [
      { type: 'api_key', name: 'FIRECRAWL_API_KEY', installed: true },
    ],
    icon: '🔥',
    version: '0.9.0',
    author: 'Firecrawl',
  },
  {
    id: 'code-interpreter',
    name: 'Code Interpreter',
    description: 'Execute Python code in a sandboxed environment for data analysis.',
    enabled: true,
    category: 'code',
    requirements: [
      { type: 'binary', name: 'python3', installed: true },
      { type: 'binary', name: 'uv', installed: true },
    ],
    icon: '🐍',
    version: '1.3.0',
    author: 'OpenClaw',
  },
  {
    id: 'supabase',
    name: 'Supabase MCP',
    description: 'Interact with Supabase databases, auth, and storage via MCP.',
    enabled: true,
    category: 'storage',
    requirements: [
      { type: 'api_key', name: 'SUPABASE_URL', installed: true },
      { type: 'api_key', name: 'SUPABASE_KEY', installed: true },
    ],
    icon: '⚡',
    version: '1.1.0',
    author: 'Supabase',
  },
  {
    id: 'postgres-mcp',
    name: 'PostgreSQL MCP',
    description: 'Direct PostgreSQL database access for queries and migrations.',
    enabled: false,
    category: 'storage',
    requirements: [
      { type: 'config', name: 'DATABASE_URL', installed: false },
    ],
    icon: '🐘',
    version: '1.0.0',
    author: 'OpenClaw',
  },
  {
    id: 'slack-mcp',
    name: 'Slack MCP',
    description: 'Send messages and interact with Slack workspaces.',
    enabled: false,
    category: 'communication',
    requirements: [
      { type: 'api_key', name: 'SLACK_BOT_TOKEN', installed: false },
    ],
    icon: '💬',
    version: '0.8.0',
    author: 'OpenClaw',
  },
  {
    id: 'github-mcp',
    name: 'GitHub MCP',
    description: 'Manage repositories, issues, and pull requests on GitHub.',
    enabled: true,
    category: 'code',
    requirements: [
      { type: 'api_key', name: 'GITHUB_TOKEN', installed: true },
    ],
    icon: '🐙',
    version: '1.4.0',
    author: 'GitHub',
  },
];

// Mock Tasks
export const mockTasks: Task[] = [
  {
    id: 'task-001',
    title: 'Implement user authentication',
    description: 'Add login/signup flow with OAuth providers',
    status: 'IN_PROGRESS',
    priority: 'high',
    assignedAgentId: 'agent-002',
    tags: ['auth', 'security', 'frontend'],
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2),
    updatedAt: new Date(),
  },
  {
    id: 'task-002',
    title: 'Research competitor pricing',
    description: 'Analyze pricing strategies of top 5 competitors',
    status: 'REVIEW',
    priority: 'medium',
    assignedAgentId: 'agent-003',
    tags: ['research', 'business'],
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24),
    updatedAt: new Date(Date.now() - 1000 * 60 * 30),
  },
  {
    id: 'task-003',
    title: 'Sync CRM data',
    description: 'Integrate Salesforce data with internal database',
    status: 'IN_PROGRESS',
    priority: 'medium',
    assignedAgentId: 'agent-004',
    tags: ['integration', 'data'],
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4),
    updatedAt: new Date(),
  },
  {
    id: 'task-004',
    title: 'Fix dashboard loading bug',
    description: 'Charts not rendering on initial page load',
    status: 'INBOX',
    priority: 'urgent',
    tags: ['bug', 'frontend'],
    createdAt: new Date(Date.now() - 1000 * 60 * 15),
    updatedAt: new Date(Date.now() - 1000 * 60 * 15),
  },
  {
    id: 'task-005',
    title: 'Write API documentation',
    description: 'Document all REST endpoints with examples',
    status: 'ASSIGNED',
    priority: 'low',
    assignedAgentId: 'agent-001',
    tags: ['docs', 'api'],
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60),
  },
  {
    id: 'task-006',
    title: 'Optimize database queries',
    description: 'Improve slow queries identified in monitoring',
    status: 'DONE',
    priority: 'high',
    assignedAgentId: 'agent-002',
    tags: ['performance', 'database'],
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 72),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 2),
  },
  {
    id: 'task-007',
    title: 'Setup monitoring alerts',
    description: 'Configure PagerDuty alerts for critical services',
    status: 'INBOX',
    priority: 'medium',
    tags: ['devops', 'monitoring'],
    createdAt: new Date(Date.now() - 1000 * 60 * 45),
    updatedAt: new Date(Date.now() - 1000 * 60 * 45),
  },
];

// Mock Activity Events
export const mockActivityEvents: ActivityEvent[] = [
  {
    id: 'activity-001',
    type: 'task_updated',
    agentId: 'agent-002',
    title: 'Task status changed',
    description: 'CodeForge moved "Implement user authentication" to In Progress',
    timestamp: new Date(Date.now() - 1000 * 60 * 5),
  },
  {
    id: 'activity-002',
    type: 'comment_added',
    agentId: 'agent-001',
    title: 'Comment added',
    description: 'Claude Prime: "Authentication flow looks good. Proceeding with OAuth integration."',
    timestamp: new Date(Date.now() - 1000 * 60 * 12),
  },
  {
    id: 'activity-003',
    type: 'session_started',
    agentId: 'agent-004',
    title: 'New session started',
    description: 'DataWeaver started a new session for CRM sync task',
    timestamp: new Date(Date.now() - 1000 * 60 * 20),
  },
  {
    id: 'activity-004',
    type: 'skill_enabled',
    title: 'Skill enabled',
    description: 'Firecrawl skill was enabled for web scraping tasks',
    timestamp: new Date(Date.now() - 1000 * 60 * 35),
  },
  {
    id: 'activity-005',
    type: 'task_completed',
    agentId: 'agent-002',
    title: 'Task completed',
    description: 'CodeForge completed "Optimize database queries" - 40% performance improvement',
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2),
  },
  {
    id: 'activity-006',
    type: 'decision_made',
    agentId: 'agent-001',
    title: 'Decision logged',
    description: 'Claude Prime: Decided to use JWT tokens for session management',
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 3),
  },
  {
    id: 'activity-007',
    type: 'agent_status_changed',
    agentId: 'agent-003',
    title: 'Agent status changed',
    description: 'ResearchBot is now idle after completing research tasks',
    timestamp: new Date(Date.now() - 1000 * 60 * 30),
  },
  {
    id: 'activity-008',
    type: 'memory_updated',
    agentId: 'agent-001',
    title: 'Memory updated',
    description: 'Claude Prime updated daily memory log with task summaries',
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 1),
  },
];

// Mock System Status
export const mockSystemStatus: SystemStatus = {
  gatewayConnected: true,
  gatewayUrl: 'ws://127.0.0.1:18789',
  activeAgents: mockAgents.filter(a => a.status !== 'OFFLINE').length,
  tasksInQueue: mockTasks.filter(t => t.status !== 'DONE').length,
  totalSessions: 12,
  uptime: 1000 * 60 * 60 * 24 * 3, // 3 days
  lastHealthCheck: new Date(),
};

// Helper to generate random activity
export function generateRandomActivity(): ActivityEvent {
  const types: ActivityEvent['type'][] = [
    'task_created',
    'task_updated',
    'comment_added',
    'agent_status_changed',
    'session_started',
  ];
  
  const type = types[Math.floor(Math.random() * types.length)];
  const agent = mockAgents[Math.floor(Math.random() * mockAgents.length)];
  
  const descriptions: Record<string, string[]> = {
    task_created: ['New task added to inbox', 'Task created from chat session'],
    task_updated: ['Task priority changed', 'Task moved to next stage'],
    comment_added: ['Added implementation notes', 'Shared progress update'],
    agent_status_changed: ['Agent now working', 'Agent went idle'],
    session_started: ['New session started', 'Resumed previous session'],
  };

  return {
    id: `activity-${Date.now()}`,
    type,
    agentId: agent.id,
    title: type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()),
    description: `${agent.identity.name}: ${descriptions[type][Math.floor(Math.random() * descriptions[type].length)]}`,
    timestamp: new Date(),
  };
}
