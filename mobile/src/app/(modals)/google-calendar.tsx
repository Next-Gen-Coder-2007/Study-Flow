import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  useCalendarEventsQuery,
  useCalendarStatusQuery,
  useCompleteCalendarCallbackMutation,
  useConnectCalendarMutation,
  useCreateStudyFlowEventMutation,
  useDeleteStudyFlowEventMutation,
  useDisconnectCalendarMutation,
  useSyncCalendarMutation,
} from '../../features/integrations/calendarApi';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { EmptyState } from '../../shared/ui/EmptyState';
import { ErrorState } from '../../shared/ui/ErrorState';
import { Input } from '../../shared/ui/Input';
import { ModalHeader } from '../../shared/ui/ModalHeader';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../shared/ui/Skeleton';

export default function GoogleCalendarScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const statusQuery = useCalendarStatusQuery();
  const isConnected = statusQuery.data?.status === 'connected';
  const eventsQuery = useCalendarEventsQuery(isConnected);

  const connectMutation = useConnectCalendarMutation();
  const completeCallback = useCompleteCalendarCallbackMutation();
  const syncMutation = useSyncCalendarMutation();
  const createEventMutation = useCreateStudyFlowEventMutation();
  const deleteEventMutation = useDeleteStudyFlowEventMutation();
  const disconnectMutation = useDisconnectCalendarMutation();

  const [manualCode, setManualCode] = useState('');
  const [newEventTitle, setNewEventTitle] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleConnect() {
    setActionError(null);
    try {
      const { authorizationUrl } = await connectMutation.mutateAsync();
      await Linking.openURL(authorizationUrl);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to start Google OAuth.',
      );
    }
  }

  async function handleManualComplete() {
    if (!manualCode.trim()) return;
    setActionError(null);
    try {
      await completeCallback.mutateAsync(manualCode.trim());
      setManualCode('');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'OAuth code exchange failed.',
      );
    }
  }

  async function handleCreateStudyFlowEvent() {
    if (!newEventTitle.trim()) return;
    setActionError(null);
    const start = new Date(Date.now() + 60 * 60 * 1000);
    const end = new Date(start.getTime() + 45 * 60 * 1000);
    try {
      await createEventMutation.mutateAsync({
        title: newEventTitle.trim(),
        description: 'Created from StudyFlow',
        startTime: start.toISOString(),
        endTime: end.toISOString(),
      });
      setNewEventTitle('');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to create Google Calendar event.',
      );
    }
  }

  return (
    <ScreenContainer>
      <ModalHeader
        title="Google Calendar"
        subtitle="Sync your study tasks & blocks automatically"
      />

      {statusQuery.isLoading ? (
        <SkeletonCard />
      ) : statusQuery.isError || !statusQuery.data ? (
        <ErrorState
          message={statusQuery.error?.message ?? 'Unable to load calendar status'}
          onRetry={() => void statusQuery.refetch()}
        />
      ) : (
        <Card style={styles.card}>
          <View style={styles.rowBetween}>
            <AppText variant="h3">Connection Status</AppText>
            <Badge
              label={statusQuery.data.status.replace('_', ' ')}
              tone={
                statusQuery.data.status === 'connected'
                  ? 'success'
                  : statusQuery.data.status === 'needs_reauth'
                    ? 'error'
                    : 'neutral'
              }
            />
          </View>

          {statusQuery.data.status === 'needs_reauth' ? (
            <AppText variant="caption" color="error">
              Authorization expired or was revoked. Reconnect Google Calendar to
              resume syncing.
            </AppText>
          ) : null}

          {actionError ? (
            <AppText variant="caption" color="error">
              {actionError}
            </AppText>
          ) : null}

          {statusQuery.data.status === 'connected' ? (
            <>
              {statusQuery.data.externalEmail ? (
                <AppText variant="caption" color="secondary">
                  Account: {statusQuery.data.externalEmail}
                </AppText>
              ) : null}
              <AppText variant="caption" color="secondary">
                Last synced: {statusQuery.data.lastSyncedAt ?? 'Not yet synced'}
              </AppText>
              <View style={styles.actionsRow}>
                <Button
                  label="Sync Now"
                  onPress={() => void syncMutation.mutateAsync()}
                  loading={syncMutation.isPending}
                  style={styles.flexBtn}
                />
                <Button
                  label="Disconnect"
                  variant="destructive"
                  onPress={() => void disconnectMutation.mutateAsync()}
                  loading={disconnectMutation.isPending}
                  style={styles.flexBtn}
                />
              </View>
            </>
          ) : (
            <>
              <Button
                label={
                  statusQuery.data.status === 'needs_reauth'
                    ? 'Reconnect Google Calendar'
                    : 'Connect Google Calendar'
                }
                onPress={handleConnect}
                loading={connectMutation.isPending}
              />
              <Input
                label="Or paste OAuth code"
                value={manualCode}
                onChangeText={setManualCode}
                placeholder="Paste authorization code if redirected in browser"
              />
              {manualCode.trim() ? (
                <Button
                  label="Complete Connection"
                  variant="secondary"
                  onPress={handleManualComplete}
                  loading={completeCallback.isPending}
                />
              ) : null}
            </>
          )}
        </Card>
      )}

      {isConnected ? (
        <Card style={styles.card}>
          <AppText variant="h3">Create StudyFlow Event (45m)</AppText>
          <Input
            label="Event Title"
            value={newEventTitle}
            onChangeText={setNewEventTitle}
            placeholder="e.g., StudyFlow: Calculus Practice"
          />
          <Button
            label="Add to Google Calendar"
            variant="secondary"
            onPress={handleCreateStudyFlowEvent}
            loading={createEventMutation.isPending}
          />
        </Card>
      ) : null}

      {isConnected && eventsQuery.data ? (
        <>
          {eventsQuery.data.conflicts.length > 0 ? (
            <Card
              style={[
                styles.card,
                {
                  borderColor: colors.statusError,
                  backgroundColor: colors.statusErrorBg,
                },
              ]}
            >
              <AppText variant="h3" color="error">
                Calendar Conflicts ({eventsQuery.data.conflicts.length})
              </AppText>
              {eventsQuery.data.conflicts.map((c, idx) => (
                <AppText key={idx} variant="caption" color="error">
                  • {c.blockATitle} ↔ {c.blockBTitle} ({c.overlapMinutes}m)
                </AppText>
              ))}
            </Card>
          ) : null}

          <AppText variant="h2">Synced Events</AppText>
          {eventsQuery.data.events.length === 0 ? (
            <EmptyState
              title="No calendar events cached"
              message="Tap Sync Now to import your Google Calendar events."
            />
          ) : (
            eventsQuery.data.events.map((ev) => (
              <Card key={ev.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <AppText variant="h3">{ev.title}</AppText>
                  <Badge
                    label={
                      ev.origin === 'external_personal'
                        ? 'Personal (Read-Only)'
                        : 'StudyFlow'
                    }
                    tone={
                      ev.origin === 'external_personal' ? 'neutral' : 'accent'
                    }
                  />
                </View>
                <AppText variant="caption" color="secondary">
                  {ev.startTime.slice(0, 16).replace('T', ' ')} –{' '}
                  {ev.endTime.slice(11, 16)}
                </AppText>
                {ev.origin === 'studyflow_created' ? (
                  <Button
                    label="Remove StudyFlow Event"
                    variant="ghost"
                    onPress={() => void deleteEventMutation.mutateAsync(ev.id)}
                  />
                ) : null}
              </Card>
            ))
          )}
        </>
      ) : null}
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
  actionsRow: { flexDirection: 'row', gap: spacing.sm },
  flexBtn: { flex: 1 },
});
