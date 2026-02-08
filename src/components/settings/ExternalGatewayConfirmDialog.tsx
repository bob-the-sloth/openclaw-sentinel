import { useState, useEffect } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AlertTriangle, Globe, Shield, Server } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  describeUrlLocation,
  extractHostFromUrl,
} from "@/lib/urlValidation";

export interface PendingGatewayConnection {
  url: string;
  token?: string;
  deviceToken?: string;
  scopes?: string[];
  source: "query-param" | "manual";
}

interface ExternalGatewayConfirmDialogProps {
  pending: PendingGatewayConnection | null;
  onConfirm: (saveToStorage: boolean) => void;
  onCancel: () => void;
}

export function ExternalGatewayConfirmDialog({
  pending,
  onConfirm,
  onCancel,
}: ExternalGatewayConfirmDialogProps) {
  const [saveToStorage, setSaveToStorage] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);

  // Reset state when dialog opens
  useEffect(() => {
    if (pending) {
      setSaveToStorage(false);
      setAcknowledged(false);
    }
  }, [pending]);

  if (!pending) return null;

  const location = describeUrlLocation(pending.url);
  const host = extractHostFromUrl(pending.url);
  const isFromQueryParam = pending.source === "query-param";

  return (
    <AlertDialog open={!!pending} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-2 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <AlertDialogTitle className="text-lg">
              External Gateway Connection
            </AlertDialogTitle>
          </div>
          <AlertDialogDescription asChild>
            <div className="space-y-4">
              {isFromQueryParam && (
                <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3 text-sm">
                  <strong className="text-destructive">Security Warning:</strong>{" "}
                  This connection was requested via a URL parameter. Only proceed
                  if you trust the source of the link.
                </div>
              )}

              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  You are about to connect to an external gateway server:
                </p>

                <div className="flex items-center gap-2 rounded-md border bg-muted/50 p-3">
                  {location === "private" ? (
                    <Server className="h-4 w-4 text-warning" />
                  ) : (
                    <Globe className="h-4 w-4 text-destructive" />
                  )}
                  <code className="text-sm font-mono break-all">{host}</code>
                  <Badge
                    variant={location === "private" ? "secondary" : "destructive"}
                    className="ml-auto shrink-0"
                  >
                    {location}
                  </Badge>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <p className="font-medium">This will allow the gateway to:</p>
                <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-2">
                  <li>Access your device credentials and tokens</li>
                  <li>Send commands to connected agents</li>
                  <li>Monitor your session activity</li>
                </ul>
              </div>

              <div className="flex items-center space-x-2 rounded-md border p-3">
                <Checkbox
                  id="acknowledge"
                  checked={acknowledged}
                  onCheckedChange={(checked) => setAcknowledged(!!checked)}
                />
                <Label
                  htmlFor="acknowledge"
                  className="text-sm font-medium leading-none cursor-pointer"
                >
                  I trust this gateway and want to connect
                </Label>
              </div>

              {acknowledged && (
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="save"
                    checked={saveToStorage}
                    onCheckedChange={(checked) => setSaveToStorage(!!checked)}
                  />
                  <Label
                    htmlFor="save"
                    className="text-sm text-muted-foreground leading-none cursor-pointer"
                  >
                    Remember this gateway for future sessions
                  </Label>
                </div>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => onConfirm(saveToStorage)}
            disabled={!acknowledged}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            <Shield className="h-4 w-4 mr-2" />
            Connect
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
