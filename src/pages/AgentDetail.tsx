import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain, Clock, MessageSquare, LayoutDashboard } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { AgentSidebar } from '@/components/dashboard/AgentSidebar';
import { AgentHeader } from '@/components/agent/AgentHeader';
import { AgentOverview } from '@/components/agent/AgentOverview';
import { SoulViewer } from '@/components/agent/SoulViewer';
import { MemoryTimeline } from '@/components/agent/MemoryTimeline';
import { SessionTranscripts } from '@/components/agent/SessionTranscripts';
import { useOpenClawStore } from '@/openclaw/store';

export default function AgentDetail() {
  const { agentId } = useParams<{ agentId: string }>();
  const navigate = useNavigate();
  const { agents, missions, skills, activities, sessions } = useOpenClawStore((state) => ({
    agents: state.agents,
    missions: state.missions,
    skills: state.skills,
    activities: state.activities,
    sessions: state.sessions,
  }));

  const agent = agents.find(a => a.id === agentId);
  const agentSessions = sessions.filter(s => s.agentId === agentId);
  
  // Filter data specific to this agent
  const agentTasks = missions.filter(t => t.assignedAgentId === agentId);
  const agentSkills = skills.filter(s => agent?.skills.includes(s.id));
  const agentActivities = activities.filter(a => a.agentId === agentId);

  if (!agent) {
    return (
      <div className="flex h-screen items-center justify-center">
        <p className="text-muted-foreground">Agent not found</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      <AgentSidebar
        agents={agents}
        selectedAgentId={agentId}
        onSelectAgent={(id) => navigate(`/agent/${id}`)}
      />

      {/* Main Content */}
      <motion.main
        className="flex-1 flex flex-col min-w-0 overflow-hidden"
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
      >
        {/* Agent Header */}
        <AgentHeader agent={agent} />

        {/* Tabbed Content */}
        <div className="flex-1 overflow-hidden">
          <Tabs defaultValue="overview" className="h-full flex flex-col">
            <div className="px-6 border-b border-border">
              <TabsList className="bg-transparent h-12 gap-2 p-0">
                <TabsTrigger 
                  value="overview"
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 gap-2"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Overview
                </TabsTrigger>
                <TabsTrigger 
                  value="soul"
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 gap-2"
                >
                  <Brain className="h-4 w-4" />
                  Soul
                </TabsTrigger>
                <TabsTrigger 
                  value="memory"
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 gap-2"
                >
                  <Clock className="h-4 w-4" />
                  Memory
                </TabsTrigger>
                <TabsTrigger 
                  value="sessions"
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 gap-2"
                >
                  <MessageSquare className="h-4 w-4" />
                  Sessions
                  {agentSessions.length > 0 && (
                    <span className="ml-1 text-xs bg-muted rounded-full px-2 py-0.5">
                      {agentSessions.length}
                    </span>
                  )}
                </TabsTrigger>
              </TabsList>
            </div>

            <div className="flex-1 overflow-hidden">
              <ScrollArea className="h-full">
                <div className="p-6 max-w-4xl">
                  <AnimatePresence mode="wait">
                    <TabsContent value="overview" className="m-0 focus-visible:outline-none">
                      <motion.div
                        key="overview"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                      >
                        <AgentOverview
                          agent={agent}
                          agents={agents}
                          tasks={agentTasks}
                          skills={agentSkills}
                          activities={agentActivities}
                        />
                      </motion.div>
                    </TabsContent>

                    <TabsContent value="soul" className="m-0 focus-visible:outline-none">
                      <motion.div
                        key="soul"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                      >
                        <SoulViewer agent={agent} />
                      </motion.div>
                    </TabsContent>

                    <TabsContent value="memory" className="m-0 focus-visible:outline-none">
                      <motion.div
                        key="memory"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                      >
                        <MemoryTimeline agent={agent} />
                      </motion.div>
                    </TabsContent>

                    <TabsContent value="sessions" className="m-0 focus-visible:outline-none">
                      <motion.div
                        key="sessions"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                      >
                        <SessionTranscripts sessions={agentSessions} />
                      </motion.div>
                    </TabsContent>
                  </AnimatePresence>
                </div>
              </ScrollArea>
            </div>
          </Tabs>
        </div>
      </motion.main>
    </div>
  );
}
