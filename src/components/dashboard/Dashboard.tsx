import { useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { LayoutGrid, Zap, List } from 'lucide-react';
import { MetricsHeader } from '@/components/dashboard/MetricsHeader';
import { AgentSidebar } from '@/components/dashboard/AgentSidebar';
import { MissionQueue } from '@/components/dashboard/MissionQueue';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { SkillsPanel } from '@/components/dashboard/SkillsPanel';
import { useOpenClawData } from '@/hooks/useOpenClawData';
import { useGatewaySettings } from '@/contexts/GatewaySettingsContext';
import { useToast } from '@/hooks/use-toast';
import { ToastAction } from '@/components/ui/toast';

type MainTab = 'missions' | 'skills';

export function Dashboard() {
  const { settings } = useGatewaySettings();
  const {
    agents,
    tasks,
    skills,
    activities,
    systemStatus,
    connectionInfo,
    toggleSkill,
    updateTaskStatus,
    reorderTasks,
    addTask,
    deleteTask,
    restoreTask,
    confirmTaskDeletion,
    reconnect,
  } = useOpenClawData(settings);

  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedAgentId, setSelectedAgentId] = useState<string | undefined>();
  
  // Read tab from URL params (for skill category navigation)
  const tabParam = searchParams.get('tab');
  const categoryParam = searchParams.get('category');
  const [mainTab, setMainTab] = useState<MainTab>(
    tabParam === 'skills' ? 'skills' : 'missions'
  );
  
  const highlightTaskId = searchParams.get('highlightTask');
  
  const clearHighlight = useCallback(() => {
    setSearchParams((prev) => {
      prev.delete('highlightTask');
      return prev;
    }, { replace: true });
  }, [setSearchParams]);

  const clearCategoryParam = useCallback(() => {
    setSearchParams((prev) => {
      prev.delete('tab');
      prev.delete('category');
      return prev;
    }, { replace: true });
  }, [setSearchParams]);

  const handleDeleteTask = useCallback((taskId: string) => {
    const deletedTask = deleteTask(taskId);
    if (!deletedTask) return;
    
    let undoClicked = false;
    
    toast({
      title: "Task deleted",
      description: `"${deletedTask.title}" was removed`,
      action: (
        <ToastAction 
          altText="Undo" 
          onClick={() => {
            undoClicked = true;
            restoreTask(deletedTask);
          }}
        >
          Undo
        </ToastAction>
      ),
      onOpenChange: (open) => {
        // When toast closes without undo, confirm the deletion
        if (!open && !undoClicked) {
          confirmTaskDeletion(deletedTask);
        }
      },
    });
  }, [deleteTask, restoreTask, confirmTaskDeletion, toast]);

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-background">
      {/* Header with Metrics */}
      <MetricsHeader 
        systemStatus={systemStatus}
        connectionInfo={connectionInfo}
        onReconnect={reconnect}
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
            <Tabs value={mainTab} onValueChange={(v) => setMainTab(v as MainTab)}>
              <TabsList className="h-9">
                <TabsTrigger value="missions" className="gap-2">
                  <LayoutGrid className="h-4 w-4" />
                  Mission Queue
                </TabsTrigger>
                <TabsTrigger value="skills" className="gap-2">
                  <Zap className="h-4 w-4" />
                  Skills
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {/* Content Area */}
          <div className="flex-1 flex overflow-hidden">
            {mainTab === 'missions' ? (
              <MissionQueue
                tasks={tasks}
                agents={agents}
                onUpdateTaskStatus={updateTaskStatus}
                onReorderTasks={reorderTasks}
                onAddTask={addTask}
                onDeleteTask={handleDeleteTask}
                highlightTaskId={highlightTaskId}
                onHighlightComplete={clearHighlight}
              />
            ) : (
              <div className="flex-1 overflow-y-auto">
                <SkillsPanel
                  skills={skills}
                  onToggleSkill={toggleSkill}
                  initialCategory={categoryParam as any}
                  onCategoryApplied={clearCategoryParam}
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
