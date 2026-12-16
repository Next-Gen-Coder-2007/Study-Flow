import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../core/api/client';

export type GoalPeriodType = 'daily' | 'weekly';

export interface StudyGoalDTO {
  id: string;
  periodType: GoalPeriodType;
  periodStart: string;
  studyDurationTargetMinutes: number;
  taskCompletionTarget: number;
  selectedTopicIds: string[];
  personalObjectives: string[];
  topicsToCompleteTarget: number;
  problemsToSolveTarget: number;
  subjectObjectives: Array<{
    subjectId: string;
    objective: string;
    targetMinutes: number;
  }>;
  createdAt: string;
  updatedAt: string;
}

export const goalKeys = {
  all: ['goals'] as const,
  list: (periodType?: GoalPeriodType) => ['goals', 'list', periodType] as const,
};

export function useGoalsQuery(periodType?: GoalPeriodType) {
  const qs = periodType ? `?periodType=${periodType}` : '';
  return useQuery({
    queryKey: goalKeys.list(periodType),
    queryFn: () => apiRequest<StudyGoalDTO[]>(`/goals${qs}`),
  });
}

export function useUpsertGoalMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      periodType: GoalPeriodType;
      periodStart: string;
      studyDurationTargetMinutes: number;
      taskCompletionTarget?: number;
      selectedTopicIds?: string[];
      personalObjectives?: string[];
      topicsToCompleteTarget?: number;
      problemsToSolveTarget?: number;
    }) => apiRequest<StudyGoalDTO>('/goals', { method: 'PUT', body: input }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: goalKeys.all });
    },
  });
}
