export interface ChannelInfo {
  id: string;
  name: string;
  type?: string;
  status?: string;
  connected?: boolean;
  metadata?: Record<string, unknown>;
}

export interface CronJob {
  id: string;
  name: string;
  schedule: string;
  enabled: boolean;
  command?: string;
  lastRunAt?: string;
  nextRunAt?: string;
  metadata?: Record<string, unknown>;
}

export interface CronRun {
  id: string;
  jobId: string;
  status: string;
  startedAt: string;
  finishedAt?: string;
  output?: string;
}

export interface ApprovalPolicy {
  mode: "ask" | "allowlist" | "auto";
  denyByDefault?: boolean;
  metadata?: Record<string, unknown>;
}

export interface ApprovalAllowlistEntry {
  id: string;
  pattern: string;
  description?: string;
}

export interface UpdateReport {
  id: string;
  mode: "package" | "git";
  status: "running" | "ok" | "error";
  startedAt: string;
  completedAt?: string;
  output?: string;
  restartRequired?: boolean;
}
