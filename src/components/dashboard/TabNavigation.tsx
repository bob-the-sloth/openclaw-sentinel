import { memo, Fragment } from "react";
import {
  LayoutGrid,
  Zap,
  MessageSquare,
  Layers,
  Server,
  ShieldCheck,
  House,
  Cable,
  Clock3,
  SlidersHorizontal,
  Bug,
  Logs,
  RefreshCw,
  MoreHorizontal,
  type LucideIcon,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type MainTab =
  | "overview"
  | "missions"
  | "chat"
  | "channels"
  | "skills"
  | "sessions"
  | "cron"
  | "nodes"
  | "approvals"
  | "config"
  | "debug"
  | "logs"
  | "update";

interface TabConfig {
  id: MainTab;
  label: string;
  icon: LucideIcon;
  testId?: string;
}

interface TabGroup {
  id: string;
  label: string;
  tabs: TabConfig[];
}

const tabGroups: TabGroup[] = [
  {
    id: "core",
    label: "Core",
    tabs: [
      { id: "overview", label: "Overview", icon: House },
      { id: "chat", label: "Chat", icon: MessageSquare, testId: "tab-chat" },
      { id: "missions", label: "Missions", icon: LayoutGrid, testId: "tab-missions" },
      { id: "approvals", label: "Approvals", icon: ShieldCheck, testId: "tab-approvals" },
    ],
  },
  {
    id: "monitor",
    label: "Monitor",
    tabs: [
      { id: "sessions", label: "Sessions", icon: Layers, testId: "tab-sessions" },
      { id: "logs", label: "Logs", icon: Logs },
      { id: "nodes", label: "Nodes", icon: Server, testId: "tab-nodes" },
    ],
  },
  {
    id: "configure",
    label: "Configure",
    tabs: [
      { id: "skills", label: "Skills", icon: Zap, testId: "tab-skills" },
      { id: "channels", label: "Channels", icon: Cable },
      { id: "cron", label: "Cron", icon: Clock3 },
      { id: "config", label: "Config", icon: SlidersHorizontal },
    ],
  },
  {
    id: "developer",
    label: "Developer",
    tabs: [
      { id: "debug", label: "Debug", icon: Bug },
      { id: "update", label: "Update", icon: RefreshCw },
    ],
  },
];

// Primary tabs shown on mobile (Core group)
const primaryTabs = tabGroups[0].tabs;

// Overflow groups for mobile dropdown (all except Core)
const overflowGroups = tabGroups.slice(1);

// All tabs flattened for desktop
const allTabs = tabGroups.flatMap((group) => group.tabs);

interface TabNavigationProps {
  currentTab: MainTab;
  onTabChange: (tab: MainTab) => void;
  badges: Partial<Record<MainTab, number>>;
  isMobile: boolean;
}

export const TabNavigation = memo(function TabNavigation({
  currentTab,
  onTabChange,
  badges,
  isMobile,
}: TabNavigationProps) {
  const isOverflowTabActive = overflowGroups.some((group) =>
    group.tabs.some((tab) => tab.id === currentTab)
  );
  const activeOverflowTab = overflowGroups
    .flatMap((g) => g.tabs)
    .find((tab) => tab.id === currentTab);

  if (isMobile) {
    return (
      <div className="flex items-center gap-1 p-1">
        <Tabs value={currentTab} onValueChange={(v) => onTabChange(v as MainTab)}>
          <TabsList className="h-auto gap-1 p-1">
            {primaryTabs.map((tab) => (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="gap-1.5 touch-target px-3"
                data-testid={tab.testId}
                aria-label={tab.label}
              >
                <tab.icon className="h-4 w-4" />
                {badges[tab.id] && badges[tab.id]! > 0 && (
                  <Badge
                    variant={tab.id === "approvals" ? "destructive" : "secondary"}
                    className="h-5 min-w-5 px-1 text-xs"
                  >
                    {badges[tab.id]}
                  </Badge>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant={isOverflowTabActive ? "secondary" : "ghost"}
              size="sm"
              className={cn(
                "gap-1.5 touch-target px-3",
                isOverflowTabActive && "ring-1 ring-accent/50"
              )}
              aria-label="More tabs"
            >
              {isOverflowTabActive && activeOverflowTab ? (
                <activeOverflowTab.icon className="h-4 w-4" />
              ) : (
                <MoreHorizontal className="h-4 w-4" />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {overflowGroups.map((group, groupIndex) => (
              <Fragment key={group.id}>
                {groupIndex > 0 && <DropdownMenuSeparator />}
                <DropdownMenuLabel className="text-xs text-muted-foreground uppercase tracking-wider">
                  {group.label}
                </DropdownMenuLabel>
                {group.tabs.map((tab) => (
                  <DropdownMenuItem
                    key={tab.id}
                    onClick={() => onTabChange(tab.id)}
                    className={cn(
                      "gap-2 touch-target",
                      currentTab === tab.id && "bg-accent"
                    )}
                    data-testid={tab.testId}
                  >
                    <tab.icon className="h-4 w-4" />
                    <span className="flex-1">{tab.label}</span>
                    {badges[tab.id] && badges[tab.id]! > 0 && (
                      <Badge
                        variant={tab.id === "approvals" ? "destructive" : "secondary"}
                        className="h-5 min-w-5 px-1 text-xs"
                      >
                        {badges[tab.id]}
                      </Badge>
                    )}
                  </DropdownMenuItem>
                ))}
              </Fragment>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  }

  // Desktop: show all tabs with group separators
  return (
    <Tabs value={currentTab} onValueChange={(v) => onTabChange(v as MainTab)}>
      <TabsList className="h-auto flex flex-wrap gap-1 p-1">
        {tabGroups.map((group, groupIndex) => (
          <Fragment key={group.id}>
            {groupIndex > 0 && (
              <Separator orientation="vertical" className="mx-1 h-6 self-center" />
            )}
            <div
              role="group"
              aria-label={`${group.label} tabs`}
              className="flex items-center gap-1"
            >
              {group.tabs.map((tab) => (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  className="gap-2"
                  data-testid={tab.testId}
                >
                  <tab.icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  {badges[tab.id] && badges[tab.id]! > 0 && (
                    <Badge
                      variant={tab.id === "approvals" ? "destructive" : "secondary"}
                    >
                      {badges[tab.id]}
                    </Badge>
                  )}
                </TabsTrigger>
              ))}
            </div>
          </Fragment>
        ))}
      </TabsList>
    </Tabs>
  );
});
