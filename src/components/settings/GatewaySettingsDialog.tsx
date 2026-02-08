import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
  Settings,
  RotateCcw,
  Loader2,
  CheckCircle2,
  XCircle,
  Wifi,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useGatewaySettings } from "@/contexts/GatewaySettingsContext";
import {
  GATEWAY_DEFAULTS,
  VALIDATION_RULES,
  type GatewaySettings,
} from "@/config/gateway";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface FormErrors {
  url?: string;
  token?: string;
  scopes?: string;
  maxAttempts?: string;
  baseDelay?: string;
  maxDelay?: string;
  backoffMultiplier?: string;
  heartbeatInterval?: string;
  heartbeatTimeout?: string;
}

type TestStatus = "idle" | "testing" | "success" | "error";

export function GatewaySettingsDialog() {
  const { settings, updateSettings, resetToDefaults, isModified } =
    useGatewaySettings();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState<GatewaySettings>(settings);
  const [errors, setErrors] = useState<FormErrors>({});
  const [testStatus, setTestStatus] = useState<TestStatus>("idle");
  const [testError, setTestError] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setFormData(settings);
      setErrors({});
      setTestStatus("idle");
      setTestError(null);
      setHasChanges(false);
    }
  }, [open, settings]);

  // Track changes
  useEffect(() => {
    const changed = JSON.stringify(formData) !== JSON.stringify(settings);
    setHasChanges(changed);
  }, [formData, settings]);

  const validateField = useCallback(
    (field: string, value: string | number | string[]): string | undefined => {
      switch (field) {
        case "url":
          if (!VALIDATION_RULES.url.test(value as string)) {
            return "URL must start with ws:// or wss://";
          }
          break;
        case "scopes": {
          const scopes = Array.isArray(value) ? value : [];
          if (scopes.length === 0) {
            return "At least one scope required";
          }
          // Validate operator.* format for operator role
          const invalidScopes = scopes.filter(
            (s) => !s.startsWith("operator.") && s !== "operator",
          );
          if (invalidScopes.length > 0) {
            return `Invalid scope format: ${invalidScopes.join(", ")}. Use operator.* (e.g., operator.read)`;
          }
          break;
        }
        case "maxAttempts": {
          const numValue = typeof value === "number" ? value : parseFloat(String(value));
          const { min, max } = VALIDATION_RULES.reconnect.maxAttempts;
          if (isNaN(numValue) || numValue < min || numValue > max)
            return `Must be between ${min} and ${max}`;
          break;
        }
        case "baseDelay": {
          const numValue = typeof value === "number" ? value : parseFloat(String(value));
          const { min, max } = VALIDATION_RULES.reconnect.baseDelay;
          if (isNaN(numValue) || numValue < min || numValue > max)
            return `Must be between ${min} and ${max}ms`;
          break;
        }
        case "maxDelay": {
          const numValue = typeof value === "number" ? value : parseFloat(String(value));
          const { min, max } = VALIDATION_RULES.reconnect.maxDelay;
          if (isNaN(numValue) || numValue < min || numValue > max)
            return `Must be between ${min} and ${max}ms`;
          break;
        }
        case "backoffMultiplier": {
          const numValue = typeof value === "number" ? value : parseFloat(String(value));
          const { min, max } = VALIDATION_RULES.reconnect.backoffMultiplier;
          if (isNaN(numValue) || numValue < min || numValue > max)
            return `Must be between ${min} and ${max}`;
          break;
        }
        case "heartbeatInterval": {
          const numValue = typeof value === "number" ? value : parseFloat(String(value));
          const { min, max } = VALIDATION_RULES.heartbeat.interval;
          if (isNaN(numValue) || numValue < min || numValue > max)
            return `Must be between ${min / 1000}s and ${max / 1000}s`;
          break;
        }
        case "heartbeatTimeout": {
          const numValue = typeof value === "number" ? value : parseFloat(String(value));
          const { min, max } = VALIDATION_RULES.heartbeat.timeout;
          if (isNaN(numValue) || numValue < min || numValue > max)
            return `Must be between ${min / 1000}s and ${max / 1000}s`;
          break;
        }
      }
      return undefined;
    },
    [],
  );

  const handleUrlChange = (value: string) => {
    setFormData((prev) => ({ ...prev, url: value }));
    setErrors((prev) => ({ ...prev, url: validateField("url", value) }));
    setTestStatus("idle");
  };

  const handleTokenChange = (value: string) => {
    setFormData((prev) => ({ ...prev, token: value }));
  };

  const handlePasswordChange = (value: string) => {
    setFormData((prev) => ({ ...prev, password: value }));
  };

  const handleDeviceTokenChange = (value: string) => {
    setFormData((prev) => ({ ...prev, deviceToken: value }));
  };

  const handleScopesChange = (value: string) => {
    const scopes = value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setFormData((prev) => ({ ...prev, scopes }));
    setErrors((prev) => ({ ...prev, scopes: validateField("scopes", scopes) }));
  };

  const handleReconnectChange = (
    field: keyof GatewaySettings["reconnect"],
    value: string,
  ) => {
    const numValue = parseFloat(value) || 0;
    setFormData((prev) => ({
      ...prev,
      reconnect: { ...prev.reconnect, [field]: numValue },
    }));
    const errorKey =
      field === "maxAttempts"
        ? "maxAttempts"
        : field === "baseDelay"
          ? "baseDelay"
          : field === "maxDelay"
            ? "maxDelay"
            : "backoffMultiplier";
    setErrors((prev) => ({
      ...prev,
      [errorKey]: validateField(errorKey, numValue),
    }));
  };

  const handleHeartbeatChange = (
    field: keyof GatewaySettings["heartbeat"],
    value: string,
  ) => {
    const numValue = parseInt(value) || 0;
    setFormData((prev) => ({
      ...prev,
      heartbeat: { ...prev.heartbeat, [field]: numValue },
    }));
    const errorKey =
      field === "interval" ? "heartbeatInterval" : "heartbeatTimeout";
    setErrors((prev) => ({
      ...prev,
      [errorKey]: validateField(errorKey, numValue),
    }));
  };

  const testConnection = useCallback(async () => {
    setTestStatus("testing");
    setTestError(null);

    const urlError = validateField("url", formData.url);
    if (urlError) {
      setErrors((prev) => ({ ...prev, url: urlError }));
      setTestStatus("error");
      setTestError(urlError);
      return;
    }

    try {
      const socket = new WebSocket(formData.url);
      let connectResolve: (value: unknown) => void;
      let connectReject: (error: Error) => void;
      const connectPromise = new Promise((resolve, reject) => {
        connectResolve = resolve;
        connectReject = reject;
      });

      let handshakeTimeout: number | null = null;
      let fallbackTimer: number | null = null;

      socket.onopen = async () => {
        try {
          // Import device identity functions
          const {
            getOrCreateDeviceIdentity,
            buildDeviceAuthPayload,
            signDevicePayload,
          } = await import("@/openclaw/device");
          const { PROTOCOL_VERSION } = await import("@/openclaw/protocol");
          const identity = await getOrCreateDeviceIdentity();

          const isLocal = (() => {
            try {
              const url = new URL(formData.url);
              return ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
            } catch {
              return formData.url.startsWith("ws://");
            }
          })();

          // Prepare connect params with properly typed device object
          const connectParams: {
            role: string;
            scopes: string[];
            auth: { token?: string; password?: string };
            device: {
              id: string;
              publicKey: string;
              nonce?: string;
              signedAt?: number;
              signature?: string;
            };
            client: typeof GATEWAY_DEFAULTS.client & { instanceId: string; displayName: string };
            minProtocol: number;
            maxProtocol: number;
            locale: string;
            userAgent: string;
          } = {
            role: "operator",
            scopes: formData.scopes || [
              "operator.read",
              "operator.write",
              "operator.approvals",
            ],
            auth: {
              token: formData.token || undefined,
              password: formData.password || undefined,
            },
            device: {
              id: identity.id,
              publicKey: identity.publicKey,
            },
            client: {
              ...GATEWAY_DEFAULTS.client,
              instanceId: crypto.randomUUID(),
              displayName: "Connection Test",
            },
            minProtocol: PROTOCOL_VERSION,
            maxProtocol: PROTOCOL_VERSION,
            locale: navigator.language,
            userAgent: navigator.userAgent,
          };

          // For remote connections, wait for challenge event
          // For local connections, send connect immediately
          let requestId: string | null = null;

          if (isLocal) {
            requestId = crypto.randomUUID();
            socket.send(
              JSON.stringify({
                type: "req",
                id: requestId,
                method: "connect",
                params: connectParams,
              }),
            );
          }

          // Wait for response (or challenge for remote)
          handshakeTimeout = window.setTimeout(() => {
            connectReject(new Error("Handshake timeout"));
          }, 15000);

          fallbackTimer = window.setTimeout(() => {
            if (!requestId && !isLocal) {
              requestId = crypto.randomUUID();
              socket.send(
                JSON.stringify({
                  type: "req",
                  id: requestId,
                  method: "connect",
                  params: connectParams,
                }),
              );
            }
          }, 2000);

          socket.onmessage = (event) => {
            try {
              const message = JSON.parse(event.data);

              // Handle connect.challenge event (for remote connections)
              if (
                message.type === "event" &&
                message.event === "connect.challenge"
              ) {
                const nonce = message.payload?.nonce;
                if (nonce) {
                  clearTimeout(fallbackTimer);
                  // Build the full device auth payload and sign it
                  const signedAt = Date.now();
                  const payload = buildDeviceAuthPayload({
                    deviceId: identity.id,
                    clientId: connectParams.client.id,
                    clientMode: connectParams.client.mode,
                    role: connectParams.role as string,
                    scopes: connectParams.scopes,
                    signedAtMs: signedAt,
                    token: formData.token || null,
                    nonce,
                  });
                  signDevicePayload(payload, identity).then((signature) => {
                    connectParams.device = {
                      ...connectParams.device,
                      nonce,
                      signedAt,
                      signature,
                    };
                    // Send connect with signature
                    requestId = crypto.randomUUID();
                    socket.send(
                      JSON.stringify({
                        type: "req",
                        id: requestId,
                        method: "connect",
                        params: connectParams,
                      }),
                    );
                  });
                }
                return;
              }

              // Handle connect response
              if (
                message.type === "res" &&
                requestId &&
                message.id === requestId
              ) {
                clearTimeout(handshakeTimeout);
                clearTimeout(fallbackTimer);
                if (message.ok) {
                  connectResolve(message.payload);
                } else {
                  const errorMsg =
                    message.error?.message || "Authentication failed";
                  connectReject(new Error(errorMsg));
                }
              }
            } catch (e) {
              connectReject(e as Error);
            }
          };

          socket.onerror = () => {
            clearTimeout(handshakeTimeout);
            clearTimeout(fallbackTimer);
            connectReject(new Error("WebSocket error during handshake"));
          };
        } catch (e) {
          connectReject(e as Error);
        }
      };

      socket.onerror = () => {
        connectReject(new Error("Connection failed"));
      };

      socket.onclose = (event) => {
        clearTimeout(handshakeTimeout);
        clearTimeout(fallbackTimer);
        if (
          event.code === 1008 &&
          event.reason.toLowerCase().includes("pairing")
        ) {
          connectReject(
            new Error(
              "Pairing required. Run: openclaw devices list && openclaw devices approve <requestId>",
            ),
          );
        } else if (event.code !== 1000) {
          connectReject(
            new Error(
              `Connection closed (${event.code}): ${event.reason || "Unknown"}`,
            ),
          );
        }
      };

      await Promise.race([
        connectPromise,
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Connection timeout")), 15000),
        ),
      ]);

      socket.close();
      setTestStatus("success");
      toast({
        title: "Handshake successful",
        description: `Connected and authenticated to ${formData.url}`,
      });
    } catch (error) {
      setTestStatus("error");
      const message =
        error instanceof Error ? error.message : "Connection failed";
      setTestError(message);
      toast({
        title: "Handshake failed",
        description: message,
        variant: "destructive",
      });
    }
  }, [
    formData.url,
    formData.token,
    formData.password,
    formData.scopes,
    validateField,
    toast,
  ]);

  const handleSave = useCallback(() => {
    // Validate all fields
    const newErrors: FormErrors = {
      url: validateField("url", formData.url),
      scopes: validateField("scopes", formData.scopes ?? []),
      maxAttempts: validateField("maxAttempts", formData.reconnect.maxAttempts),
      baseDelay: validateField("baseDelay", formData.reconnect.baseDelay),
      maxDelay: validateField("maxDelay", formData.reconnect.maxDelay),
      backoffMultiplier: validateField(
        "backoffMultiplier",
        formData.reconnect.backoffMultiplier,
      ),
      heartbeatInterval: validateField(
        "heartbeatInterval",
        formData.heartbeat.interval,
      ),
      heartbeatTimeout: validateField(
        "heartbeatTimeout",
        formData.heartbeat.timeout,
      ),
    };

    // Filter out undefined errors
    const filteredErrors = Object.fromEntries(
      Object.entries(newErrors).filter(([_, v]) => v !== undefined),
    ) as FormErrors;

    setErrors(filteredErrors);

    if (Object.keys(filteredErrors).length > 0) {
      toast({
        title: "Validation error",
        description: "Please fix the errors before saving",
        variant: "destructive",
      });
      return;
    }

    updateSettings(formData);
    setOpen(false);
    toast({
      title: "Settings saved",
      description: "Gateway configuration updated. Reconnecting...",
    });
  }, [formData, validateField, updateSettings, toast]);

  const handleReset = useCallback(() => {
    setFormData(GATEWAY_DEFAULTS);
    setErrors({});
    setTestStatus("idle");
  }, []);

  const hasErrors = Object.values(errors).some(Boolean);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <motion.button
          className={cn(
            "flex items-center justify-center h-8 w-8 rounded-md",
            "bg-secondary/50 hover:bg-secondary transition-colors",
            "text-muted-foreground hover:text-foreground",
          )}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <Settings className="h-4 w-4" />
        </motion.button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Gateway Settings
            {hasChanges && (
              <span className="text-xs font-normal text-muted-foreground bg-secondary px-2 py-0.5 rounded">
                unsaved changes
              </span>
            )}
          </DialogTitle>
          <DialogDescription>
            Configure your OpenClaw Gateway connection parameters.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Connection Section */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
              Connection
            </h4>
            <div className="space-y-2">
              <Label htmlFor="url">Gateway URL</Label>
              <div className="flex gap-2">
                <Input
                  id="url"
                  value={formData.url}
                  onChange={(e) => handleUrlChange(e.target.value)}
                  placeholder="ws://127.0.0.1:18789"
                  className={cn(errors.url && "border-destructive")}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={testConnection}
                  disabled={testStatus === "testing"}
                  className="shrink-0 gap-2"
                >
                  {testStatus === "testing" && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {testStatus === "success" && (
                    <CheckCircle2 className="h-4 w-4 text-status-working" />
                  )}
                  {testStatus === "error" && (
                    <XCircle className="h-4 w-4 text-destructive" />
                  )}
                  {testStatus === "idle" && <Wifi className="h-4 w-4" />}
                  Test
                </Button>
              </div>
              {errors.url && (
                <p className="text-xs text-destructive">{errors.url}</p>
              )}
              {testError && (
                <p className="text-xs text-destructive">{testError}</p>
              )}
              <p className="text-xs text-muted-foreground">
                WebSocket URL for the OpenClaw gateway server
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="token">Auth Token</Label>
                <Input
                  id="token"
                  value={formData.token ?? ""}
                  onChange={(e) => handleTokenChange(e.target.value)}
                  placeholder="Persistent access token"
                />
                <p className="text-xs text-muted-foreground">
                  Stored in localStorage
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={formData.password ?? ""}
                  onChange={(e) => handlePasswordChange(e.target.value)}
                  placeholder="Memory-only password"
                />
                <p className="text-xs text-muted-foreground">Not persisted</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="deviceToken">Device Token</Label>
                <Input
                  id="deviceToken"
                  value={formData.deviceToken ?? ""}
                  onChange={(e) => handleDeviceTokenChange(e.target.value)}
                  placeholder="device token"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="scopes">Scopes</Label>
                <Input
                  id="scopes"
                  value={(formData.scopes ?? []).join(", ")}
                  onChange={(e) => handleScopesChange(e.target.value)}
                  placeholder="operator.read, operator.write, operator.approvals"
                  className={cn(errors.scopes && "border-destructive")}
                />
                {errors.scopes && (
                  <p className="text-xs text-destructive">{errors.scopes}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Required operator scopes for this UI
                </p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Reconnection Section */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
              Reconnection
            </h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="maxAttempts">Max Attempts</Label>
                <Input
                  id="maxAttempts"
                  type="number"
                  value={formData.reconnect.maxAttempts}
                  onChange={(e) =>
                    handleReconnectChange("maxAttempts", e.target.value)
                  }
                  min={1}
                  max={10}
                  className={cn(errors.maxAttempts && "border-destructive")}
                />
                {errors.maxAttempts && (
                  <p className="text-xs text-destructive">
                    {errors.maxAttempts}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="backoffMultiplier">Backoff Multiplier</Label>
                <Input
                  id="backoffMultiplier"
                  type="number"
                  step="0.1"
                  value={formData.reconnect.backoffMultiplier}
                  onChange={(e) =>
                    handleReconnectChange("backoffMultiplier", e.target.value)
                  }
                  min={1.5}
                  max={3}
                  className={cn(
                    errors.backoffMultiplier && "border-destructive",
                  )}
                />
                {errors.backoffMultiplier && (
                  <p className="text-xs text-destructive">
                    {errors.backoffMultiplier}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="baseDelay">Base Delay (ms)</Label>
                <Input
                  id="baseDelay"
                  type="number"
                  value={formData.reconnect.baseDelay}
                  onChange={(e) =>
                    handleReconnectChange("baseDelay", e.target.value)
                  }
                  min={500}
                  max={5000}
                  className={cn(errors.baseDelay && "border-destructive")}
                />
                {errors.baseDelay && (
                  <p className="text-xs text-destructive">{errors.baseDelay}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="maxDelay">Max Delay (ms)</Label>
                <Input
                  id="maxDelay"
                  type="number"
                  value={formData.reconnect.maxDelay}
                  onChange={(e) =>
                    handleReconnectChange("maxDelay", e.target.value)
                  }
                  min={5000}
                  max={60000}
                  className={cn(errors.maxDelay && "border-destructive")}
                />
                {errors.maxDelay && (
                  <p className="text-xs text-destructive">{errors.maxDelay}</p>
                )}
              </div>
            </div>
          </div>

          <Separator />

          {/* Heartbeat Section */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
              Heartbeat
            </h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="heartbeatInterval">Ping Interval (ms)</Label>
                <Input
                  id="heartbeatInterval"
                  type="number"
                  value={formData.heartbeat.interval}
                  onChange={(e) =>
                    handleHeartbeatChange("interval", e.target.value)
                  }
                  min={10000}
                  max={120000}
                  step={1000}
                  className={cn(
                    errors.heartbeatInterval && "border-destructive",
                  )}
                />
                {errors.heartbeatInterval && (
                  <p className="text-xs text-destructive">
                    {errors.heartbeatInterval}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="heartbeatTimeout">Timeout (ms)</Label>
                <Input
                  id="heartbeatTimeout"
                  type="number"
                  value={formData.heartbeat.timeout}
                  onChange={(e) =>
                    handleHeartbeatChange("timeout", e.target.value)
                  }
                  min={1000}
                  max={30000}
                  step={1000}
                  className={cn(
                    errors.heartbeatTimeout && "border-destructive",
                  )}
                />
                {errors.heartbeatTimeout && (
                  <p className="text-xs text-destructive">
                    {errors.heartbeatTimeout}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex items-center justify-between sm:justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleReset}
            className="gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            Reset to Defaults
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={hasErrors}>
              Save
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
