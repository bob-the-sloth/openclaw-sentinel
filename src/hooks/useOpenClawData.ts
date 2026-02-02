import { useEffect, useState, useCallback } from 'react';
import type { Agent, Task, ActivityEvent, SystemStatus, Skill, ActivityType } from '@/types/openclaw';
import {
  mockAgents,
  mockTasks,
  mockSkills,
  mockActivityEvents,
  mockSystemStatus,
  generateRandomActivity,
} from '@/data/mockData';

interface OpenClawState {
  agents: Agent[];
  tasks: Task[];
  skills: Skill[];
  activities: ActivityEvent[];
  systemStatus: SystemStatus;
  isConnected: boolean;
}

export function useOpenClawData() {
  const [state, setState] = useState<OpenClawState>({
    agents: mockAgents,
    tasks: mockTasks,
    skills: mockSkills,
    activities: mockActivityEvents,
    systemStatus: mockSystemStatus,
    isConnected: true,
  });

  // Simulate real-time updates
  useEffect(() => {
    const activityInterval = setInterval(() => {
      // Add random activity every 8-15 seconds
      if (Math.random() > 0.5) {
        const newActivity = generateRandomActivity();
        setState(prev => ({
          ...prev,
          activities: [newActivity, ...prev.activities].slice(0, 50), // Keep last 50
        }));
      }
    }, 8000);

    const statusInterval = setInterval(() => {
      // Randomly update agent statuses
      setState(prev => {
        const agents = prev.agents.map(agent => {
          if (Math.random() > 0.9) {
            const statuses: Agent['status'][] = ['WORKING', 'IDLE', 'OFFLINE'];
            const currentIndex = statuses.indexOf(agent.status);
            // More likely to stay in current state or move to adjacent
            const newIndex = Math.random() > 0.7 
              ? (currentIndex + 1) % 3 
              : currentIndex;
            return { ...agent, status: statuses[newIndex], lastActive: new Date() };
          }
          return agent;
        });

        const activeAgents = agents.filter(a => a.status !== 'OFFLINE').length;
        
        return {
          ...prev,
          agents,
          systemStatus: {
            ...prev.systemStatus,
            activeAgents,
            lastHealthCheck: new Date(),
          },
        };
      });
    }, 5000);

    return () => {
      clearInterval(activityInterval);
      clearInterval(statusInterval);
    };
  }, []);

  const toggleSkill = useCallback((skillId: string) => {
    setState(prev => {
      const skill = prev.skills.find(s => s.id === skillId);
      const newType: ActivityType = skill?.enabled ? 'skill_disabled' : 'skill_enabled';
      
      return {
        ...prev,
        skills: prev.skills.map(s =>
          s.id === skillId ? { ...s, enabled: !s.enabled } : s
        ),
        activities: [
          {
            id: `activity-${Date.now()}`,
            type: newType,
            title: 'Skill toggled',
            description: `${skill?.name} was ${skill?.enabled ? 'disabled' : 'enabled'}`,
            timestamp: new Date(),
          } as ActivityEvent,
          ...prev.activities,
        ].slice(0, 50),
      };
    });
  }, []);

  const updateTaskStatus = useCallback((taskId: string, newStatus: Task['status']) => {
    setState(prev => {
      const task = prev.tasks.find(t => t.id === taskId);
      if (!task) return prev;

      const newActivity: ActivityEvent = {
        id: `activity-${Date.now()}`,
        type: 'task_updated',
        agentId: task.assignedAgentId,
        title: 'Task status changed',
        description: `"${task.title}" moved to ${newStatus.replace('_', ' ')}`,
        timestamp: new Date(),
      };

      return {
        ...prev,
        tasks: prev.tasks.map(t =>
          t.id === taskId ? { ...t, status: newStatus, updatedAt: new Date() } : t
        ),
        activities: [newActivity, ...prev.activities].slice(0, 50),
        systemStatus: {
          ...prev.systemStatus,
          tasksInQueue: prev.tasks.filter(t => 
            t.id === taskId ? newStatus !== 'DONE' : t.status !== 'DONE'
          ).length,
        },
      };
    });
  }, []);

  return {
    ...state,
    toggleSkill,
    updateTaskStatus,
  };
}
