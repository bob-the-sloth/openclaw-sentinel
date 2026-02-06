import { useState, useCallback, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  LayoutGrid,
  Zap,
  MessageSquare,
  Layers,
  Server,
  ShieldCheck,
} from "lucide-react";
import { MetricsHeader } from "@/components/dashboard/MetricsHeader";
import { AgentSidebar } from "@/components/dashboard/AgentSidebar";
import { MissionQueue } from "@/components/dashboard/MissionQueue";
import { ActivityFeed } from "@/components/dashboard/ActivityFeed";
import { SkillsPanel } from "@/components/dashboard/SkillsPanel";
import { useOpenClawStore } from "@/openclaw/store";
import { useOpenClawActions } from "@/openclaw/OpenClawProvider";
import { useToast } from "@/hooks/use-toast";
import { useBreakpoint } from "@/hooks/useBreakpoint";
import { ToastAction } from "@/components/ui/toast";
import { ChatPanel } from "@/components/control/ChatPanel";
import { SessionsPanel } from "@/components/control/SessionsPanel";
import { NodesPanel } from "@/components/control/NodesPanel";
import { ApprovalsPanel } from "@/components/control/ApprovalsPanel";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type MainTab =
  | "missions"
  | "chat"
  | "skills"
  | "sessions"
  | "nodes"
  | "approvals";

export function Dashboard() {
  const {
    agents,
    missions,
    skills,
    activities,
    systemStatus,
    connectionInfo,
    sessions,
    nodes,
    approvals,
    chatBySession,
    selectedSessionKey,
  } = useOpenClawStore((state) => ({
    agents: state.agents,
    missions: state.missions,
    skills: state.skills,
    activities: state.activities,
    systemStatus: state.systemStatus,
    connectionInfo: state.connectionInfo,
    sessions: state.sessions,
    nodes: state.nodes,
    approvals: state.approvals,
    chatBySession: state.chatBySession,
    selectedSessionKey: state.selectedSessionKey,
  }));

  const {
    toggleSkill,
    updateMissionStatus,
    reorderMissions,
    sendMission,
    deleteMission,
    restoreMission,
    setSelectedSession,
    resolveApproval,
    refreshAll,
  } = useOpenClawActions();

  const { toast } = useToast();
  const breakpoint = useBreakpoint();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedAgentId, setSelectedAgentId] = useState<string | undefined>();
  const [activityOpen, setActivityOpen] = useState(false);

  // Read tab from URL params (for skill category navigation)
  const tabParam = searchParams.get("tab");
  const categoryParam = searchParams.get("category");
  const [mainTab, setMainTab] = useState<MainTab>(() => {
    const mapping: Record<string, MainTab> = {
      missions: "missions",
      chat: "chat",
      skills: "skills",
      sessions: "sessions",
      nodes: "nodes",
      approvals: "approvals",
    };
    return mapping[tabParam ?? ""] ?? "missions";
  });

  useEffect(() => {
    if (!tabParam) return;
    const mapping: Record<string, MainTab> = {
      missions: "missions",
      chat: "chat",
      skills: "skills",
      sessions: "sessions",
      nodes: "nodes",
      approvals: "approvals",
    };
    if (mapping[tabParam]) {
      setMainTab(mapping[tabParam]);
    }
  }, [tabParam]);

  const highlightTaskId = searchParams.get("highlightTask");

  const clearHighlight = useCallback(() => {
    setSearchParams(
      (prev) => {
        prev.delete("highlightTask");
        return prev;
      },
      { replace: true },
    );
  }, [setSearchParams]);

  const clearCategoryParam = useCallback(() => {
    setSearchParams(
      (prev) => {
        prev.delete("tab");
        prev.delete("category");
        return prev;
      },
      { replace: true },
    );
  }, [setSearchParams]);

  const handleDeleteTask = useCallback(
    (taskId: string) => {
      const deletedTask = missions.find((task) => task.id === taskId);
      if (!deletedTask) return;
      deleteMission(taskId);

      let undoClicked = false;

      toast({
        title: "Task deleted",
        description: `"${deletedTask.title}" was removed`,
        action: (
          <ToastAction
            altText="Undo"
            onClick={() => {
              undoClicked = true;
              restoreMission(deletedTask);
            }}
          >
            Undo
          </ToastAction>
        ),
        onOpenChange: (open) => {
          if (!open && !undoClicked) {
            // no-op for OpenClaw, deletion already applied
          }
        },
      });
    },
    [missions, deleteMission, restoreMission, toast],
  );

  // Badge counts for tabs
  const pendingApprovals = approvals.filter(
    (a) => !a.status || a.status === "pending",
  ).length;
  const activeSessions = sessions.filter((s) => s.status === "active").length;
  const inboxMissions = missions.filter((m) => m.status === "INBOX").length;

  const showSidebar = breakpoint !== "tablet";
  const sidebarCollapsedDefault = breakpoint === "laptop";

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-background">
      {/* Header with Metrics */}
      <MetricsHeader
        systemStatus={systemStatus}
        connectionInfo={connectionInfo}
        onReconnect={refreshAll}
      />

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar - Agents */}
        {showSidebar && (
          <AgentSidebar
            agents={agents}
            selectedAgentId={selectedAgentId}
            onSelectAgent={setSelectedAgentId}
            defaultCollapsed={sidebarCollapsedDefault}
          />
        )}

        {/* Center Content */}
        <motion.main
          className="flex-1 flex flex-col overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          {/* Tab Navigation */}
          <div className="px-6 py-3 border-b border-border bg-background/50">
            <Tabs
              value={mainTab}
              onValueChange={(v) => setMainTab(v as MainTab)}
            >
              <TabsList className="h-9">
                <TabsTrigger
                  value="missions"
                  className="gap-2"
                  data-testid="tab-missions"
                >
                  <LayoutGrid className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Missions"}
                  {inboxMissions > 0 && (
                    <Badge
                      variant="secondary"
                      className="ml-1 h-5 min-w-[20px] px-1.5 text-xs"
                    >
                      {inboxMissions}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value="chat"
                  className="gap-2"
                  data-testid="tab-chat"
                >
                  <MessageSquare className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Chat"}
                </TabsTrigger>
                <TabsTrigger
                  value="skills"
                  className="gap-2"
                  data-testid="tab-skills"
                >
                  <Zap className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Skills"}
                </TabsTrigger>
                <TabsTrigger
                  value="sessions"
                  className="gap-2"
                  data-testid="tab-sessions"
                >
                  <Layers className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Sessions"}
                  {activeSessions > 0 && (
                    <Badge
                      variant="secondary"
                      className="ml-1 h-5 min-w-[20px] px-1.5 text-xs"
                    >
                      {activeSessions}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value="nodes"
                  className="gap-2"
                  data-testid="tab-nodes"
                >
                  <Server className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Nodes"}
                </TabsTrigger>
                <TabsTrigger
                  value="approvals"
                  className="gap-2"
                  data-testid="tab-approvals"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Approvals"}
                  {pendingApprovals > 0 && (
                    <Badge
                      variant="destructive"
                      className="ml-1 h-5 min-w-[20px] px-1.5 text-xs"
                    >
                      {pendingApprovals}
                    </Badge>
                  )}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {/* Content Area */}
          <div className="flex-1 flex overflow-hidden">
            {mainTab === "missions" && (
              <MissionQueue
                tasks={missions}
                agents={agents}
                onUpdateTaskStatus={updateMissionStatus}
                onReorderTasks={reorderMissions}
                onAddTask={(title, status) =>
                  sendMission(title, selectedSessionKey)
                }
                onDeleteTask={handleDeleteTask}
                highlightTaskId={highlightTaskId}
                onHighlightComplete={clearHighlight}
              />
            )}
            {mainTab === "skills" && (
              <div className="flex-1 overflow-y-auto">
                <SkillsPanel
                  skills={skills}
                  onToggleSkill={toggleSkill}
                  initialCategory={categoryParam as any}
                  onCategoryApplied={clearCategoryParam}
                />
              </div>
            )}
            {mainTab === "chat" && (
              <div className="flex-1 overflow-hidden">
                <ChatPanel
                  sessions={sessions}
                  selectedSessionKey={selectedSessionKey}
                  chatBySession={chatBySession}
                  onSelectSession={setSelectedSession}
                  onSend={sendMission}
                />
              </div>
            )}
            {mainTab === "sessions" && (
              <div className="flex-1 overflow-hidden">
                <SessionsPanel
                  sessions={sessions}
                  selectedSessionKey={selectedSessionKey}
                  onSelectSession={setSelectedSession}
                />
              </div>
            )}
            {mainTab === "nodes" && (
              <div className="flex-1 overflow-hidden">
                <NodesPanel nodes={nodes} />
              </div>
            )}
            {mainTab === "approvals" && (
              <div className="flex-1 overflow-hidden">
                  <ApprovalsPanel
                    approvals={approvals}
                    approvalsListSupported={
                      connectionInfo?.approvalsListSupported
                    }
                    onResolve={resolveApproval}
                  />
              </div>
            )}

            {/* Right Panel - Collapsible Activity Feed */}
            {breakpoint === "desktop" && (
              <ActivityFeed
                activities={activities}
                agents={agents}
                isOpen={activityOpen}
                onToggle={() => setActivityOpen(!activityOpen)}
              />
            )}
          </div>
        </motion.main>
      </div>
    </div>
  );
}
