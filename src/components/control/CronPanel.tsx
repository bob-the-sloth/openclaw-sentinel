import { useState } from "react";
import { Clock3, Play, Plus, Power } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/EmptyState";
import type { CronJob, CronRun } from "@/types/control-ui";

interface CronPanelProps {
  jobs: CronJob[];
  runs: CronRun[];
  onRefresh: () => void;
  onCreate: (job: Record<string, unknown>) => void;
  onRun: (jobId: string) => void;
  onToggle: (jobId: string, enabled: boolean) => void;
}

export function CronPanel({
  jobs,
  runs,
  onRefresh,
  onCreate,
  onRun,
  onToggle,
}: CronPanelProps) {
  const [name, setName] = useState("");
  const [schedule, setSchedule] = useState("0 * * * *");

  return (
    <div className="flex-1 overflow-auto p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Cron Jobs</h2>
        <Button size="sm" variant="outline" onClick={onRefresh}>
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm">Create Job</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Job name"
            className="h-8"
          />
          <Input
            value={schedule}
            onChange={(event) => setSchedule(event.target.value)}
            placeholder="Cron schedule"
            className="h-8"
          />
          <Button
            size="sm"
            onClick={() => {
              if (!name.trim()) return;
              onCreate({ name: name.trim(), schedule });
              setName("");
            }}
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Add Job
          </Button>
        </CardContent>
      </Card>

      {jobs.length === 0 && (
        <EmptyState
          icon={Clock3}
          heading="No cron jobs"
          subtext="Create a job to schedule recurring tasks"
          size="sm"
        />
      )}

      <div className="space-y-2">
        {jobs.map((job) => (
          <Card key={job.id}>
            <CardHeader className="py-3">
              <CardTitle className="text-sm flex items-center justify-between">
                <span>{job.name}</span>
                <Badge variant={job.enabled ? "default" : "secondary"}>
                  {job.enabled ? "enabled" : "disabled"}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 pb-3 space-y-2">
              <div className="text-xs text-muted-foreground">{job.schedule}</div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => onRun(job.id)}>
                  <Play className="h-3.5 w-3.5 mr-1" />
                  Run now
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onToggle(job.id, !job.enabled)}
                >
                  <Power className="h-3.5 w-3.5 mr-1" />
                  {job.enabled ? "Disable" : "Enable"}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {runs.length > 0 && (
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Recent Runs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {runs.slice(0, 10).map((run) => (
              <div
                key={run.id}
                className="text-xs flex items-center justify-between border-b border-border/60 pb-1"
              >
                <span>{run.jobId}</span>
                <span>{run.status}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
