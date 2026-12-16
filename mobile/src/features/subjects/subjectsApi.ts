import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../core/api/client';

export type SubjectPriority = 'low' | 'medium' | 'high';
export type TopicDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type TopicStatus =
  | 'not_started'
  | 'learning'
  | 'needs_revision'
  | 'mastered';

export interface SubjectDTO {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  category: string;
  targetCompletionDate: string | null;
  priority: SubjectPriority;
  isArchived: boolean;
  totalTopics: number;
  masteredTopics: number;
  progress: number;
  createdAt: string;
  updatedAt: string;
}

export interface TopicDTO {
  id: string;
  subjectId: string;
  name: string;
  description: string;
  difficulty: TopicDifficulty;
  estimatedDurationMinutes: number;
  status: TopicStatus;
  masteryLevel: number;
  notes: string;
  revisionHistory: Array<{ revisedAt: string; summary: string }>;
  createdAt: string;
  updatedAt: string;
}

export const subjectKeys = {
  all: ['subjects'] as const,
  list: (params: Record<string, string | undefined>) =>
    ['subjects', 'list', params] as const,
  detail: (id: string) => ['subjects', 'detail', id] as const,
};

export const topicKeys = {
  all: ['topics'] as const,
  list: (params: Record<string, string | undefined>) =>
    ['topics', 'list', params] as const,
  detail: (id: string) => ['topics', 'detail', id] as const,
};

function buildQueryString(params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter(
    (entry): entry is [string, string] => Boolean(entry[1]),
  );
  if (entries.length === 0) return '';
  return `?${new URLSearchParams(entries).toString()}`;
}

export function useSubjectsQuery(params: {
  search?: string;
  category?: string;
  priority?: SubjectPriority;
  sortBy?: 'name' | 'priority' | 'targetCompletionDate' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}) {
  return useQuery({
    queryKey: subjectKeys.list(params),
    queryFn: () =>
      apiRequest<SubjectDTO[]>(`/subjects${buildQueryString(params)}`),
  });
}

export function useSubjectQuery(id: string) {
  return useQuery({
    queryKey: subjectKeys.detail(id),
    queryFn: () => apiRequest<SubjectDTO>(`/subjects/${id}`),
    enabled: Boolean(id),
  });
}

export function useCreateSubjectMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      name: string;
      description?: string;
      category?: string;
      priority?: SubjectPriority;
      color?: string;
    }) => apiRequest<SubjectDTO>('/subjects', { method: 'POST', body: input }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: subjectKeys.all });
    },
  });
}

export function useDeleteSubjectMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<void>(`/subjects/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: subjectKeys.all });
      void qc.invalidateQueries({ queryKey: topicKeys.all });
    },
  });
}

export function useTopicsQuery(params: {
  subjectId?: string;
  search?: string;
  status?: TopicStatus;
  difficulty?: TopicDifficulty;
  sortBy?: 'name' | 'masteryLevel' | 'estimatedDurationMinutes' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}) {
  return useQuery({
    queryKey: topicKeys.list(params),
    queryFn: () => apiRequest<TopicDTO[]>(`/topics${buildQueryString(params)}`),
  });
}

export function useTopicQuery(id: string) {
  return useQuery({
    queryKey: topicKeys.detail(id),
    queryFn: () => apiRequest<TopicDTO>(`/topics/${id}`),
    enabled: Boolean(id),
  });
}

export function useCreateTopicMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      subjectId: string;
      name: string;
      description?: string;
      difficulty?: TopicDifficulty;
      estimatedDurationMinutes?: number;
    }) => apiRequest<TopicDTO>('/topics', { method: 'POST', body: input }),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: topicKeys.all });
      void qc.invalidateQueries({ queryKey: subjectKeys.all });
      void qc.invalidateQueries({ queryKey: subjectKeys.detail(vars.subjectId) });
    },
  });
}

export function useUpdateTopicMutation(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<Pick<TopicDTO, 'name' | 'description' | 'difficulty' | 'estimatedDurationMinutes' | 'status' | 'masteryLevel' | 'notes'>>) =>
      apiRequest<TopicDTO>(`/topics/${id}`, { method: 'PATCH', body: input }),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: topicKeys.detail(id) });
      void qc.invalidateQueries({ queryKey: topicKeys.all });
      void qc.invalidateQueries({ queryKey: subjectKeys.all });
      void qc.invalidateQueries({ queryKey: subjectKeys.detail(updated.subjectId) });
    },
  });
}

export function useAddTopicRevisionMutation(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (summary: string) =>
      apiRequest<TopicDTO>(`/topics/${id}/revisions`, {
        method: 'POST',
        body: { summary },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: topicKeys.detail(id) });
    },
  });
}
