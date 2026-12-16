import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  Bell,
  Clock,
  Coffee,
  Flame,
  Pause,
  Play,
  Sliders,
  Square,
  Zap,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '../../core/store';
import { dashboardKeys } from '../../features/dashboard/dashboardApi';
import { useSubjectsQuery, useTopicsQuery } from '../../features/subjects/subjectsApi';
import { useTasksQuery } from '../../features/tasks/tasksApi';
import { TimerRing } from '../../features/timer/components/TimerRing';
import {
  cancelSessionRequest,
  finishSessionRequest,
  interruptSessionRequest,
  pauseSessionRequest,
  resumeSessionRequest,
  startSessionRequest,
  switchPhaseRequest,
  timerKeys,
  useSessionHistoryQuery,
} from '../../features/timer/timerApi';
import {
  computeSessionElapsedMs,
  formatDurationMs,
  SessionMode,
} from '../../features/timer/timerMath';
import {
  cancelTimerNotifications,
  scheduleTimerCompletionNotification,
  showOngoingTimerNotification,
} from '../../features/timer/timerNotifications';
import { setActiveSession } from '../../features/timer/timerSlice';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Input } from '../../shared/ui/Input';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';

const MODES: Array<{
  key: SessionMode;
  label: string;
  subtitle: string;
}> = [
  { key: 'pomodoro', label: 'Pomodoro', subtitle: '25m focus / 5m break' },
  { key: 'custom', label: 'Custom', subtitle: 'Your target duration' },
  { key: 'stopwatch', label: 'Stopwatch', subtitle: 'Count up freely' },
  { key: 'open_focus', label: 'Open Focus', subtitle: 'Deep uninterrupted flow' },
];

const CUSTOM_PRESETS = ['15', '30', '45', '60', '90'];

export default function FocusRoomScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const qc = useQueryClient();
  const { colors } = useTheme();
  const { activeSession, clockOffsetMs } = useAppSelector((s) => s.timer);

  const [mode, setMode] = useState<SessionMode>('pomodoro');
  const [customMinutes, setCustomMinutes] = useState('45');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const subjectsQuery = useSubjectsQuery({});
  const topicsQuery = useTopicsQuery({
    subjectId: selectedSubjectId ?? undefined,
  });
  const tasksQuery = useTasksQuery({
    subjectId: selectedSubjectId ?? undefined,
    status: 'pending',
  });
  const historyQuery = useSessionHistoryQuery();

  useEffect(() => {
    if (!activeSession || activeSession.status !== 'active') return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activeSession]);

  async function syncNotificationsForSession(
    session: NonNullable<typeof activeSession>,
  ) {
    if (session.status !== 'active') {
      await cancelTimerNotifications();
      return;
    }
    const { remainingTargetMs } = computeSessionElapsedMs(
      session,
      Date.now(),
      clockOffsetMs,
    );
    const endsAtMs =
      remainingTargetMs && remainingTargetMs > 0
        ? Date.now() + remainingTargetMs
        : null;

    await showOngoingTimerNotification({
      phase: session.currentPhase,
      mode: session.mode,
      targetMinutes:
        session.currentPhase === 'focus'
          ? session.targetFocusMinutes
          : session.targetBreakMinutes,
      endsAtMs,
    });

    if (remainingTargetMs && remainingTargetMs > 0) {
      await scheduleTimerCompletionNotification({
        phase: session.currentPhase,
        secondsFromNow: remainingTargetMs / 1000,
      });
    }
  }

  async function handleStart() {
    setError(null);
    setBusy(true);
    try {
      const targetFocus =
        mode === 'pomodoro'
          ? 25
          : mode === 'custom'
            ? Math.max(1, Number.parseInt(customMinutes, 10) || 45)
            : null;
      const idempotencyKey = `start-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const session = await startSessionRequest({
        mode,
        subjectId: selectedSubjectId,
        topicId: selectedTopicId,
        taskId: selectedTaskId,
        targetFocusMinutes: targetFocus,
        targetBreakMinutes: mode === 'pomodoro' ? 5 : null,
        notes: notes.trim(),
        idempotencyKey,
      });
      dispatch(setActiveSession(session));
      await syncNotificationsForSession(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start session');
    } finally {
      setBusy(false);
    }
  }

  async function handlePause() {
    if (!activeSession) return;
    setBusy(true);
    try {
      const updated = await pauseSessionRequest(activeSession.id);
      dispatch(setActiveSession(updated));
      await cancelTimerNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to pause session');
    } finally {
      setBusy(false);
    }
  }

  async function handleResume() {
    if (!activeSession) return;
    setBusy(true);
    try {
      const updated = await resumeSessionRequest(activeSession.id);
      dispatch(setActiveSession(updated));
      await syncNotificationsForSession(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resume session');
    } finally {
      setBusy(false);
    }
  }

  async function handleSwitchPhase() {
    if (!activeSession) return;
    setBusy(true);
    try {
      const nextPhase = activeSession.currentPhase === 'focus' ? 'break' : 'focus';
      const updated = await switchPhaseRequest(activeSession.id, nextPhase);
      dispatch(setActiveSession(updated));
      await syncNotificationsForSession(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch phase');
    } finally {
      setBusy(false);
    }
  }

  async function handleInterrupt() {
    if (!activeSession) return;
    setBusy(true);
    try {
      const updated = await interruptSessionRequest(activeSession.id, 'distraction');
      dispatch(setActiveSession(updated));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log interruption');
    } finally {
      setBusy(false);
    }
  }

  async function handleFinish() {
    if (!activeSession) return;
    setBusy(true);
    try {
      const completed = await finishSessionRequest(activeSession.id, notes);
      dispatch(setActiveSession(null));
      await cancelTimerNotifications();
      void qc.invalidateQueries({ queryKey: timerKeys.all });
      void qc.invalidateQueries({ queryKey: dashboardKeys.all });
      router.push(`/sessions/${completed.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to finish session');
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!activeSession) return;
    setBusy(true);
    try {
      await cancelSessionRequest(activeSession.id);
      dispatch(setActiveSession(null));
      await cancelTimerNotifications();
      void qc.invalidateQueries({ queryKey: timerKeys.all });
      void qc.invalidateQueries({ queryKey: dashboardKeys.all });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel session');
    } finally {
      setBusy(false);
    }
  }

  const elapsed = activeSession
    ? computeSessionElapsedMs(activeSession, nowMs, clockOffsetMs)
    : null;

  const targetMinutes =
    activeSession?.currentPhase === 'focus'
      ? activeSession.targetFocusMinutes
      : activeSession?.targetBreakMinutes;
  const targetMs = targetMinutes ? targetMinutes * 60000 : null;
  const ringProgress =
    elapsed && targetMs && targetMs > 0
      ? Math.max(0, Math.min(1, 1 - (elapsed.remainingTargetMs ?? 0) / targetMs))
      : elapsed
        ? ((elapsed.currentPhaseMs % 60000) / 60000)
        : 0;

  return (
    <ScreenContainer>
      <View style={styles.headerRow}>
        <View style={styles.flexOne}>
          <AppText variant="h1">Focus Room</AppText>
          <AppText variant="caption" color="secondary">
            Stays in your notifications even outside the app
          </AppText>
        </View>
        <View
          style={[
            styles.notifBadge,
            { backgroundColor: colors.accentPrimaryMuted },
          ]}
        >
          <Bell size={14} color={colors.accentPrimary} />
          <AppText variant="label" color="accent">
            Auto-Alert
          </AppText>
        </View>
      </View>

      {error ? (
        <Card
          style={[
            styles.card,
            {
              borderColor: colors.statusError,
              backgroundColor: colors.statusErrorBg,
            },
          ]}
        >
          <AppText variant="caption" color="error">
            {error}
          </AppText>
        </Card>
      ) : null}

      {activeSession && elapsed ? (
        <Card style={styles.activeCard}>
          <View style={styles.rowBetween}>
            <Badge
              label={activeSession.mode.replace('_', ' ').toUpperCase()}
              tone="accent"
            />
            <Badge
              label={
                activeSession.status === 'active'
                  ? `${activeSession.currentPhase.toUpperCase()} • LIVE`
                  : 'PAUSED'
              }
              tone={
                activeSession.status === 'paused'
                  ? 'warning'
                  : activeSession.currentPhase === 'focus'
                    ? 'success'
                    : 'warning'
              }
            />
          </View>

          <TimerRing
            progress={ringProgress}
            timeText={
              elapsed.remainingTargetMs !== null
                ? formatDurationMs(elapsed.remainingTargetMs)
                : formatDurationMs(elapsed.currentPhaseMs)
            }
            phaseLabel={
              activeSession.status === 'paused'
                ? 'PAUSED'
                : activeSession.currentPhase === 'focus'
                  ? 'DEEP FOCUS'
                  : 'BREAK TIME'
            }
            subLabel={
              targetMinutes
                ? `Target: ${targetMinutes}m`
                : 'Elapsed time'
            }
            accentColor={
              activeSession.currentPhase === 'focus'
                ? colors.accentPrimary
                : colors.statusWarning
            }
          />

          <View style={styles.statsGrid}>
            <View style={[styles.statBox, { backgroundColor: colors.bgMuted }]}>
              <Flame size={15} color={colors.accentPrimary} />
              <AppText variant="bodyMedium">
                {formatDurationMs(elapsed.focusMs)}
              </AppText>
              <AppText variant="caption" color="secondary">
                Focus
              </AppText>
            </View>
            <View style={[styles.statBox, { backgroundColor: colors.bgMuted }]}>
              <Coffee size={15} color={colors.statusWarning} />
              <AppText variant="bodyMedium">
                {formatDurationMs(elapsed.breakMs)}
              </AppText>
              <AppText variant="caption" color="secondary">
                Break
              </AppText>
            </View>
            <View style={[styles.statBox, { backgroundColor: colors.bgMuted }]}>
              <Zap size={15} color={colors.statusError} />
              <AppText variant="bodyMedium">
                {activeSession.interruptionsCount}
              </AppText>
              <AppText variant="caption" color="secondary">
                Distractions
              </AppText>
            </View>
          </View>

          <Input
            label="Session Notes"
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder="Capture quick takeaways during your session..."
          />

          <View style={styles.actionsRow}>
            {activeSession.status === 'active' ? (
              <Pressable
                onPress={() => void handlePause()}
                disabled={busy}
                testID="timer-pause-button"
                style={[
                  styles.primaryActionBtn,
                  { backgroundColor: colors.accentPrimaryMuted },
                ]}
              >
                <Pause size={18} color={colors.accentPrimary} />
                <AppText variant="bodyMedium" color="accent">
                  Pause
                </AppText>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => void handleResume()}
                disabled={busy}
                testID="timer-resume-button"
                style={[
                  styles.primaryActionBtn,
                  { backgroundColor: colors.accentPrimary },
                ]}
              >
                <Play size={18} color={colors.textInverse} />
                <AppText variant="bodyMedium" color="inverse">
                  Resume
                </AppText>
              </Pressable>
            )}

            <Pressable
              onPress={() => void handleSwitchPhase()}
              disabled={busy}
              style={[
                styles.primaryActionBtn,
                { backgroundColor: colors.bgMuted },
              ]}
            >
              <Coffee size={18} color={colors.textPrimary} />
              <AppText variant="bodyMedium" color="primary">
                {activeSession.currentPhase === 'focus'
                  ? 'Take Break'
                  : 'Back to Focus'}
              </AppText>
            </Pressable>
          </View>

          <View style={styles.actionsRow}>
            <Button
              label="Log Distraction"
              variant="ghost"
              onPress={() => void handleInterrupt()}
              disabled={busy}
              style={styles.flexBtn}
            />
            <Button
              label="Discard"
              variant="ghost"
              onPress={() => void handleCancel()}
              disabled={busy}
              style={styles.flexBtn}
            />
          </View>

          <Button
            label="Finish & Save Session"
            onPress={() => void handleFinish()}
            loading={busy}
            testID="timer-finish-button"
          />
        </Card>
      ) : (
        <Card style={styles.card}>
          <View style={styles.rowStart}>
            <Sliders size={16} color={colors.accentPrimary} />
            <AppText variant="h3">Configure Focus Session</AppText>
          </View>

          <View style={styles.modeGrid}>
            {MODES.map((m) => {
              const active = mode === m.key;
              return (
                <Pressable
                  key={m.key}
                  onPress={() => setMode(m.key)}
                  style={[
                    styles.modeTile,
                    {
                      backgroundColor: active
                        ? colors.accentPrimaryMuted
                        : colors.bgMuted,
                      borderColor: active
                        ? colors.accentPrimary
                        : colors.borderSubtle,
                    },
                  ]}
                >
                  <AppText
                    variant="bodyMedium"
                    color={active ? 'accent' : 'primary'}
                  >
                    {m.label}
                  </AppText>
                  <AppText variant="caption" color="secondary" numberOfLines={1}>
                    {m.subtitle}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          {mode === 'custom' ? (
            <View style={styles.customWrap}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hChips}
              >
                {CUSTOM_PRESETS.map((mins) => {
                  const active = customMinutes === mins;
                  return (
                    <Pressable
                      key={mins}
                      onPress={() => setCustomMinutes(mins)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? colors.accentPrimary
                            : colors.bgMuted,
                          borderColor: active
                            ? colors.accentPrimary
                            : colors.borderSubtle,
                        },
                      ]}
                    >
                      <AppText
                        variant="caption"
                        color={active ? 'inverse' : 'secondary'}
                      >
                        {mins}m
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <Input
                label="Custom Duration (minutes)"
                value={customMinutes}
                onChangeText={setCustomMinutes}
                keyboardType="number-pad"
              />
            </View>
          ) : null}

          {subjectsQuery.data && subjectsQuery.data.length > 0 ? (
            <View style={styles.contextSection}>
              <AppText variant="label" color="secondary">
                Subject (optional)
              </AppText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hChips}
              >
                {subjectsQuery.data.map((s) => {
                  const active = selectedSubjectId === s.id;
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => {
                        setSelectedSubjectId(active ? null : s.id);
                        setSelectedTopicId(null);
                        setSelectedTaskId(null);
                      }}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? colors.accentPrimaryMuted
                            : colors.bgMuted,
                          borderColor: active
                            ? colors.accentPrimary
                            : colors.borderSubtle,
                        },
                      ]}
                    >
                      <View style={[styles.dot, { backgroundColor: s.color }]} />
                      <AppText
                        variant="caption"
                        color={active ? 'accent' : 'secondary'}
                      >
                        {s.name}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {selectedSubjectId && topicsQuery.data && topicsQuery.data.length > 0 ? (
            <View style={styles.contextSection}>
              <AppText variant="label" color="secondary">
                Topic (optional)
              </AppText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hChips}
              >
                {topicsQuery.data.map((t) => {
                  const active = selectedTopicId === t.id;
                  return (
                    <Pressable
                      key={t.id}
                      onPress={() => setSelectedTopicId(active ? null : t.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? colors.accentPrimaryMuted
                            : colors.bgMuted,
                          borderColor: active
                            ? colors.accentPrimary
                            : colors.borderSubtle,
                        },
                      ]}
                    >
                      <AppText
                        variant="caption"
                        color={active ? 'accent' : 'secondary'}
                      >
                        {t.name}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {selectedSubjectId && tasksQuery.data && tasksQuery.data.length > 0 ? (
            <View style={styles.contextSection}>
              <AppText variant="label" color="secondary">
                Task (optional)
              </AppText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hChips}
              >
                {tasksQuery.data.map((task) => {
                  const active = selectedTaskId === task.id;
                  return (
                    <Pressable
                      key={task.id}
                      onPress={() => setSelectedTaskId(active ? null : task.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? colors.accentPrimaryMuted
                            : colors.bgMuted,
                          borderColor: active
                            ? colors.accentPrimary
                            : colors.borderSubtle,
                        },
                      ]}
                    >
                      <AppText
                        variant="caption"
                        color={active ? 'accent' : 'secondary'}
                      >
                        {task.title}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <Button
            label="Start Focus Session"
            onPress={() => void handleStart()}
            loading={busy}
            testID="timer-start-button"
          />
        </Card>
      )}

      <View style={styles.rowBetween}>
        <AppText variant="h2">Session History</AppText>
        <Clock size={16} color={colors.textSecondary} />
      </View>

      {!historyQuery.data || historyQuery.data.length === 0 ? (
        <AppText variant="caption" color="secondary">
          No study sessions logged yet.
        </AppText>
      ) : (
        historyQuery.data.map((s) => (
          <Pressable
            key={s.id}
            onPress={() => router.push(`/sessions/${s.id}`)}
          >
            <Card style={styles.historyCard}>
              <View style={styles.rowBetween}>
                <View style={styles.rowStart}>
                  <Square size={12} color={colors.accentPrimary} />
                  <AppText variant="bodyMedium">
                    {s.mode.replace('_', ' ').toUpperCase()}
                  </AppText>
                </View>
                <Badge
                  label={s.status}
                  tone={s.status === 'completed' ? 'success' : 'neutral'}
                />
              </View>
              <AppText variant="caption" color="secondary">
                {s.startedAt.slice(0, 10)} • Focus: {s.durationMinutes}m • Break:{' '}
                {s.breakDurationMinutes}m
              </AppText>
            </Card>
          </Pressable>
        ))
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  notifBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    minHeight: 30,
    borderRadius: radii.full,
  },
  card: { gap: spacing.md },
  activeCard: { gap: spacing.md, paddingVertical: spacing.lg },
  historyCard: { gap: spacing.xs },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rowStart: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statBox: {
    flex: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.md,
    alignItems: 'center',
    gap: 2,
  },
  actionsRow: { flexDirection: 'row', gap: spacing.sm },
  primaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 48,
    borderRadius: radii.md,
  },
  flexBtn: { flex: 1 },
  modeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  modeTile: {
    width: '48%',
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: 2,
  },
  customWrap: { gap: spacing.sm },
  contextSection: { gap: spacing.xs },
  hChips: { gap: spacing.xs, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
  },
});
