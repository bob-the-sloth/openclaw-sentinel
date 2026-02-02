import { Check, X, ExternalLink } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import type { Skill, SkillCategory } from '@/types/openclaw';
import { cn } from '@/lib/utils';

interface SkillDetailDialogProps {
  skill: Skill | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onViewInPanel?: (skill: Skill) => void;
}

const categoryLabels: Record<SkillCategory, string> = {
  llm: 'Language Models',
  search: 'Search',
  code: 'Code',
  browser: 'Browser',
  communication: 'Communication',
  storage: 'Storage',
  utility: 'Utility',
};

const categoryColors: Record<SkillCategory, string> = {
  llm: 'bg-role-lead/10 text-role-lead',
  search: 'bg-accent/10 text-accent',
  code: 'bg-status-working/10 text-status-working',
  browser: 'bg-role-specialist/10 text-role-specialist',
  communication: 'bg-role-integrator/10 text-role-integrator',
  storage: 'bg-secondary text-secondary-foreground',
  utility: 'bg-muted text-muted-foreground',
};

export function SkillDetailDialog({
  skill,
  open,
  onOpenChange,
  onViewInPanel,
}: SkillDetailDialogProps) {
  if (!skill) return null;

  const allRequirementsMet = skill.requirements.every((r) => r.installed);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <span className="text-4xl">{skill.icon}</span>
            <div>
              <DialogTitle className="text-xl">{skill.name}</DialogTitle>
              <DialogDescription className="sr-only">
                Details for {skill.name} skill
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {/* Description */}
          <p className="text-sm text-muted-foreground">{skill.description}</p>

          <Separator />

          {/* Metadata */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground">Category</span>
              <div className="mt-1">
                <Badge className={cn('capitalize', categoryColors[skill.category])}>
                  {categoryLabels[skill.category]}
                </Badge>
              </div>
            </div>
            <div>
              <span className="text-muted-foreground">Status</span>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={cn(
                    'h-2 w-2 rounded-full',
                    skill.enabled ? 'bg-status-working' : 'bg-muted-foreground'
                  )}
                />
                <span className="font-medium">
                  {skill.enabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
            </div>
            <div>
              <span className="text-muted-foreground">Version</span>
              <p className="mt-1 font-medium">{skill.version}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Author</span>
              <p className="mt-1 font-medium">{skill.author}</p>
            </div>
          </div>

          {/* Requirements */}
          {skill.requirements.length > 0 && (
            <>
              <Separator />
              <div>
                <h4 className="text-sm font-medium mb-2">Requirements</h4>
                <div className="space-y-2">
                  {skill.requirements.map((req, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-2 text-sm"
                    >
                      {req.installed ? (
                        <Check className="h-4 w-4 text-status-working" />
                      ) : (
                        <X className="h-4 w-4 text-destructive" />
                      )}
                      <span
                        className={cn(
                          req.installed ? '' : 'text-destructive'
                        )}
                      >
                        {req.name}
                      </span>
                      <Badge variant="outline" className="text-xs px-1.5">
                        {req.type}
                      </Badge>
                    </div>
                  ))}
                </div>
                {!allRequirementsMet && (
                  <p className="text-xs text-destructive mt-2">
                    Some requirements are not met. This skill cannot be enabled.
                  </p>
                )}
              </div>
            </>
          )}

          {/* Action Button */}
          {onViewInPanel && (
            <>
              <Separator />
              <Button
                onClick={() => onViewInPanel(skill)}
                className="w-full"
                variant="secondary"
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                View in Skills Panel
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
