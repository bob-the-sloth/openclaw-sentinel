import { motion, AnimatePresence } from "framer-motion";
import { Search, Zap, Check, X, ChevronRight, Settings } from "lucide-react";
import { useState, useDeferredValue, useMemo, memo } from "react";
import {
  StaggerContainer,
  StaggerItem,
} from "@/components/motion/AnimatedContainers";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import type { Skill, SkillCategory } from "@/types/openclaw";
import { cn } from "@/lib/utils";
import { useEffect, useRef } from "react";

interface SkillsPanelProps {
  skills: Skill[];
  onToggleSkill: (skillId: string) => void;
  onInstallSkill?: (skillKey: string) => void;
  onUpdateSkillConfig?: (
    skillKey: string,
    config: Record<string, unknown>,
  ) => void;
  initialCategory?: SkillCategory | null;
  onCategoryApplied?: () => void;
}

const categoryLabels: Record<SkillCategory, string> = {
  llm: "Language Models",
  search: "Search",
  code: "Code",
  browser: "Browser",
  communication: "Communication",
  storage: "Storage",
  utility: "Utility",
};

const categoryColors: Record<SkillCategory, string> = {
  llm: "bg-role-lead/10 text-role-lead",
  search: "bg-accent/10 text-accent",
  code: "bg-status-working/10 text-status-working",
  browser: "bg-role-specialist/10 text-role-specialist",
  communication: "bg-role-integrator/10 text-role-integrator",
  storage: "bg-secondary text-secondary-foreground",
  utility: "bg-muted text-muted-foreground",
};

export function SkillsPanel({
  skills,
  onToggleSkill,
  onInstallSkill,
  onUpdateSkillConfig,
  initialCategory,
  onCategoryApplied,
}: SkillsPanelProps) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [selectedCategory, setSelectedCategory] = useState<
    SkillCategory | "all"
  >("all");
  const initialCategoryApplied = useRef(false);

  // Apply initial category from URL param
  useEffect(() => {
    if (initialCategory && !initialCategoryApplied.current) {
      setSelectedCategory(initialCategory);
      initialCategoryApplied.current = true;
      onCategoryApplied?.();
    }
  }, [initialCategory, onCategoryApplied]);

  // Memoized filtered skills using deferred search value
  const filteredSkills = useMemo(() => 
    skills.filter((skill) => {
      const matchesSearch =
        skill.name.toLowerCase().includes(deferredSearch.toLowerCase()) ||
        skill.description.toLowerCase().includes(deferredSearch.toLowerCase());
      const matchesCategory =
        selectedCategory === "all" || skill.category === selectedCategory;
      return matchesSearch && matchesCategory;
    }),
    [skills, deferredSearch, selectedCategory]
  );

  // Dynamic stagger delay based on list size
  const staggerDelay = useMemo(() => 
    Math.max(0.01, 0.05 - (filteredSkills.length * 0.0005)),
    [filteredSkills.length]
  );

  const categories = ["all", ...Object.keys(categoryLabels)] as (
    | SkillCategory
    | "all"
  )[];
  const enabledCount = skills.filter((s) => s.enabled).length;

  return (
    <motion.div
      className="flex flex-col h-full bg-card border-l border-border"
      initial={{ x: 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.4 }}
      role="region"
      aria-label="Skills management"
    >
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 className="font-semibold" id="skills-panel-title">Skills</h2>
          </div>
          <Badge variant="secondary" aria-label={`${enabledCount} of ${skills.length} skills active`}>
            {enabledCount}/{skills.length} active
          </Badge>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input
            placeholder="Search skills..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9"
            aria-label="Search skills"
          />
        </div>
      </div>

      {/* Category Filter */}
      <div 
        className="flex gap-1 p-3 overflow-x-auto scrollbar-hide border-b border-border"
        role="tablist"
        aria-label="Filter skills by category"
      >
        {categories.map((cat) => (
          <motion.button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={cn(
              "shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors min-h-[36px]",
              selectedCategory === cat
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground hover:bg-secondary/80",
            )}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            role="tab"
            aria-selected={selectedCategory === cat}
            aria-controls="skills-list"
          >
            {cat === "all" ? "All" : categoryLabels[cat]}
          </motion.button>
        ))}
      </div>

      {/* Skills Grid */}
      <div 
        className="flex-1 overflow-y-auto p-3"
        id="skills-list"
        role="tabpanel"
        aria-labelledby="skills-panel-title"
      >
        <StaggerContainer
          className="grid grid-cols-1 gap-2"
          staggerDelay={staggerDelay}
        >
          <AnimatePresence
            mode={filteredSkills.length > 60 ? "sync" : "popLayout"}
          >
            {filteredSkills.map((skill) => (
              <StaggerItem key={skill.id}>
                <SkillCard
                  skill={skill}
                  onToggle={() => onToggleSkill(skill.id)}
                  onInstall={onInstallSkill}
                  onUpdateSkillConfig={onUpdateSkillConfig}
                />
              </StaggerItem>
            ))}
          </AnimatePresence>
        </StaggerContainer>

        {filteredSkills.length === 0 && (
          <motion.div
            className="flex flex-col items-center justify-center h-32 text-muted-foreground"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            role="status"
          >
            <Search className="h-8 w-8 mb-2 opacity-50" aria-hidden="true" />
            <span className="text-sm">No skills found</span>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}

interface SkillCardProps {
  skill: Skill;
  onToggle: () => void;
  onInstall?: (skillKey: string) => void;
  onUpdateSkillConfig?: (
    skillKey: string,
    config: Record<string, unknown>,
  ) => void;
}

const SkillCard = memo(function SkillCard({
  skill,
  onToggle,
  onInstall,
  onUpdateSkillConfig,
}: SkillCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [configDraft, setConfigDraft] = useState("{}");
  const allRequirementsMet = skill.requirements.every((r) => r.installed);
  const descriptionId = `skill-desc-${skill.id}`;

  return (
    <motion.article
      className={cn(
        "rounded-lg border border-border/50 overflow-hidden transition-colors",
        skill.enabled ? "bg-card" : "bg-secondary/30",
        !allRequirementsMet && "opacity-75",
      )}
      layout
      aria-labelledby={`skill-name-${skill.id}`}
      aria-describedby={descriptionId}
    >
      {/* Main Row */}
      <div className="flex items-center gap-3 p-3">
        {/* Icon */}
        <motion.span
          className="text-2xl"
          animate={{ scale: skill.enabled ? 1 : 0.9 }}
          transition={{ type: "spring", stiffness: 400 }}
          aria-hidden="true"
        >
          {skill.icon}
        </motion.span>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm" id={`skill-name-${skill.id}`}>
              {skill.name}
            </span>
            <Badge
              className={cn("text-xs px-1.5", categoryColors[skill.category])}
            >
              {categoryLabels[skill.category]}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground truncate" id={descriptionId}>
            {skill.description}
          </p>
        </div>

        {/* Toggle */}
        <div className="flex items-center gap-2">
          <motion.button
            onClick={() => setExpanded(!expanded)}
            className="p-1 hover:bg-secondary rounded min-h-[44px] min-w-[44px] flex items-center justify-center -m-2"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            aria-expanded={expanded}
            aria-label={expanded ? "Collapse skill details" : "Expand skill details"}
          >
            <motion.div animate={{ rotate: expanded ? 90 : 0 }}>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </motion.div>
          </motion.button>
          <Switch
            checked={skill.enabled}
            onCheckedChange={onToggle}
            disabled={!allRequirementsMet}
            aria-label={`${skill.enabled ? 'Disable' : 'Enable'} ${skill.name}`}
            aria-describedby={descriptionId}
          />
        </div>
      </div>

      {/* Expanded Details */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 pt-1 border-t border-border/50">
              <p className="text-xs text-muted-foreground mb-2">
                v{skill.version} • by {skill.author}
              </p>

              {/* Requirements */}
              <div className="space-y-1">
                <span className="text-xs font-medium flex items-center gap-1">
                  <Settings className="h-3 w-3" aria-hidden="true" />
                  Requirements
                </span>
                <ul className="space-y-1" aria-label="Skill requirements">
                  {skill.requirements.map((req, i) => (
                    <li key={i} className="flex items-center gap-2 text-xs">
                      {req.installed ? (
                        <Check className="h-3 w-3 text-status-working" aria-label="Installed" />
                      ) : (
                        <X className="h-3 w-3 text-destructive" aria-label="Not installed" />
                      )}
                      <span className={req.installed ? "" : "text-destructive"}>
                        {req.name}
                      </span>
                      <Badge variant="outline" className="text-xs px-1">
                        {req.type}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center gap-2 mt-3">
                {onInstall && (
                  <button
                    className="text-xs px-2 py-1 rounded bg-secondary hover:bg-secondary/80 min-h-[36px]"
                    onClick={() => onInstall(skill.skillKey ?? skill.id)}
                  >
                    Install/Reinstall
                  </button>
                )}
              </div>

              {onUpdateSkillConfig && (
                <div className="mt-2">
                  <label className="sr-only" htmlFor={`config-${skill.id}`}>
                    Skill configuration JSON
                  </label>
                  <Input
                    id={`config-${skill.id}`}
                    value={configDraft}
                    onChange={(event) => setConfigDraft(event.target.value)}
                    className="h-8 text-xs font-mono"
                    placeholder='{"apiKey":"..."}'
                    aria-label="Skill configuration"
                  />
                  <button
                    className="text-xs mt-2 px-2 py-1 rounded bg-secondary hover:bg-secondary/80 min-h-[36px]"
                    onClick={() => {
                      try {
                        onUpdateSkillConfig(
                          skill.skillKey ?? skill.id,
                          JSON.parse(configDraft),
                        );
                      } catch {
                        // Keep input permissive; backend validates.
                      }
                    }}
                  >
                    Save Config
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
});
