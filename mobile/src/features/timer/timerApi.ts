import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../core/api/client';
import { SessionMode, SessionPhase, StudySessionDTO } from './timerMath';

export const timerKeys = {
  all: ['study-sessions'] as const,
  history: () => ['study-sessions', 'history'] as const,
  detail: (id: string) => ['study-sessions', 'detail', id] as const,
};

export function fetchActiveSessionRequest(): Promise<StudySessionDTO | null> {
  return apiRequest<StudySessionDTO | null>('/study-sessions/active');
}

export function startSessionRequest(input: {
  mode: SessionMode;
  subjectId?: string | null;
  topicId?: string | null;
  taskId?: string | null;
  targetFocusMinutes?: number | null;
  targetBreakMinutes?: number | null;
  notes?: string;
  idempotencyKey: string;
}): Promise<StudySessionDTO> {
  return apiRequest<StudySessionDTO>('/study-sessions/start', {
    method: 'POST',
    body: input,
  });
}

export function pauseSessionRequest(id: string): Promise<StudySessionDTO> {
  return apiRequest<StudySessionDTO>(`/study-sessions/${id}/pause`, {
    method: 'POST',
  });
}

export function resumeSessionRequest(id: string): Promise<StudySessionDTO> {
  return apiRequest<StudySessionDTO>(`/study-sessions/${id}/resume`, {
    method: 'POST',
  });
}

export function switchPhaseRequest(
  id: string,
  phase: SessionPhase,
): Promise<StudySessionDTO> {
  return apiRequest<StudySessionDTO>(`/study-sessions/${id}/switch-phase`, {
    method: 'POST',
    body: { phase },
  });
}

export function interruptSessionRequest(
  id: string,
  reason = 'distraction',
): Promise<StudySessionDTO> {
  return apiRequest<StudySessionDTO>(`/study-sessions/${id}/interrupt`, {
    method: 'POST',
    body: { reason },
  });
}

export function finishSessionRequest(
  id: string,
  notes?: string,
): Promise<StudySessionDTO> {
  return apiRequest<StudySessionDTO>(`/study-sessions/${id}/finish`, {
    method: 'POST',
    body: notes !== undefined ? { notes } : {},
  });
}

export function cancelSessionRequest(id: string): Promise<StudySessionDTO> {
  return apiRequest<StudySessionDTO>(`/study-sessions/${id}/cancel`, {
    method: 'POST',
  });
}

export function useSessionHistoryQuery() {
  return useQuery({
    queryKey: timerKeys.history(),
    queryFn: () => apiRequest<StudySessionDTO[]>('/study-sessions?limit=20'),
  });
}

export function useSessionSummaryQuery(id: string) {
  return useQuery({
    queryKey: timerKeys.detail(id),
    queryFn: () => apiRequest<StudySessionDTO>(`/study-sessions/${id}`),
    enabled: Boolean(id),
  });
}
