import { useMemo, useState } from "react";
import { AlertTriangle, FileCode } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import type { GatewayConfigState } from "@/types/config";

interface ConfigPanelProps {
  config: GatewayConfigState;
  onFetch: () => void;
  onSet: (nextConfig: Record<string, unknown>) => void;
  onApply: (confirmText: string) => void;
}

export function ConfigPanel({ config, onFetch, onSet, onApply }: ConfigPanelProps) {
  const [draftText, setDraftText] = useState("{}");
  const [confirmText, setConfirmText] = useState("");

  const currentValueText = useMemo(
    () => JSON.stringify(config.value ?? {}, null, 2),
    [config.value],
  );

  return (
    <div className="flex-1 overflow-auto p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Config</h2>
        <Button size="sm" variant="outline" onClick={onFetch}>
          Reload
        </Button>
      </div>

      <Tabs defaultValue="json">
        <TabsList>
          <TabsTrigger value="json">JSON</TabsTrigger>
          <TabsTrigger value="schema">Schema</TabsTrigger>
        </TabsList>
        <TabsContent value="json" className="mt-3 space-y-3">
          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-sm">Current Config</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <Textarea value={currentValueText} readOnly className="min-h-[220px] font-mono text-xs" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-sm">Patch / Replace</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-2">
              <Textarea
                value={draftText}
                onChange={(event) => setDraftText(event.target.value)}
                className="min-h-[220px] font-mono text-xs"
              />
              <Button
                size="sm"
                onClick={() => {
                  try {
                    onSet(JSON.parse(draftText));
                  } catch {
                    // Keep validation lightweight in panel; backend guards still apply.
                  }
                }}
              >
                <FileCode className="h-3.5 w-3.5 mr-1" />
                Save Config
              </Button>
            </CardContent>
          </Card>

          <Card className="border-destructive/40">
            <CardHeader className="py-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-destructive" />
                Apply Config (Guarded)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-2">
              <Input
                value={confirmText}
                onChange={(event) => setConfirmText(event.target.value)}
                placeholder='Type "APPLY CONFIG"'
                className="h-8"
              />
              <Button size="sm" variant="destructive" onClick={() => onApply(confirmText)}>
                Apply and Restart If Needed
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="schema" className="mt-3">
          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-sm">Config Schema</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <pre className="text-xs bg-muted rounded-md p-3 overflow-auto max-h-[460px]">
                {JSON.stringify(config.schema ?? {}, null, 2)}
              </pre>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
