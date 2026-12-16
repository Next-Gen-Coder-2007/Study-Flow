import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../core/api/client';
import { dashboardKeys } from '../dashboard/dashboardApi';

export type StudyBlockStatus = 'scheduled' | 'completed' | 'skipped';

export interface StudyBlockDTO {
  id: string;
  date: string;
  taskId: string | null;
  subjectId: string | null;
  topicId: string | null;
  title: string;
  startTime: string;
  endTime: string;
  estimatedMinutes: number;
  orderIndex: number;
  status: StudyBlockStatus;
  source: 'manual' | 'deterministic_engine' | 'ai_engine';
}

export interface DailyPlannerDTO {
  date: string;
  dailyTargetMinutes: number;
  plannedMinutes: number;
  completedMinutes?: number;
  completionPercent?: number;
  availableMinutes: number;
  blocks: StudyBlockDTO[];
  unfinishedTasks: Array<{
    id: string;
    subjectId: string;
    topicId: string | null;
    title: string;
    estimatedDurationMinutes: number;
    priority: string;
    dueDate: string | null;
    status: string;
  }>;
  googleEvents?: Array<{
    id: string;
    title: string;
    origin: string;
    startTime: string;
    endTime: string;
  }>;
  conflicts: Array<{
    blockAId: string;
    blockATitle: string;
    blockBId: string;
    blockBTitle: string;
    overlapMinutes: number;
  }>;
}

export interface WeeklyPlannerDTO {
  weekStart: string;
  weeklyGoal: {
    studyDurationTargetMinutes: number;
    topicsToCompleteTarget: number;
    problemsToSolveTarget: number;
  } | null;
  plannedSessionsCount: number;
  plannedTotalMinutes: number;
  completedTasksCount: number;
  subjectDistribution: Array<{
    subjectId: string;
    subjectName: string;
    color: string;
    plannedMinutes: number;
  }>;
  workloadDistribution: Array<{
    date: string;
    plannedMinutes: number;
  }>;
  upcomingDeadlines: Array<{
    id: string;
    title: string;
    priority: string;
    dueDate: string | null;
  }>;
}

export const plannerKeys = {
  all: ['planner'] as const,
  daily: (date: string) => ['planner', 'daily', date] as const,
  weekly: (weekStart: string) => ['planner', 'weekly', weekStart] as const,
};

export function useDailyPlannerQuery(date: string) {
  return useQuery({
    queryKey: plannerKeys.daily(date),
    queryFn: () => apiRequest<DailyPlannerDTO>(`/planner/daily?date=${date}`),
  });
}

export function useWeeklyPlannerQuery(weekStart: string) {
  return useQuery({
    queryKey: plannerKeys.weekly(weekStart),
    queryFn: () =>
      apiRequest<WeeklyPlannerDTO>(`/planner/weekly?weekStart=${weekStart}`),
  });
}

export function useGenerateDailyPlanMutation(date: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<DailyPlannerDTO>('/planner/daily/generate', {
        method: 'POST',
        body: { date },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: plannerKeys.all });
      void qc.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}

export function useGenerateAiDailyPlanMutation(date: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<DailyPlannerDTO>('/planner/daily/generate-ai', {
        method: 'POST',
        body: { date },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: plannerKeys.all });
      void qc.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}

export function useGenerateAiWeeklyPlanMutation(weekStart: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<WeeklyPlannerDTO>('/planner/weekly/generate-ai', {
        method: 'POST',
        body: { weekStart },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: plannerKeys.all });
      void qc.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}

export function useCreateBlockMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      date: string;
      taskId?: string | null;
      subjectId?: string | null;
      topicId?: string | null;
      title: string;
      startTime: string;
      endTime: string;
    }) => apiRequest<StudyBlockDTO>('/planner/blocks', { method: 'POST', body: input }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: plannerKeys.all });
      void qc.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}

export function useUpdateBlockMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      id: string;
      patch: Partial<
        Pick<
          StudyBlockDTO,
          'date' | 'title' | 'subjectId' | 'startTime' | 'endTime' | 'orderIndex' | 'status'
        >
      >;
    }) =>
      apiRequest<StudyBlockDTO>(`/planner/blocks/${input.id}`, {
        method: 'PATCH',
        body: input.patch,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: plannerKeys.all });
      void qc.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}

export function useDeleteBlockMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<void>(`/planner/blocks/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: plannerKeys.all });
      void qc.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}
