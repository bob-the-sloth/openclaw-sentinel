import { useState, useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { OverviewPanel } from "@/components/control/OverviewPanel";
import { ChannelsPanel } from "@/components/control/ChannelsPanel";
import { CronPanel } from "@/components/control/CronPanel";
import { ConfigPanel } from "@/components/control/ConfigPanel";
import { DebugPanel } from "@/components/control/DebugPanel";
import { LogsPanel } from "@/components/control/LogsPanel";
import { UpdatePanel } from "@/components/control/UpdatePanel";
import { CommandPalette } from "@/components/CommandPalette";
import type { SkillCategory } from "@/types/openclaw";

type MainTab =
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
    channels,
    cron,
    config,
    debug,
    logs,
    update,
    overview,
    approvalPolicy,
    approvalAllowlist,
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
    channels: state.channels,
    cron: state.cron,
    config: state.config,
    debug: state.debug,
    logs: state.logs,
    update: state.update,
    overview: state.overview,
    approvalPolicy: state.approvalPolicy,
    approvalAllowlist: state.approvalAllowlist,
  }));

  const {
    toggleSkill,
    installSkill,
    updateSkillConfig,
    updateMissionStatus,
    reorderMissions,
    sendMission,
    abortChat,
    injectChat,
    deleteMission,
    restoreMission,
    setSelectedSession,
    patchSession,
    deleteSession,
    resolveApproval,
    refreshAll,
    refreshPresence,
    listCron,
    createCronJob,
    runCronJob,
    toggleCronJob,
    runWebLoginAction,
    fetchConfig,
    setConfig,
    applyConfig,
    callDebugRpc,
    tailLogs,
    runUpdate,
    setApprovalPolicy,
    setApprovalAllowlist,
  } = useOpenClawActions();

  const { toast } = useToast();
  const breakpoint = useBreakpoint();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedAgentId, setSelectedAgentId] = useState<string | undefined>();
  const [activityOpen, setActivityOpen] = useState(false);
  const [logsQuery, setLogsQuery] = useState("");

  const tabParam = searchParams.get("tab");
  const categoryParam = searchParams.get("category");
  const [mainTab, setMainTab] = useState<MainTab>(() => {
    const mapping: Record<string, MainTab> = {
      overview: "overview",
      missions: "missions",
      chat: "chat",
      channels: "channels",
      skills: "skills",
      sessions: "sessions",
      cron: "cron",
      nodes: "nodes",
      approvals: "approvals",
      config: "config",
      debug: "debug",
      logs: "logs",
      update: "update",
    };
    return mapping[tabParam ?? ""] ?? "overview";
  });

  useEffect(() => {
    if (!tabParam) return;
    const mapping: Record<string, MainTab> = {
      overview: "overview",
      missions: "missions",
      chat: "chat",
      channels: "channels",
      skills: "skills",
      sessions: "sessions",
      cron: "cron",
      nodes: "nodes",
      approvals: "approvals",
      config: "config",
      debug: "debug",
      logs: "logs",
      update: "update",
    };
    if (mapping[tabParam]) setMainTab(mapping[tabParam]);
  }, [tabParam]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "/" && mainTab === "chat") {
        const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
        if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
        event.preventDefault();
        const input = document.querySelector("[data-chat-input]") as HTMLTextAreaElement | null;
        input?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mainTab]);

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
            // no-op
          }
        },
      });
    },
    [deleteMission, missions, restoreMission, toast],
  );

  const pendingApprovals = approvals.filter(
    (approval) => !approval.status || approval.status === "pending",
  ).length;
  const activeSessions = sessions.filter(
    (session) => session.status === "active",
  ).length;
  const inboxMissions = missions.filter((mission) => mission.status === "INBOX").length;

  const showSidebar = breakpoint !== "tablet";
  const sidebarCollapsedDefault = breakpoint === "laptop";

  const commandItems = useMemo(
    () => [
      {
        id: "nav-overview",
        label: "Go to Overview",
        group: "Navigate",
        onSelect: () => setMainTab("overview"),
      },
      {
        id: "nav-chat",
        label: "Go to Chat",
        group: "Navigate",
        onSelect: () => setMainTab("chat"),
      },
      {
        id: "nav-approvals",
        label: "Go to Approvals",
        group: "Navigate",
        onSelect: () => setMainTab("approvals"),
      },
      {
        id: "action-refresh",
        label: "Refresh all gateway data",
        group: "Actions",
        onSelect: () => refreshAll(),
      },
      {
        id: "action-tail-logs",
        label: logs.streaming ? "Stop log tail" : "Start log tail",
        group: "Actions",
        onSelect: () => tailLogs(!logs.streaming),
      },
    ],
    [logs.streaming, refreshAll, tailLogs],
  );

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-background">
      <MetricsHeader
        systemStatus={systemStatus}
        connectionInfo={connectionInfo}
        onReconnect={refreshAll}
      />

      <CommandPalette items={commandItems} />

      <div className="flex flex-1 overflow-hidden">
        {showSidebar && (
          <AgentSidebar
            agents={agents}
            selectedAgentId={selectedAgentId}
            onSelectAgent={setSelectedAgentId}
            defaultCollapsed={sidebarCollapsedDefault}
          />
        )}

        <motion.main
          id="main-content"
          className="flex-1 flex flex-col overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <div className="px-4 py-3 border-b border-border bg-background/50">
            <Tabs value={mainTab} onValueChange={(value) => setMainTab(value as MainTab)}>
              <TabsList className="h-auto flex flex-wrap gap-1 p-1">
                <TabsTrigger value="overview" className="gap-2">
                  <House className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Overview"}
                </TabsTrigger>
                <TabsTrigger value="chat" className="gap-2" data-testid="tab-chat">
                  <MessageSquare className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Chat"}
                </TabsTrigger>
                <TabsTrigger value="channels" className="gap-2">
                  <Cable className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Channels"}
                </TabsTrigger>
                <TabsTrigger value="sessions" className="gap-2" data-testid="tab-sessions">
                  <Layers className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Sessions"}
                  {activeSessions > 0 && <Badge variant="secondary">{activeSessions}</Badge>}
                </TabsTrigger>
                <TabsTrigger value="cron" className="gap-2">
                  <Clock3 className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Cron"}
                </TabsTrigger>
                <TabsTrigger value="skills" className="gap-2" data-testid="tab-skills">
                  <Zap className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Skills"}
                </TabsTrigger>
                <TabsTrigger value="approvals" className="gap-2" data-testid="tab-approvals">
                  <ShieldCheck className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Approvals"}
                  {pendingApprovals > 0 && <Badge variant="destructive">{pendingApprovals}</Badge>}
                </TabsTrigger>
                <TabsTrigger value="config" className="gap-2">
                  <SlidersHorizontal className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Config"}
                </TabsTrigger>
                <TabsTrigger value="debug" className="gap-2">
                  <Bug className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Debug"}
                </TabsTrigger>
                <TabsTrigger value="logs" className="gap-2">
                  <Logs className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Logs"}
                </TabsTrigger>
                <TabsTrigger value="update" className="gap-2">
                  <RefreshCw className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Update"}
                </TabsTrigger>
                <TabsTrigger value="missions" className="gap-2" data-testid="tab-missions">
                  <LayoutGrid className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Missions"}
                  {inboxMissions > 0 && <Badge variant="secondary">{inboxMissions}</Badge>}
                </TabsTrigger>
                <TabsTrigger value="nodes" className="gap-2" data-testid="tab-nodes">
                  <Server className="h-4 w-4" />
                  {breakpoint !== "tablet" && "Nodes"}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <div className="flex-1 flex overflow-hidden">
            {mainTab === "overview" && (
              <OverviewPanel
                systemStatus={systemStatus}
                connectionInfo={connectionInfo}
                modelsCount={overview.models.length}
                channelsCount={channels.list.length}
                cronCount={cron.jobs.length}
                onRefresh={refreshAll}
                onRefreshPresence={refreshPresence}
              />
            )}

            {mainTab === "missions" && (
              <MissionQueue
                tasks={missions}
                agents={agents}
                onUpdateTaskStatus={updateMissionStatus}
                onReorderTasks={reorderMissions}
                onAddTask={(title) => sendMission(title, selectedSessionKey)}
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
                  onInstallSkill={installSkill}
                  onUpdateSkillConfig={updateSkillConfig}
                  initialCategory={categoryParam as SkillCategory | null}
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
                  onAbort={abortChat}
                  onInject={injectChat}
                />
              </div>
            )}

            {mainTab === "channels" && (
              <ChannelsPanel
                channels={channels.list}
                loginState={channels.loginState}
                onAction={runWebLoginAction}
              />
            )}

            {mainTab === "sessions" && (
              <div className="flex-1 overflow-hidden">
                <SessionsPanel
                  sessions={sessions}
                  selectedSessionKey={selectedSessionKey}
                  onSelectSession={setSelectedSession}
                  onPatchSession={patchSession}
                  onDeleteSession={deleteSession}
                />
              </div>
            )}

            {mainTab === "cron" && (
              <CronPanel
                jobs={cron.jobs}
                runs={cron.runs}
                onRefresh={listCron}
                onCreate={createCronJob}
                onRun={runCronJob}
                onToggle={toggleCronJob}
              />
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
                  approvalPolicyMode={approvalPolicy.mode}
                  allowlistPatterns={approvalAllowlist.map((entry) => entry.pattern)}
                  approvalsListSupported={connectionInfo?.approvalsListSupported}
                  onResolve={resolveApproval}
                  onSetPolicy={setApprovalPolicy}
                  onSetAllowlist={setApprovalAllowlist}
                />
              </div>
            )}

            {mainTab === "config" && (
              <ConfigPanel
                config={config}
                onFetch={fetchConfig}
                onSet={setConfig}
                onApply={applyConfig}
              />
            )}

            {mainTab === "debug" && (
              <DebugPanel
                eventBuffer={debug.eventBuffer}
                rpcHistory={debug.rpcHistory}
                onCall={callDebugRpc}
              />
            )}

            {mainTab === "logs" && (
              <LogsPanel
                entries={logs.entries}
                streaming={logs.streaming}
                query={logsQuery}
                onQueryChange={setLogsQuery}
                onToggleTail={tailLogs}
              />
            )}

            {mainTab === "update" && (
              <UpdatePanel
                latest={update.latest}
                history={update.history}
                onRun={runUpdate}
              />
            )}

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
