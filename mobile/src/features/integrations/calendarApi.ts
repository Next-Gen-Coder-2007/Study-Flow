import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../core/api/client';

export interface CalendarStatusDTO {
  status: 'connected' | 'needs_reauth' | 'disconnected';
  externalEmail: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
}

export interface CalendarEventDTO {
  id: string;
  externalEventId: string;
  origin: 'external_personal' | 'studyflow_created';
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  isAllDay: boolean;
  studyBlockId: string | null;
}

export interface CalendarEventsResponseDTO {
  events: CalendarEventDTO[];
  conflicts: Array<{
    blockAId: string;
    blockATitle: string;
    blockBId: string;
    blockBTitle: string;
    overlapMinutes: number;
  }>;
}

export const calendarKeys = {
  all: ['google-calendar'] as const,
  status: () => ['google-calendar', 'status'] as const,
  events: () => ['google-calendar', 'events'] as const,
};

export function useCalendarStatusQuery() {
  return useQuery({
    queryKey: calendarKeys.status(),
    queryFn: () => apiRequest<CalendarStatusDTO>('/integrations/google-calendar/status'),
  });
}

export function useCalendarEventsQuery(enabled = true) {
  return useQuery({
    queryKey: calendarKeys.events(),
    queryFn: () =>
      apiRequest<CalendarEventsResponseDTO>('/integrations/google-calendar/events'),
    enabled,
  });
}

export function useConnectCalendarMutation() {
  return useMutation({
    mutationFn: () =>
      apiRequest<{ authorizationUrl: string; state: string }>(
        '/integrations/google-calendar/connect',
        { method: 'POST' },
      ),
  });
}

export function useCompleteCalendarCallbackMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      apiRequest<CalendarStatusDTO>('/integrations/google-calendar/callback', {
        method: 'POST',
        body: { code },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: calendarKeys.all });
    },
  });
}

export function useCreateStudyFlowEventMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      title: string;
      description: string;
      startTime: string;
      endTime: string;
    }) =>
      apiRequest<CalendarEventDTO>('/integrations/google-calendar/events', {
        method: 'POST',
        body: input,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: calendarKeys.events() });
    },
  });
}

export function useSyncCalendarMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<{ syncedCount: number; lastSyncedAt: string; conflictsCount: number }>(
        '/integrations/google-calendar/sync',
        { method: 'POST' },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: calendarKeys.all });
    },
  });
}

export function useDeleteStudyFlowEventMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<void>(`/integrations/google-calendar/events/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: calendarKeys.events() });
    },
  });
}

export function useDisconnectCalendarMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<void>('/integrations/google-calendar/disconnect', {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: calendarKeys.all });
    },
  });
}
