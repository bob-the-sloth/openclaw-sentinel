import { useState } from "react";
import { Bug, Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

interface DebugPanelProps {
  eventBuffer: Array<Record<string, unknown>>;
  rpcHistory: Array<Record<string, unknown>>;
  onCall: (method: string, params?: Record<string, unknown>) => Promise<unknown>;
}

export function DebugPanel({ eventBuffer, rpcHistory, onCall }: DebugPanelProps) {
  const [method, setMethod] = useState("status");
  const [paramsText, setParamsText] = useState("{}");
  const [lastResponse, setLastResponse] = useState<unknown>(null);

  return (
    <div className="flex-1 overflow-auto p-4 space-y-3">
      <h2 className="text-sm font-semibold">Debug</h2>
      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Bug className="h-4 w-4" />
            Manual RPC
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0 space-y-2">
          <Input
            value={method}
            onChange={(event) => setMethod(event.target.value)}
            placeholder="RPC method"
            className="h-8"
          />
          <Textarea
            value={paramsText}
            onChange={(event) => setParamsText(event.target.value)}
            className="min-h-[120px] font-mono text-xs"
          />
          <Button
            size="sm"
            onClick={async () => {
              let params: Record<string, unknown> | undefined;
              try {
                params = JSON.parse(paramsText);
              } catch {
                params = undefined;
              }
              const response = await onCall(method, params);
              setLastResponse(response);
            }}
          >
            <Send className="h-3.5 w-3.5 mr-1" />
            Call
          </Button>
          <pre className="text-xs bg-muted p-2 rounded-md overflow-auto max-h-44">
            {JSON.stringify(lastResponse, null, 2)}
          </pre>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm">Event Stream</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <pre className="text-xs bg-muted p-2 rounded-md overflow-auto max-h-52">
            {JSON.stringify(eventBuffer.slice(0, 30), null, 2)}
          </pre>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm">RPC History</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <pre className="text-xs bg-muted p-2 rounded-md overflow-auto max-h-52">
            {JSON.stringify(rpcHistory.slice(0, 30), null, 2)}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
