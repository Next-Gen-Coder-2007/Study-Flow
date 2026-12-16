import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import {
  useMarkAllReadMutation,
  useMarkNotificationReadMutation,
  useNotificationPreferencesQuery,
  useNotificationsQuery,
  useUpdateNotificationPreferencesMutation,
} from '../../features/notifications/notificationsApi';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { EmptyState } from '../../shared/ui/EmptyState';
import { ErrorState } from '../../shared/ui/ErrorState';
import { ModalHeader } from '../../shared/ui/ModalHeader';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../shared/ui/Skeleton';

export default function NotificationsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const listQuery = useNotificationsQuery();
  const prefsQuery = useNotificationPreferencesQuery();
  const updatePrefs = useUpdateNotificationPreferencesMutation();
  const markRead = useMarkNotificationReadMutation();
  const markAllRead = useMarkAllReadMutation();

  return (
    <ScreenContainer>
      <ModalHeader
        title="Notifications"
        subtitle="Reminders & quiet hours"
        rightElement={
          <Button
            label="Read All"
            variant="ghost"
            onPress={() => void markAllRead.mutateAsync()}
          />
        }
      />

      {prefsQuery.data ? (
        <Card style={styles.card}>
          <AppText variant="h3">Preferences & Quiet Hours</AppText>
          <View style={styles.rowBetween}>
            <AppText variant="body">Push Notifications</AppText>
            <Switch
              value={prefsQuery.data.pushEnabled}
              onValueChange={(v) =>
                void updatePrefs.mutateAsync({ pushEnabled: v })
              }
            />
          </View>
          <View style={styles.rowBetween}>
            <AppText variant="body">
              Quiet Hours ({prefsQuery.data.quietHoursStart}–
              {prefsQuery.data.quietHoursEnd})
            </AppText>
            <Switch
              value={prefsQuery.data.quietHoursEnabled}
              onValueChange={(v) =>
                void updatePrefs.mutateAsync({ quietHoursEnabled: v })
              }
              testID="quiet-hours-switch"
            />
          </View>
        </Card>
      ) : null}

      {listQuery.isLoading ? (
        <SkeletonCard lines={3} />
      ) : listQuery.isError || !listQuery.data ? (
        <ErrorState
          message={listQuery.error?.message ?? 'Unable to load notifications'}
          onRetry={() => void listQuery.refetch()}
        />
      ) : listQuery.data.items.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          message="Study reminders, deadline alerts, and weekly reviews will appear here."
        />
      ) : (
        <>
          <AppText variant="caption" color="secondary">
            Unread: {listQuery.data.unreadCount}
          </AppText>
          {listQuery.data.items.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => {
                if (!item.readAt) void markRead.mutateAsync(item.id);
              }}
            >
              <Card
                style={[
                  styles.card,
                  !item.readAt
                    ? { borderColor: colors.accentPrimary }
                    : undefined,
                ]}
              >
                <View style={styles.rowBetween}>
                  <AppText variant="h3">{item.title}</AppText>
                  <Badge
                    label={item.readAt ? 'Read' : 'Unread'}
                    tone={item.readAt ? 'neutral' : 'accent'}
                  />
                </View>
                <AppText variant="body" color="secondary">
                  {item.body}
                </AppText>
                <AppText variant="caption" color="tertiary">
                  {item.type.replace('_', ' ')} • {item.status}
                </AppText>
              </Card>
            </Pressable>
          ))}
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  card: { gap: spacing.sm },
});
