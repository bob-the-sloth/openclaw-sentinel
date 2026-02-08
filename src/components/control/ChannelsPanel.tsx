import { useMemo, useState } from "react";
import { Cable, Wifi, WifiOff, QrCode, CircleDot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/EmptyState";
import type { ChannelInfo } from "@/types/control-ui";

interface ChannelsPanelProps {
  channels: ChannelInfo[];
  loginState?: Record<string, unknown>;
  onAction: (action: "start" | "status" | "abort", channelId: string) => void;
}

export function ChannelsPanel({
  channels,
  loginState,
  onAction,
}: ChannelsPanelProps) {
  const [filter, setFilter] = useState("");
  const filtered = useMemo(() => {
    if (!filter.trim()) return channels;
    const q = filter.toLowerCase();
    return channels.filter(
      (channel) =>
        channel.id.toLowerCase().includes(q) ||
        channel.name?.toLowerCase().includes(q),
    );
  }, [channels, filter]);

  return (
    <div className="flex-1 overflow-auto p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Channels</h2>
        <Badge variant="secondary">{channels.length}</Badge>
      </div>
      <Input
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
        placeholder="Filter channels..."
        className="h-8"
      />

      {filtered.length === 0 && (
        <EmptyState
          icon={Cable}
          heading="No channels available"
          subtext={filter.trim() ? "Try a different search term" : "Channels will appear when configured"}
          illustration={filter.trim() ? "search" : "default"}
          size="sm"
        />
      )}

      <div className="space-y-2">
        {filtered.map((channel) => (
          <Card key={channel.id}>
            <CardHeader className="py-3">
              <CardTitle className="text-sm flex items-center justify-between">
                <span>{channel.name ?? channel.id}</span>
                <span className="inline-flex items-center gap-1 text-xs">
                  {channel.connected ? (
                    <Wifi className="h-3.5 w-3.5 text-status-working" />
                  ) : (
                    <WifiOff className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                  {channel.connected ? "connected" : "disconnected"}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 pb-3">
              <div className="flex items-center gap-2 pb-3">
                <Badge variant="outline">{channel.type ?? "unknown"}</Badge>
                <Badge variant="secondary">{channel.status ?? "idle"}</Badge>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onAction("start", channel.id)}
                >
                  <QrCode className="h-3.5 w-3.5 mr-1" />
                  Start Login
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onAction("status", channel.id)}
                >
                  <CircleDot className="h-3.5 w-3.5 mr-1" />
                  Status
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => onAction("abort", channel.id)}
                >
                  Abort
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {loginState && (
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Login State</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <pre className="text-xs bg-muted rounded-md p-2 overflow-auto">
              {JSON.stringify(loginState, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
