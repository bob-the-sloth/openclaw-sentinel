import { Download, Logs, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/EmptyState";
import type { LogEntry } from "@/types/logs";

interface LogsPanelProps {
  entries: LogEntry[];
  streaming: boolean;
  query: string;
  onQueryChange: (next: string) => void;
  onToggleTail: (enabled: boolean) => void;
}

export function LogsPanel({
  entries,
  streaming,
  query,
  onQueryChange,
  onToggleTail,
}: LogsPanelProps) {
  const filtered = entries.filter((entry) =>
    query.trim()
      ? `${entry.source} ${entry.message}`.toLowerCase().includes(query.toLowerCase())
      : true,
  );

  return (
    <div className="flex-1 overflow-auto p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Logs</h2>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => onToggleTail(!streaming)}>
            {streaming ? <Pause className="h-3.5 w-3.5 mr-1" /> : <Play className="h-3.5 w-3.5 mr-1" />}
            {streaming ? "Pause" : "Tail"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const text = filtered
                .map((entry) => `[${entry.ts}] [${entry.level}] [${entry.source}] ${entry.message}`)
                .join("\n");
              const blob = new Blob([text], { type: "text/plain" });
              const url = URL.createObjectURL(blob);
              const anchor = document.createElement("a");
              anchor.href = url;
              anchor.download = "openclaw-logs.txt";
              anchor.click();
              URL.revokeObjectURL(url);
            }}
          >
            <Download className="h-3.5 w-3.5 mr-1" />
            Export
          </Button>
        </div>
      </div>
      <Input
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        className="h-8"
        placeholder="Filter logs..."
      />
      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm">Stream</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="font-mono text-xs rounded-md bg-muted p-2 max-h-[520px] overflow-auto space-y-1">
            {filtered.slice(0, 1000).map((entry) => (
              <div key={entry.id}>
                [{entry.ts}] [{entry.level}] [{entry.source}] {entry.message}
              </div>
            ))}
            {filtered.length === 0 && (
              <EmptyState
                icon={Logs}
                heading="No logs yet"
                subtext={query.trim() ? "No matches found" : "Logs will appear when activity starts"}
                illustration={query.trim() ? "search" : "empty"}
                size="sm"
              />
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
