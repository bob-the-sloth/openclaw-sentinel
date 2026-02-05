import { useState, useCallback, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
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
import { ToastAction } from "@/components/ui/toast";
import { ChatPanel } from "@/components/control/ChatPanel";
import { SessionsPanel } from "@/components/control/SessionsPanel";
import { NodesPanel } from "@/components/control/NodesPanel";
import { ApprovalsPanel } from "@/components/control/ApprovalsPanel";

type MainTab =
  | "missions"
  | "skills"
  | "chat"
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
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedAgentId, setSelectedAgentId] = useState<string | undefined>();

  // Read tab from URL params (for skill category navigation)
  const tabParam = searchParams.get("tab");
  const categoryParam = searchParams.get("category");
  const [mainTab, setMainTab] = useState<MainTab>(() => {
    if (tabParam === "skills") return "skills";
    if (tabParam === "chat") return "chat";
    if (tabParam === "sessions") return "sessions";
    if (tabParam === "nodes") return "nodes";
    if (tabParam === "approvals") return "approvals";
    return "missions";
  });

  useEffect(() => {
    if (!tabParam) return;
    const mapping: Record<string, MainTab> = {
      missions: "missions",
      skills: "skills",
      chat: "chat",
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
          // When toast closes without undo, confirm the deletion
          if (!open && !undoClicked) {
            // no-op for OpenClaw, deletion already applied
          }
        },
      });
    },
    [missions, deleteMission, restoreMission, toast],
  );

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
        <AgentSidebar
          agents={agents}
          selectedAgentId={selectedAgentId}
          onSelectAgent={setSelectedAgentId}
        />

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
                  Mission Queue
                </TabsTrigger>
                <TabsTrigger
                  value="skills"
                  className="gap-2"
                  data-testid="tab-skills"
                >
                  <Zap className="h-4 w-4" />
                  Skills
                </TabsTrigger>
                <TabsTrigger
                  value="chat"
                  className="gap-2"
                  data-testid="tab-chat"
                >
                  <MessageSquare className="h-4 w-4" />
                  Chat
                </TabsTrigger>
                <TabsTrigger
                  value="sessions"
                  className="gap-2"
                  data-testid="tab-sessions"
                >
                  <Layers className="h-4 w-4" />
                  Sessions
                </TabsTrigger>
                <TabsTrigger
                  value="nodes"
                  className="gap-2"
                  data-testid="tab-nodes"
                >
                  <Server className="h-4 w-4" />
                  Nodes
                </TabsTrigger>
                <TabsTrigger
                  value="approvals"
                  className="gap-2"
                  data-testid="tab-approvals"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Approvals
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
                  onResolve={resolveApproval}
                />
              </div>
            )}

            {/* Right Panel - Activity Feed (always visible) */}
            <div className="w-80 shrink-0">
              <ActivityFeed activities={activities} agents={agents} />
            </div>
          </div>
        </motion.main>
      </div>
    </div>
  );
}
