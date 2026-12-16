import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../core/api/client';
import { subjectKeys, topicKeys } from '../subjects/subjectsApi';

export type QuestionType =
  | 'single_mcq'
  | 'multi_mcq'
  | 'true_false'
  | 'fill_blank'
  | 'short_theory'
  | 'long_theory'
  | 'numerical'
  | 'equation'
  | 'derivation'
  | 'programming'
  | 'code_output'
  | 'debugging'
  | 'application'
  | 'case_study';

export type QuizMode = 'practice' | 'examination' | 'adaptive' | 'revision';
export type QuizDifficulty = 'easy' | 'medium' | 'hard' | 'mixed' | 'adaptive';

export interface ClientQuizQuestionDTO {
  questionId: string;
  type: QuestionType;
  topicId: string | null;
  topicName: string;
  difficulty: 'easy' | 'medium' | 'hard';
  prompt: string;
  hint: string | null;
  options: string[];
  unit: string;
  starterCode: string;
  language: string;
  publicTestCases: Array<{ input: string; expectedOutput: string }>;
  maxPoints: number;
}

export interface ClientQuizDTO {
  id: string;
  subjectId: string;
  topicIds: string[];
  title: string;
  mode: QuizMode;
  difficulty: QuizDifficulty;
  timed: boolean;
  timeLimitMinutes: number | null;
  questions: ClientQuizQuestionDTO[];
  createdAt: string;
}

export interface EvaluatedAnswerDTO {
  questionId: string;
  type: QuestionType;
  topicId: string | null;
  topicName: string;
  difficulty: 'easy' | 'medium' | 'hard';
  selectedOptionIndices: number[];
  textAnswer: string;
  skipped: boolean;
  isCorrect: boolean;
  pointsEarned: number;
  maxPoints: number;
  feedback: string;
  missingPoints: string[];
  explanation: string;
  aiConfidence: number | null;
}

export interface QuizResultDTO {
  id: string;
  quizId: string;
  subjectId: string;
  status: 'in_progress' | 'submitted';
  submittedAt: string | null;
  timeTakenSeconds: number;
  totalScore: number;
  maxScore: number;
  accuracyPercent: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  topicPerformance: Array<{
    topicId: string | null;
    topicName: string;
    correct: number;
    total: number;
    accuracyPercent: number;
  }>;
  difficultyPerformance: Array<{
    difficulty: string;
    correct: number;
    total: number;
    accuracyPercent: number;
  }>;
  answers: EvaluatedAnswerDTO[];
  recommendedNextSteps: string[];
}

export const quizKeys = {
  all: ['quizzes'] as const,
  detail: (id: string) => ['quizzes', 'detail', id] as const,
  result: (attemptId: string) => ['quizzes', 'result', attemptId] as const,
};

export function useQuizQuery(id: string) {
  return useQuery({
    queryKey: quizKeys.detail(id),
    queryFn: () => apiRequest<ClientQuizDTO>(`/quizzes/${id}`),
    enabled: Boolean(id),
  });
}

export function useQuizResultQuery(attemptId: string) {
  return useQuery({
    queryKey: quizKeys.result(attemptId),
    queryFn: () => apiRequest<QuizResultDTO>(`/quizzes/attempts/${attemptId}`),
    enabled: Boolean(attemptId),
  });
}

export function useGenerateQuizMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      subjectId: string;
      topicIds: string[];
      count: number;
      difficulty: QuizDifficulty;
      questionTypes: QuestionType[];
      timed: boolean;
      timeLimitMinutes?: number | null;
      mode: QuizMode;
      customInstructions?: string;
    }) =>
      apiRequest<ClientQuizDTO>('/quizzes/generate', {
        method: 'POST',
        body: input,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: quizKeys.all });
    },
  });
}

export function useStartQuizAttemptMutation() {
  return useMutation({
    mutationFn: (quizId: string) =>
      apiRequest<{ attemptId: string; quizId: string; startedAt: string }>(
        `/quizzes/${quizId}/attempts`,
        { method: 'POST' },
      ),
  });
}

export function useCheckPracticeQuestionMutation(quizId: string) {
  return useMutation({
    mutationFn: (input: {
      questionId: string;
      selectedOptionIndices?: number[];
      textAnswer?: string;
    }) =>
      apiRequest<EvaluatedAnswerDTO>(`/quizzes/${quizId}/check-question`, {
        method: 'POST',
        body: input,
      }),
  });
}

export function useSubmitAttemptMutation(attemptId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      timeTakenSeconds: number;
      answers: Array<{
        questionId: string;
        selectedOptionIndices?: number[];
        textAnswer?: string;
        skipped?: boolean;
      }>;
    }) =>
      apiRequest<QuizResultDTO>(`/quizzes/attempts/${attemptId}/submit`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: topicKeys.all });
      void qc.invalidateQueries({ queryKey: subjectKeys.all });
    },
  });
}
