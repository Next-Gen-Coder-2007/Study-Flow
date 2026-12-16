import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../core/api/client';

export interface NoteDTO {
  id: string;
  subjectId: string | null;
  topicId: string | null;
  title: string;
  sourceType: 'pdf' | 'text';
  fileName: string | null;
  fileSizeBytes: number;
  status: 'processing' | 'indexed' | 'failed';
  pageCount: number;
  chunkCount: number;
  createdAt: string;
  updatedAt: string;
}

export const noteKeys = {
  all: ['notes'] as const,
  list: (subjectId?: string) => ['notes', 'list', subjectId] as const,
};

export function useNotesQuery(subjectId?: string) {
  const qs = subjectId ? `?subjectId=${subjectId}` : '';
  return useQuery({
    queryKey: noteKeys.list(subjectId),
    queryFn: () => apiRequest<NoteDTO[]>(`/notes${qs}`),
  });
}

export function useCreateTextNoteMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      title: string;
      content: string;
      subjectId?: string | null;
      topicId?: string | null;
    }) => apiRequest<NoteDTO>('/notes', { method: 'POST', body: input }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: noteKeys.all });
    },
  });
}

export function useDeleteNoteMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<void>(`/notes/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: noteKeys.all });
    },
  });
}
