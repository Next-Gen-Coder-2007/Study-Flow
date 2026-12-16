import { Link, useRouter } from 'expo-router';
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock,
  Plus,
  Settings,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useDashboardSummaryQuery } from '../../features/dashboard/dashboardApi';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { ErrorState } from '../../shared/ui/ErrorState';
import { ProgressBar } from '../../shared/ui/ProgressBar';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../shared/ui/Skeleton';

export default function DashboardScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const today = new Date().toISOString().slice(0, 10);
  const summaryQuery = useDashboardSummaryQuery(today);

  if (summaryQuery.isLoading) {
    return (
      <ScreenContainer>
        <SkeletonCard lines={2} />
        <SkeletonCard lines={4} />
        <SkeletonCard lines={3} />
      </ScreenContainer>
    );
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    return (
      <ScreenContainer>
        <ErrorState
          message={summaryQuery.error?.message ?? 'Unable to load dashboard'}
          onRetry={() => void summaryQuery.refetch()}
        />
      </ScreenContainer>
    );
  }

  const data = summaryQuery.data;

  return (
    <ScreenContainer>
      <View style={styles.headerRow}>
        <View style={styles.greeting}>
          <AppText variant="caption" color="secondary">
            {data.date}
          </AppText>
          <AppText variant="h1" testID="dashboard-greeting">
            Hi, {data.userName}
          </AppText>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            hitSlop={10}
            onPress={() => router.push('/notifications')}
            style={[styles.iconButton, { backgroundColor: colors.bgMuted }]}
          >
            <Bell size={20} color={colors.textPrimary} />
          </Pressable>
          <Link href="/(modals)/settings" asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Account settings"
              hitSlop={10}
              style={[styles.iconButton, { backgroundColor: colors.bgMuted }]}
            >
              <Settings size={20} color={colors.textPrimary} />
            </Pressable>
          </Link>
        </View>
      </View>

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <AppText variant="h3">Today&apos;s Progress</AppText>
          <Badge label={`${data.todayProgressPercent}%`} tone="accent" />
        </View>
        <ProgressBar value={data.todayProgressPercent} />
        <View style={styles.miniStatsRow}>
          <View style={[styles.miniStat, { backgroundColor: colors.bgMuted }]}>
            <Clock size={14} color={colors.accentPrimary} />
            <AppText variant="bodyMedium">{data.todayStudyDurationMinutes}m</AppText>
            <AppText variant="caption" color="secondary">
              Goal {data.dailyGoalProgress.targetMinutes}m
            </AppText>
          </View>
          <View style={[styles.miniStat, { backgroundColor: colors.bgMuted }]}>
            <CheckCircle2 size={14} color={colors.statusSuccess} />
            <AppText variant="bodyMedium">
              {data.plannedVsCompletedTasks.completedTasksToday}
            </AppText>
            <AppText variant="caption" color="secondary">
              Tasks Done
            </AppText>
          </View>
          <View style={[styles.miniStat, { backgroundColor: colors.bgMuted }]}>
            <Target size={14} color={colors.statusWarning} />
            <AppText variant="bodyMedium">
              {data.plannedVsCompletedTasks.completedBlocks}/
              {data.plannedVsCompletedTasks.plannedBlocks}
            </AppText>
            <AppText variant="caption" color="secondary">
              Blocks
            </AppText>
          </View>
        </View>
      </Card>

      {data.activeTimer ? (
        <Card style={styles.card}>
          <View style={styles.rowBetween}>
            <AppText variant="h3">Active Study Timer</AppText>
            <Badge label={data.activeTimer.mode.toUpperCase()} tone="success" />
          </View>
          <AppText variant="caption" color="secondary">
            Status: {data.activeTimer.status}
          </AppText>
          <Button
            label="Open Focus Room"
            onPress={() => router.push('/(tabs)/focus')}
          />
        </Card>
      ) : null}

      <Card style={styles.card}>
        <AppText variant="h3">Next Recommended Action</AppText>
        <AppText variant="bodyMedium">{data.nextRecommendedAction.title}</AppText>
        <AppText variant="caption" color="secondary">
          {data.nextRecommendedAction.subtitle}
        </AppText>
        <Button
          label="Go"
          variant="secondary"
          onPress={() =>
            router.push(data.nextRecommendedAction.targetRoute as never)
          }
        />
      </Card>

      <View style={styles.quickGrid}>
        <Pressable
          onPress={() => router.push('/(modals)/task-form')}
          style={[
            styles.quickTile,
            { backgroundColor: colors.bgElevated, borderColor: colors.borderSubtle },
          ]}
        >
          <Plus size={18} color={colors.accentPrimary} />
          <AppText variant="bodyMedium">New Task</AppText>
        </Pressable>
        <Pressable
          onPress={() => router.push('/(tabs)/focus')}
          style={[
            styles.quickTile,
            { backgroundColor: colors.bgElevated, borderColor: colors.borderSubtle },
          ]}
        >
          <Timer size={18} color={colors.statusSuccess} />
          <AppText variant="bodyMedium">Start Focus</AppText>
        </Pressable>
        <Pressable
          onPress={() => router.push('/(tabs)/plan')}
          style={[
            styles.quickTile,
            { backgroundColor: colors.bgElevated, borderColor: colors.borderSubtle },
          ]}
        >
          <CalendarDays size={18} color={colors.accentPrimary} />
          <AppText variant="bodyMedium">Plan Day</AppText>
        </Pressable>
        <Pressable
          onPress={() => router.push('/(tabs)/tutor')}
          style={[
            styles.quickTile,
            { backgroundColor: colors.bgElevated, borderColor: colors.borderSubtle },
          ]}
        >
          <Sparkles size={18} color={colors.statusWarning} />
          <AppText variant="bodyMedium">Ask AI</AppText>
        </Pressable>
      </View>

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <AppText variant="h3">Weekly Progress</AppText>
          <AppText variant="caption" color="secondary">
            {data.weeklyProgress.completedMinutes} /{' '}
            {data.weeklyProgress.targetMinutes}m
          </AppText>
        </View>
        <ProgressBar value={data.weeklyProgress.progressPercent} />
        <AppText variant="label" color="secondary">
          Weekly Consistency
        </AppText>
        <View style={styles.consistencyRow}>
          {data.weeklyConsistency.map((day) => (
            <View key={day.date} style={styles.dayCol}>
              <View
                style={[
                  styles.dayDot,
                  {
                    backgroundColor: day.goalMet
                      ? colors.statusSuccess
                      : day.minutesStudied > 0
                        ? colors.accentPrimary
                        : colors.bgMuted,
                  },
                ]}
              />
              <AppText variant="caption" color="tertiary">
                {day.date.slice(8)}
              </AppText>
            </View>
          ))}
        </View>
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3">Subject-wise Progress</AppText>
        {data.subjectProgress.length === 0 ? (
          <AppText variant="caption" color="secondary">
            No subjects yet. Add one in the Study tab.
          </AppText>
        ) : (
          data.subjectProgress.map((s) => (
            <View key={s.id} style={styles.subjectRow}>
              <View style={styles.rowBetween}>
                <AppText variant="bodyMedium">{s.name}</AppText>
                <AppText variant="caption" color="secondary">
                  {s.progress}% ({s.totalTopics} topics)
                </AppText>
              </View>
              <ProgressBar value={s.progress} color={s.color} height={6} />
            </View>
          ))
        )}
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3">Upcoming Deadlines</AppText>
        {data.upcomingDeadlines.length === 0 ? (
          <AppText variant="caption" color="secondary">
            No upcoming deadlines.
          </AppText>
        ) : (
          data.upcomingDeadlines.map((t) => (
            <Pressable
              key={t.id}
              onPress={() => router.push(`/tasks/${t.id}`)}
              style={styles.rowBetween}
            >
              <AppText variant="body">{t.title}</AppText>
              <Badge label={t.priority} />
            </Pressable>
          ))
        )}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  greeting: { gap: 2, flex: 1 },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { gap: spacing.sm },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  miniStatsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  miniStat: {
    flex: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.md,
    alignItems: 'center',
    gap: 2,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  quickTile: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  consistencyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
  },
  dayCol: { alignItems: 'center', gap: spacing.xs },
  dayDot: { width: 20, height: 20, borderRadius: radii.full },
  subjectRow: { gap: spacing.xs },
});
