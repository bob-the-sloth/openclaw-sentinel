import { useEffect, useState, useCallback } from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import type { Agent, Task, ActivityEvent, SystemStatus, Skill, ActivityType, TaskStatus } from '@/types/openclaw';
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

      // Assign order at end of new column
      const tasksInNewColumn = prev.tasks.filter(t => t.status === newStatus && t.id !== taskId);
      const maxOrder = tasksInNewColumn.length > 0 
        ? Math.max(...tasksInNewColumn.map(t => t.order)) + 1 
        : 0;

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
          t.id === taskId ? { ...t, status: newStatus, order: maxOrder, updatedAt: new Date() } : t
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

  const reorderTasks = useCallback((activeId: string, overId: string, status: TaskStatus) => {
    setState(prev => {
      // Get tasks in this column, sorted by order
      const columnTasks = prev.tasks
        .filter(t => t.status === status)
        .sort((a, b) => a.order - b.order);

      const oldIndex = columnTasks.findIndex(t => t.id === activeId);
      const newIndex = columnTasks.findIndex(t => t.id === overId);

      if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) {
        return prev;
      }

      // Reorder the column tasks
      const reorderedColumnTasks = arrayMove(columnTasks, oldIndex, newIndex);

      // Reassign sequential order values
      const updatedIds = new Map<string, number>();
      reorderedColumnTasks.forEach((task, index) => {
        updatedIds.set(task.id, index);
      });

      const activeTask = prev.tasks.find(t => t.id === activeId);

      const newActivity: ActivityEvent = {
        id: `activity-${Date.now()}`,
        type: 'task_updated',
        agentId: activeTask?.assignedAgentId,
        title: 'Task reordered',
        description: `"${activeTask?.title}" moved in ${status.replace('_', ' ')} column`,
        timestamp: new Date(),
      };

      return {
        ...prev,
        tasks: prev.tasks.map(t => {
          if (updatedIds.has(t.id)) {
            return { ...t, order: updatedIds.get(t.id)!, updatedAt: new Date() };
          }
          return t;
        }),
        activities: [newActivity, ...prev.activities].slice(0, 50),
      };
    });
  }, []);

  const addTask = useCallback((title: string, status: TaskStatus) => {
    setState(prev => {
      // Calculate max order in the target column
      const tasksInColumn = prev.tasks.filter(t => t.status === status);
      const maxOrder = tasksInColumn.length > 0
        ? Math.max(...tasksInColumn.map(t => t.order)) + 1
        : 0;

      const newTask = {
        id: `task-${Date.now()}`,
        title: title.trim(),
        description: '',
        status,
        priority: 'medium' as const,
        tags: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        order: maxOrder,
      };

      const newActivity: ActivityEvent = {
        id: `activity-${Date.now()}`,
        type: 'task_created',
        title: 'New task created',
        description: `"${newTask.title}" added to ${status.replace('_', ' ')}`,
        timestamp: new Date(),
      };

      return {
        ...prev,
        tasks: [...prev.tasks, newTask],
        activities: [newActivity, ...prev.activities].slice(0, 50),
        systemStatus: {
          ...prev.systemStatus,
          tasksInQueue: prev.tasks.filter(t => t.status !== 'DONE').length + 1,
        },
      };
    });
  }, []);

  const deleteTask = useCallback((taskId: string): Task | null => {
    let deletedTask: Task | null = null;
    
    setState(prev => {
      const task = prev.tasks.find(t => t.id === taskId);
      if (!task) return prev;
      
      deletedTask = task;
      
      // Remove from tasks but DON'T log activity yet (for undo support)
      return {
        ...prev,
        tasks: prev.tasks.filter(t => t.id !== taskId),
        systemStatus: {
          ...prev.systemStatus,
          tasksInQueue: prev.tasks.filter(t => 
            t.id !== taskId && t.status !== 'DONE'
          ).length,
        },
      };
    });
    
    return deletedTask;
  }, []);

  const restoreTask = useCallback((task: Task) => {
    setState(prev => {
      // Check if task already exists to prevent duplicates
      if (prev.tasks.some(t => t.id === task.id)) return prev;
      
      return {
        ...prev,
        tasks: [...prev.tasks, task],
        systemStatus: {
          ...prev.systemStatus,
          tasksInQueue: prev.tasks.filter(t => t.status !== 'DONE').length + 
            (task.status !== 'DONE' ? 1 : 0),
        },
      };
    });
  }, []);

  const confirmTaskDeletion = useCallback((task: Task) => {
    setState(prev => ({
      ...prev,
      activities: [{
        id: `activity-${Date.now()}`,
        type: 'task_updated' as const,
        title: 'Task deleted',
        description: `"${task.title}" was removed`,
        timestamp: new Date(),
      }, ...prev.activities].slice(0, 50),
    }));
  }, []);

  return {
    ...state,
    toggleSkill,
    updateTaskStatus,
    reorderTasks,
    addTask,
    deleteTask,
    restoreTask,
    confirmTaskDeletion,
  };
}
