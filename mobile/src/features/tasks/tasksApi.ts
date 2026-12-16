import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../core/api/client';
import { sendImmediateLocalNotification } from '../timer/timerNotifications';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';

export interface TaskDTO {
  id: string;
  subjectId: string;
  topicId: string | null;
  title: string;
  description: string;
  estimatedDurationMinutes: number;
  actualTimeSpentMinutes: number;
  priority: TaskPriority;
  dueDate: string | null;
  scheduledDate: string | null;
  status: TaskStatus;
  completedAt: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export const taskKeys = {
  all: ['tasks'] as const,
  list: (params: Record<string, string | undefined>) =>
    ['tasks', 'list', params] as const,
  detail: (id: string) => ['tasks', 'detail', id] as const,
};

function buildQuery(params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter(
    (entry): entry is [string, string] => Boolean(entry[1]),
  );
  return entries.length > 0 ? `?${new URLSearchParams(entries).toString()}` : '';
}

export function useTasksQuery(params: {
  subjectId?: string;
  topicId?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  search?: string;
  sortBy?: 'dueDate' | 'scheduledDate' | 'priority' | 'createdAt' | 'title';
  sortOrder?: 'asc' | 'desc';
}) {
  return useQuery({
    queryKey: taskKeys.list(params),
    queryFn: () => apiRequest<TaskDTO[]>(`/tasks${buildQuery(params)}`),
  });
}

export function useTaskQuery(id: string) {
  return useQuery({
    queryKey: taskKeys.detail(id),
    queryFn: () => apiRequest<TaskDTO>(`/tasks/${id}`),
    enabled: Boolean(id),
  });
}

export function useCreateTaskMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      subjectId: string;
      topicId?: string | null;
      title: string;
      description?: string;
      estimatedDurationMinutes?: number;
      priority?: TaskPriority;
      dueDate?: string | null;
      notes?: string;
    }) => apiRequest<TaskDTO>('/tasks', { method: 'POST', body: input }),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: taskKeys.all });
      void qc.invalidateQueries({ queryKey: ['notifications'] });
      void qc.invalidateQueries({ queryKey: ['integrations'] });
      void sendImmediateLocalNotification({
        title: `Task Scheduled: ${created.title}`,
        body: created.dueDate
          ? `Due ${created.dueDate.slice(0, 10)} • Synced with StudyFlow`
          : `Estimated ${created.estimatedDurationMinutes}m`,
        route: '/(tabs)/study',
      });
    },
  });
}

export function useUpdateTaskMutation(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<Pick<TaskDTO, 'title' | 'description' | 'estimatedDurationMinutes' | 'actualTimeSpentMinutes' | 'priority' | 'status' | 'notes'>>) =>
      apiRequest<TaskDTO>(`/tasks/${id}`, { method: 'PATCH', body: input }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: taskKeys.detail(id) });
      void qc.invalidateQueries({ queryKey: taskKeys.all });
    },
  });
}

export function useDeleteTaskMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<void>(`/tasks/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: taskKeys.all });
      void qc.invalidateQueries({ queryKey: ['integrations'] });
    },
  });
}
