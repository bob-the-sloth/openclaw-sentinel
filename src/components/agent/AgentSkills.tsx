import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { SkillDetailDialog } from '@/components/agent/SkillDetailDialog';
import type { Skill } from '@/types/openclaw';
import { cn } from '@/lib/utils';

interface AgentSkillsProps {
  skills: Skill[];
}

const categoryColors: Record<Skill['category'], string> = {
  llm: 'bg-purple-500/10 text-purple-500',
  search: 'bg-blue-500/10 text-blue-500',
  code: 'bg-green-500/10 text-green-500',
  browser: 'bg-orange-500/10 text-orange-500',
  communication: 'bg-pink-500/10 text-pink-500',
  storage: 'bg-cyan-500/10 text-cyan-500',
  utility: 'bg-muted text-muted-foreground',
};

export function AgentSkills({ skills }: AgentSkillsProps) {
  const navigate = useNavigate();
  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);

  const handleSkillClick = (skill: Skill) => {
    setSelectedSkill(skill);
  };

  const handleViewInPanel = (skill: Skill) => {
    setSelectedSkill(null);
    navigate(`/?tab=skills&category=${skill.category}`);
  };

  return (
    <>
      <Card className="h-full">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            Skills
            {skills.length > 0 && (
              <Badge variant="secondary" className="ml-auto">
                {skills.length}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {skills.length === 0 ? (
            <div className="text-center text-muted-foreground text-sm">
              No skills configured
            </div>
          ) : (
            <TooltipProvider>
              <div className="grid grid-cols-1 gap-2">
                {skills.map((skill, index) => (
                  <Tooltip key={skill.id}>
                    <TooltipTrigger asChild>
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        onClick={() => handleSkillClick(skill)}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className={cn(
                          'flex items-center gap-3 p-3 rounded-lg transition-colors cursor-pointer',
                          skill.enabled
                            ? 'bg-muted/50 hover:bg-muted'
                            : 'bg-muted/20 opacity-60 hover:opacity-80'
                        )}
                      >
                        <span className="text-xl">{skill.icon}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{skill.name}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge
                              variant="outline"
                              className={cn('text-xs capitalize', categoryColors[skill.category])}
                            >
                              {skill.category}
                            </Badge>
                            {!skill.enabled && (
                              <span className="text-xs text-muted-foreground">Disabled</span>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="max-w-xs">
                      <p className="font-medium">{skill.name}</p>
                      <p className="text-sm text-muted-foreground mt-1">{skill.description}</p>
                      <p className="text-xs text-muted-foreground mt-2">Click for details</p>
                    </TooltipContent>
                  </Tooltip>
                ))}
              </div>
            </TooltipProvider>
          )}
        </CardContent>
      </Card>

      <SkillDetailDialog
        skill={selectedSkill}
        open={!!selectedSkill}
        onOpenChange={(open) => !open && setSelectedSkill(null)}
        onViewInPanel={handleViewInPanel}
      />
    </>
  );
}
