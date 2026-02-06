import { useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { UpdateReport } from "@/types/control-ui";

interface UpdatePanelProps {
  latest?: UpdateReport;
  history: UpdateReport[];
  onRun: (mode: "package" | "git", confirmText: string) => void;
}

export function UpdatePanel({ latest, history, onRun }: UpdatePanelProps) {
  const [mode, setMode] = useState<"package" | "git">("package");
  const [confirmText, setConfirmText] = useState("");

  return (
    <div className="flex-1 overflow-auto p-4 space-y-3">
      <h2 className="text-sm font-semibold">Update</h2>
      <Card className="border-destructive/40">
        <CardHeader className="py-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            Run Update (Guarded)
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0 space-y-2">
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={mode === "package" ? "default" : "outline"}
              onClick={() => setMode("package")}
            >
              Package
            </Button>
            <Button
              size="sm"
              variant={mode === "git" ? "default" : "outline"}
              onClick={() => setMode("git")}
            >
              Git
            </Button>
          </div>
          <Input
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            placeholder='Type "RUN UPDATE"'
            className="h-8"
          />
          <Button size="sm" variant="destructive" onClick={() => onRun(mode, confirmText)}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" />
            Run Update
          </Button>
        </CardContent>
      </Card>

      {latest && (
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Latest Report</CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs space-y-2">
            <div className="flex items-center gap-2">
              <Badge variant="outline">{latest.mode}</Badge>
              <Badge
                variant={
                  latest.status === "ok"
                    ? "default"
                    : latest.status === "error"
                      ? "destructive"
                      : "secondary"
                }
              >
                {latest.status}
              </Badge>
            </div>
            <pre className="bg-muted p-2 rounded-md overflow-auto max-h-[220px]">
              {latest.output ?? "(no output)"}
            </pre>
          </CardContent>
        </Card>
      )}

      {history.length > 0 && (
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">History</CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-1">
            {history.slice(0, 20).map((report) => (
              <div key={report.id} className="text-xs flex items-center justify-between">
                <span>{report.mode}</span>
                <span>{report.status}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
