import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../core/api/client';

export type NotificationType =
  | 'study_reminder'
  | 'deadline_reminder'
  | 'missed_session'
  | 'daily_goal_reminder'
  | 'revision_reminder'
  | 'weekly_review'
  | 'timer_completion'
  | 'calendar_conflict';

export interface NotificationItemDTO {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  dataRoute: string | null;
  status: string;
  scheduledFor: string;
  deliveredAt: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPreferencesDTO {
  pushEnabled: boolean;
  emailEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  enabledTypes: Record<NotificationType, boolean>;
}

export const notificationKeys = {
  all: ['notifications'] as const,
  list: () => ['notifications', 'list'] as const,
  preferences: () => ['notifications', 'preferences'] as const,
};

export function useNotificationsQuery() {
  return useQuery({
    queryKey: notificationKeys.list(),
    queryFn: () =>
      apiRequest<{ items: NotificationItemDTO[]; unreadCount: number }>(
        '/notifications',
      ),
  });
}

export function useNotificationPreferencesQuery() {
  return useQuery({
    queryKey: notificationKeys.preferences(),
    queryFn: () =>
      apiRequest<NotificationPreferencesDTO>('/notifications/preferences'),
  });
}

export function useUpdateNotificationPreferencesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<NotificationPreferencesDTO>) =>
      apiRequest<NotificationPreferencesDTO>('/notifications/preferences', {
        method: 'PATCH',
        body: patch,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: notificationKeys.preferences() });
    },
  });
}

export function useMarkNotificationReadMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<NotificationItemDTO>(`/notifications/${id}/read`, {
        method: 'PATCH',
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: notificationKeys.list() });
    },
  });
}

export function useMarkAllReadMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<{ markedAllRead: boolean }>('/notifications/read-all', {
        method: 'POST',
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: notificationKeys.list() });
    },
  });
}
