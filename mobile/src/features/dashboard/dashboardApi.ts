import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../core/api/client';

export interface DashboardSummaryDTO {
  date: string;
  userName: string;
  todayStudyDurationMinutes: number;
  todayProgressPercent: number;
  plannedVsCompletedTasks: {
    plannedBlocks: number;
    completedBlocks: number;
    completedTasksToday: number;
    pendingTasksTotal: number;
  };
  activeTimer: {
    id: string;
    mode: 'pomodoro' | 'stopwatch';
    status: string;
    startedAt: string;
    durationMinutes: number;
  } | null;
  dailyGoalProgress: {
    targetMinutes: number;
    completedMinutes: number;
    targetTasks: number;
    completedTasks: number;
  };
  weeklyProgress: {
    weekStart: string;
    targetMinutes: number;
    completedMinutes: number;
    progressPercent: number;
  };
  subjectProgress: Array<{
    id: string;
    name: string;
    color: string;
    totalTopics: number;
    progress: number;
  }>;
  upcomingDeadlines: Array<{
    id: string;
    title: string;
    priority: string;
    dueDate: string | null;
  }>;
  nextRecommendedAction: {
    type: string;
    title: string;
    subtitle: string;
    targetRoute: string;
  };
  weeklyConsistency: Array<{
    date: string;
    minutesStudied: number;
    goalMet: boolean;
  }>;
}

export const dashboardKeys = {
  all: ['dashboard'] as const,
  summary: (date: string) => ['dashboard', 'summary', date] as const,
};

export function useDashboardSummaryQuery(date: string) {
  return useQuery({
    queryKey: dashboardKeys.summary(date),
    queryFn: () =>
      apiRequest<DashboardSummaryDTO>(`/dashboard/summary?date=${date}`),
  });
}
