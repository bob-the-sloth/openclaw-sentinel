import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Settings, RotateCcw, Loader2, CheckCircle2, XCircle, Wifi } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useGatewaySettings } from '@/contexts/GatewaySettingsContext';
import { GATEWAY_DEFAULTS, VALIDATION_RULES, type GatewaySettings } from '@/config/gateway';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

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

type TestStatus = 'idle' | 'testing' | 'success' | 'error';

export function GatewaySettingsDialog() {
  const { settings, updateSettings, resetToDefaults, isModified } = useGatewaySettings();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState<GatewaySettings>(settings);
  const [errors, setErrors] = useState<FormErrors>({});
  const [testStatus, setTestStatus] = useState<TestStatus>('idle');
  const [testError, setTestError] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setFormData(settings);
      setErrors({});
      setTestStatus('idle');
      setTestError(null);
      setHasChanges(false);
    }
  }, [open, settings]);

  // Track changes
  useEffect(() => {
    const changed = JSON.stringify(formData) !== JSON.stringify(settings);
    setHasChanges(changed);
  }, [formData, settings]);

  const validateField = useCallback((field: string, value: string | number): string | undefined => {
    const numValue = typeof value === 'string' ? parseFloat(value) : value;
    
    switch (field) {
      case 'url':
        if (!VALIDATION_RULES.url.test(value as string)) {
          return 'URL must start with ws:// or wss://';
        }
        break;
      case 'maxAttempts': {
        const { min, max } = VALIDATION_RULES.reconnect.maxAttempts;
        if (numValue < min || numValue > max) return `Must be between ${min} and ${max}`;
        break;
      }
      case 'baseDelay': {
        const { min, max } = VALIDATION_RULES.reconnect.baseDelay;
        if (numValue < min || numValue > max) return `Must be between ${min} and ${max}ms`;
        break;
      }
      case 'maxDelay': {
        const { min, max } = VALIDATION_RULES.reconnect.maxDelay;
        if (numValue < min || numValue > max) return `Must be between ${min} and ${max}ms`;
        break;
      }
      case 'backoffMultiplier': {
        const { min, max } = VALIDATION_RULES.reconnect.backoffMultiplier;
        if (numValue < min || numValue > max) return `Must be between ${min} and ${max}`;
        break;
      }
      case 'heartbeatInterval': {
        const { min, max } = VALIDATION_RULES.heartbeat.interval;
        if (numValue < min || numValue > max) return `Must be between ${min / 1000}s and ${max / 1000}s`;
        break;
      }
      case 'heartbeatTimeout': {
        const { min, max } = VALIDATION_RULES.heartbeat.timeout;
        if (numValue < min || numValue > max) return `Must be between ${min / 1000}s and ${max / 1000}s`;
        break;
      }
    }
    return undefined;
  }, []);

  const handleUrlChange = (value: string) => {
    setFormData(prev => ({ ...prev, url: value }));
    setErrors(prev => ({ ...prev, url: validateField('url', value) }));
    setTestStatus('idle');
  };

  const handleTokenChange = (value: string) => {
    setFormData(prev => ({ ...prev, token: value }));
  };

  const handlePasswordChange = (value: string) => {
    setFormData(prev => ({ ...prev, password: value }));
  };

  const handleDeviceTokenChange = (value: string) => {
    setFormData(prev => ({ ...prev, deviceToken: value }));
  };

  const handleScopesChange = (value: string) => {
    const scopes = value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setFormData(prev => ({ ...prev, scopes }));
  };

  const handleReconnectChange = (field: keyof GatewaySettings['reconnect'], value: string) => {
    const numValue = parseFloat(value) || 0;
    setFormData(prev => ({
      ...prev,
      reconnect: { ...prev.reconnect, [field]: numValue },
    }));
    const errorKey = field === 'maxAttempts' ? 'maxAttempts' :
                     field === 'baseDelay' ? 'baseDelay' :
                     field === 'maxDelay' ? 'maxDelay' : 'backoffMultiplier';
    setErrors(prev => ({ ...prev, [errorKey]: validateField(errorKey, numValue) }));
  };

  const handleHeartbeatChange = (field: keyof GatewaySettings['heartbeat'], value: string) => {
    const numValue = parseInt(value) || 0;
    setFormData(prev => ({
      ...prev,
      heartbeat: { ...prev.heartbeat, [field]: numValue },
    }));
    const errorKey = field === 'interval' ? 'heartbeatInterval' : 'heartbeatTimeout';
    setErrors(prev => ({ ...prev, [errorKey]: validateField(errorKey, numValue) }));
  };

  const testConnection = useCallback(async () => {
    setTestStatus('testing');
    setTestError(null);

    const urlError = validateField('url', formData.url);
    if (urlError) {
      setErrors(prev => ({ ...prev, url: urlError }));
      setTestStatus('error');
      setTestError(urlError);
      return;
    }

    try {
      const socket = new WebSocket(formData.url);
      
      const result = await Promise.race([
        new Promise<'success'>((resolve, reject) => {
          socket.onopen = () => resolve('success');
          socket.onerror = () => reject(new Error('Connection failed'));
        }),
        new Promise<never>((_, reject) => 
          setTimeout(() => reject(new Error('Connection timeout')), 5000)
        ),
      ]);

      socket.close();
      setTestStatus('success');
      toast({
        title: 'Connection successful',
        description: `Connected to ${formData.url}`,
      });
    } catch (error) {
      setTestStatus('error');
      const message = error instanceof Error ? error.message : 'Connection failed';
      setTestError(message);
    }
  }, [formData.url, validateField, toast]);

  const handleSave = useCallback(() => {
    // Validate all fields
    const newErrors: FormErrors = {
      url: validateField('url', formData.url),
      maxAttempts: validateField('maxAttempts', formData.reconnect.maxAttempts),
      baseDelay: validateField('baseDelay', formData.reconnect.baseDelay),
      maxDelay: validateField('maxDelay', formData.reconnect.maxDelay),
      backoffMultiplier: validateField('backoffMultiplier', formData.reconnect.backoffMultiplier),
      heartbeatInterval: validateField('heartbeatInterval', formData.heartbeat.interval),
      heartbeatTimeout: validateField('heartbeatTimeout', formData.heartbeat.timeout),
    };

    // Filter out undefined errors
    const filteredErrors = Object.fromEntries(
      Object.entries(newErrors).filter(([_, v]) => v !== undefined)
    ) as FormErrors;

    setErrors(filteredErrors);

    if (Object.keys(filteredErrors).length > 0) {
      toast({
        title: 'Validation error',
        description: 'Please fix the errors before saving',
        variant: 'destructive',
      });
      return;
    }

    updateSettings(formData);
    setOpen(false);
    toast({
      title: 'Settings saved',
      description: 'Gateway configuration updated. Reconnecting...',
    });
  }, [formData, validateField, updateSettings, toast]);

  const handleReset = useCallback(() => {
    setFormData(GATEWAY_DEFAULTS);
    setErrors({});
    setTestStatus('idle');
  }, []);

  const hasErrors = Object.values(errors).some(Boolean);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <motion.button
          className={cn(
            "flex items-center justify-center h-8 w-8 rounded-md",
            "bg-secondary/50 hover:bg-secondary transition-colors",
            "text-muted-foreground hover:text-foreground"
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
            <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Connection</h4>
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
                  disabled={testStatus === 'testing'}
                  className="shrink-0 gap-2"
                >
                  {testStatus === 'testing' && <Loader2 className="h-4 w-4 animate-spin" />}
                  {testStatus === 'success' && <CheckCircle2 className="h-4 w-4 text-status-working" />}
                  {testStatus === 'error' && <XCircle className="h-4 w-4 text-destructive" />}
                  {testStatus === 'idle' && <Wifi className="h-4 w-4" />}
                  Test
                </Button>
              </div>
              {errors.url && <p className="text-xs text-destructive">{errors.url}</p>}
              {testError && <p className="text-xs text-destructive">{testError}</p>}
              <p className="text-xs text-muted-foreground">
                WebSocket URL for the OpenClaw gateway server
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="token">Auth Token</Label>
                <Input
                  id="token"
                  value={formData.token ?? ''}
                  onChange={(e) => handleTokenChange(e.target.value)}
                  placeholder="Persistent access token"
                />
                <p className="text-xs text-muted-foreground">Stored in localStorage</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={formData.password ?? ''}
                  onChange={(e) => handlePasswordChange(e.target.value)}
                  placeholder="Memory-only password"
                />
                <p className="text-xs text-muted-foreground">Not persisted</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="deviceToken">Device Token</Label>
                <Input
                  id="deviceToken"
                  value={formData.deviceToken ?? ''}
                  onChange={(e) => handleDeviceTokenChange(e.target.value)}
                  placeholder="device token"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="scopes">Scopes</Label>
                <Input
                  id="scopes"
                  value={(formData.scopes ?? []).join(', ')}
                  onChange={(e) => handleScopesChange(e.target.value)}
                  placeholder="operator, chat, exec"
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Reconnection Section */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Reconnection</h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="maxAttempts">Max Attempts</Label>
                <Input
                  id="maxAttempts"
                  type="number"
                  value={formData.reconnect.maxAttempts}
                  onChange={(e) => handleReconnectChange('maxAttempts', e.target.value)}
                  min={1}
                  max={10}
                  className={cn(errors.maxAttempts && "border-destructive")}
                />
                {errors.maxAttempts && <p className="text-xs text-destructive">{errors.maxAttempts}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="backoffMultiplier">Backoff Multiplier</Label>
                <Input
                  id="backoffMultiplier"
                  type="number"
                  step="0.1"
                  value={formData.reconnect.backoffMultiplier}
                  onChange={(e) => handleReconnectChange('backoffMultiplier', e.target.value)}
                  min={1.5}
                  max={3}
                  className={cn(errors.backoffMultiplier && "border-destructive")}
                />
                {errors.backoffMultiplier && <p className="text-xs text-destructive">{errors.backoffMultiplier}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="baseDelay">Base Delay (ms)</Label>
                <Input
                  id="baseDelay"
                  type="number"
                  value={formData.reconnect.baseDelay}
                  onChange={(e) => handleReconnectChange('baseDelay', e.target.value)}
                  min={500}
                  max={5000}
                  className={cn(errors.baseDelay && "border-destructive")}
                />
                {errors.baseDelay && <p className="text-xs text-destructive">{errors.baseDelay}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="maxDelay">Max Delay (ms)</Label>
                <Input
                  id="maxDelay"
                  type="number"
                  value={formData.reconnect.maxDelay}
                  onChange={(e) => handleReconnectChange('maxDelay', e.target.value)}
                  min={5000}
                  max={60000}
                  className={cn(errors.maxDelay && "border-destructive")}
                />
                {errors.maxDelay && <p className="text-xs text-destructive">{errors.maxDelay}</p>}
              </div>
            </div>
          </div>

          <Separator />

          {/* Heartbeat Section */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Heartbeat</h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="heartbeatInterval">Ping Interval (ms)</Label>
                <Input
                  id="heartbeatInterval"
                  type="number"
                  value={formData.heartbeat.interval}
                  onChange={(e) => handleHeartbeatChange('interval', e.target.value)}
                  min={10000}
                  max={120000}
                  step={1000}
                  className={cn(errors.heartbeatInterval && "border-destructive")}
                />
                {errors.heartbeatInterval && <p className="text-xs text-destructive">{errors.heartbeatInterval}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="heartbeatTimeout">Timeout (ms)</Label>
                <Input
                  id="heartbeatTimeout"
                  type="number"
                  value={formData.heartbeat.timeout}
                  onChange={(e) => handleHeartbeatChange('timeout', e.target.value)}
                  min={1000}
                  max={30000}
                  step={1000}
                  className={cn(errors.heartbeatTimeout && "border-destructive")}
                />
                {errors.heartbeatTimeout && <p className="text-xs text-destructive">{errors.heartbeatTimeout}</p>}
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
