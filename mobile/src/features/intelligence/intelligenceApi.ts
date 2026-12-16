import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../core/api/client';
import { plannerKeys } from '../planner/plannerApi';
import { taskKeys } from '../tasks/tasksApi';

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

export interface FlashcardDTO {
  id: string;
  subjectId: string | null;
  topicId: string | null;
  front: string;
  back: string;
  srsState: {
    intervalDays: number;
    easeFactor: number;
    repetitions: number;
    lapses: number;
    dueAt: string;
  };
}

export interface FormulaDTO {
  id: string;
  subjectId: string | null;
  topicId: string | null;
  title: string;
  expression: string;
  variables: string;
  notes: string;
}

export interface AnalyticsOverviewDTO {
  streaks: {
    currentStreakDays: number;
    longestStreakDays: number;
    dailyGoalMinutes: number;
  };
  plannedVsActual: {
    plannedMinutesTotal: number;
    actualMinutesTotal: number;
  };
  completedTasksTotal: number;
  flashcardReviewsTotal: number;
  quizTrend: Array<{
    attemptId: string;
    accuracyPercent: number;
    submittedAt: string | null;
  }>;
  quizImprovementDelta: number;
  subjectPerformance: Array<{
    subjectId: string;
    subjectName: string;
    color: string;
    studyMinutes: number;
    averageMastery: number;
    averageQuizAccuracy: number | null;
    topicsCount: number;
  }>;
  weakTopics: Array<{
    topicId: string;
    name: string;
    masteryLevel: number;
    band: string;
    status: string;
  }>;
  recommendations: string[];
}

export interface MissedSessionDTO {
  blockId: string;
  title: string;
  date: string;
  originalMinutes: number;
  comebackSuggestion: {
    title: string;
    suggestedMinutes: number;
    supportiveMessage: string;
  };
}

export interface WeeklyReportDTO {
  id: string;
  weekStartDate: string;
  studyMinutes: number;
  completedTasksCount: number;
  subjectsCovered: string[];
  averageQuizAccuracy: number;
  strongTopics: string[];
  weakTopics: string[];
  improvementTrend: string;
  headline: string;
  insights: string[];
  nextWeekPriorities: string[];
  createdAt: string;
}

export const intelligenceKeys = {
  flashcards: ['flashcards'] as const,
  dueFlashcards: ['flashcards', 'due'] as const,
  formulas: ['formulas'] as const,
  analytics: ['analytics', 'overview'] as const,
  missed: ['intelligence', 'missed'] as const,
  reports: ['reports', 'weekly'] as const,
};

export function useDueFlashcardsQuery() {
  return useQuery({
    queryKey: intelligenceKeys.dueFlashcards,
    queryFn: () => apiRequest<FlashcardDTO[]>('/flashcards/due'),
  });
}

export function useCreateFlashcardMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { front: string; back: string }) =>
      apiRequest<FlashcardDTO>('/flashcards', { method: 'POST', body: input }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: intelligenceKeys.flashcards });
    },
  });
}

export function useReviewFlashcardMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; rating: SrsRating; idempotencyKey: string }) =>
      apiRequest<FlashcardDTO>(`/flashcards/${input.id}/review`, {
        method: 'POST',
        body: { rating: input.rating, idempotencyKey: input.idempotencyKey },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: intelligenceKeys.flashcards });
    },
  });
}

export function useFormulasQuery() {
  return useQuery({
    queryKey: intelligenceKeys.formulas,
    queryFn: () => apiRequest<FormulaDTO[]>('/formulas'),
  });
}

export function useCreateFormulaMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      title: string;
      expression: string;
      variables?: string;
      notes?: string;
    }) => apiRequest<FormulaDTO>('/formulas', { method: 'POST', body: input }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: intelligenceKeys.formulas });
    },
  });
}

export function useDeleteFormulaMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<void>(`/formulas/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: intelligenceKeys.formulas });
    },
  });
}

export function useAnalyticsOverviewQuery() {
  return useQuery({
    queryKey: intelligenceKeys.analytics,
    queryFn: () => apiRequest<AnalyticsOverviewDTO>('/analytics/overview'),
  });
}

export function useMissedSessionsQuery() {
  return useQuery({
    queryKey: intelligenceKeys.missed,
    queryFn: () =>
      apiRequest<MissedSessionDTO[]>('/intelligence/missed-sessions'),
  });
}

export function useScheduleComebackMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (blockId: string) =>
      apiRequest<{ comebackBlockId: string; date: string; estimatedMinutes: number }>(
        `/intelligence/missed-sessions/${blockId}/comeback`,
        { method: 'POST', body: {} },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: intelligenceKeys.missed });
      void qc.invalidateQueries({ queryKey: plannerKeys.all });
    },
  });
}

export function useQuizRecoveryMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (attemptId: string) =>
      apiRequest<{ message: string; weakConcepts: string[] }>(
        `/intelligence/quiz-recovery/${attemptId}`,
        { method: 'POST' },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: taskKeys.all });
      void qc.invalidateQueries({ queryKey: plannerKeys.all });
    },
  });
}

export function useWeeklyReportsQuery() {
  return useQuery({
    queryKey: intelligenceKeys.reports,
    queryFn: () => apiRequest<WeeklyReportDTO[]>('/reports/weekly'),
  });
}

export function useGenerateWeeklyReportMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<WeeklyReportDTO>('/reports/weekly/generate', {
        method: 'POST',
        body: {},
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: intelligenceKeys.reports });
    },
  });
}
