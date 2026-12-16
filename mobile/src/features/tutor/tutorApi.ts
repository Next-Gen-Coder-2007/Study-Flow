import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../core/api/client';

export type TutorMode =
  | 'beginner'
  | 'intermediate'
  | 'advanced'
  | 'exam_prep'
  | 'interview_prep'
  | 'socratic';

export interface VerifiedCitation {
  noteId: string;
  noteTitle: string;
  pageNumber: number;
  snippet: string;
}

export interface TutorConversationDTO {
  id: string;
  subjectId: string | null;
  topicId: string | null;
  title: string;
  mode: TutorMode;
  lastMessageAt: string;
  createdAt: string;
}

export interface TutorMessageDTO {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  structured: {
    summary: string;
    steps: string[];
    commonMistakes: string[];
    followUpQuestions: string[];
    uncertain: boolean;
  } | null;
  citations: VerifiedCitation[];
  createdAt: string;
}

export const tutorKeys = {
  all: ['tutor'] as const,
  conversations: () => ['tutor', 'conversations'] as const,
  messages: (id: string) => ['tutor', 'messages', id] as const,
};

export function useTutorConversationsQuery() {
  return useQuery({
    queryKey: tutorKeys.conversations(),
    queryFn: () => apiRequest<TutorConversationDTO[]>('/tutor/conversations'),
  });
}

export function useTutorMessagesQuery(conversationId: string) {
  return useQuery({
    queryKey: tutorKeys.messages(conversationId),
    queryFn: () =>
      apiRequest<{
        conversation: TutorConversationDTO;
        messages: TutorMessageDTO[];
      }>(`/tutor/conversations/${conversationId}/messages`),
    enabled: Boolean(conversationId),
  });
}

export function useCreateConversationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      title?: string;
      subjectId?: string | null;
      topicId?: string | null;
      mode?: TutorMode;
    }) =>
      apiRequest<TutorConversationDTO>('/tutor/conversations', {
        method: 'POST',
        body: input,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: tutorKeys.conversations() });
    },
  });
}

export function useSendTutorMessageMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      conversationId: string;
      question: string;
      mode?: TutorMode;
    }) =>
      apiRequest<{
        userMessage: TutorMessageDTO;
        assistantMessage: TutorMessageDTO;
      }>(`/tutor/conversations/${input.conversationId}/messages`, {
        method: 'POST',
        body: { question: input.question, mode: input.mode },
      }),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({
        queryKey: tutorKeys.messages(vars.conversationId),
      });
      void qc.invalidateQueries({ queryKey: tutorKeys.conversations() });
    },
  });
}
