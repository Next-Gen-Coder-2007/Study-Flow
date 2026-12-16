import {
  AlertTriangle,
  ArrowUp,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  Sparkles,
  Zap,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MonthCalendarStrip } from '../../features/planner/components/MonthCalendarStrip';
import {
  PlannerBlockModal,
  type PlannerModalInitialValues,
} from '../../features/planner/components/PlannerBlockModal';
import {
  useCreateBlockMutation,
  useDailyPlannerQuery,
  useDeleteBlockMutation,
  useGenerateAiDailyPlanMutation,
  useGenerateAiWeeklyPlanMutation,
  useGenerateDailyPlanMutation,
  useUpdateBlockMutation,
  useWeeklyPlannerQuery,
} from '../../features/planner/plannerApi';
import { useSubjectsQuery } from '../../features/subjects/subjectsApi';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { EmptyState } from '../../shared/ui/EmptyState';
import { ErrorState } from '../../shared/ui/ErrorState';
import { ProgressBar } from '../../shared/ui/ProgressBar';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../shared/ui/Skeleton';

function getMondayForDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  const day = d.getUTCDay();
  d.setUTCDate(d.getUTCDate() + (day === 0 ? -6 : 1 - day));
  return d.toISOString().slice(0, 10);
}

function formatDayShort(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return dateStr.slice(5);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export default function PlannerScreen() {
  const { colors } = useTheme();
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [selectedDate, setSelectedDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const weekStart = getMondayForDate(selectedDate);

  const [modalVisible, setModalVisible] = useState(false);
  const [modalInitial, setModalInitial] = useState<PlannerModalInitialValues>({
    mode: 'create',
    date: selectedDate,
  });

  const subjectsQuery = useSubjectsQuery({});
  const dailyQuery = useDailyPlannerQuery(selectedDate);
  const weeklyQuery = useWeeklyPlannerQuery(weekStart);

  const generateDeterministic = useGenerateDailyPlanMutation(selectedDate);
  const generateAiDaily = useGenerateAiDailyPlanMutation(selectedDate);
  const generateAiWeekly = useGenerateAiWeeklyPlanMutation(weekStart);
  const createBlock = useCreateBlockMutation();
  const updateBlock = useUpdateBlockMutation();
  const deleteBlock = useDeleteBlockMutation();

  const subjectOptions = useMemo(
    () =>
      Array.isArray(subjectsQuery.data)
        ? subjectsQuery.data.map((s) => ({
            id: s.id,
            name: s.name,
            color: s.color,
          }))
        : [],
    [subjectsQuery.data],
  );

  function openCreateModal(dateForModal = selectedDate) {
    setModalInitial({
      mode: 'create',
      date: dateForModal,
    });
    setModalVisible(true);
  }

  function openEditModal(block: NonNullable<typeof dailyQuery.data>['blocks'][number]) {
    setModalInitial({
      mode: 'edit',
      block,
      date: block.date,
    });
    setModalVisible(true);
  }

  function openScheduleTaskModal(task: {
    id: string;
    subjectId: string;
    topicId: string | null;
    title: string;
    estimatedDurationMinutes: number;
  }) {
    setModalInitial({
      mode: 'create',
      date: selectedDate,
      title: task.title,
      subjectId: task.subjectId,
      taskId: task.id,
      topicId: task.topicId,
      durationMinutes: task.estimatedDurationMinutes,
    });
    setModalVisible(true);
  }

  async function handleSaveModal(payload: {
    mode: 'create' | 'edit';
    blockId?: string;
    date: string;
    title: string;
    subjectId: string | null;
    taskId?: string | null;
    topicId?: string | null;
    startTime: string;
    endTime: string;
    status?: 'scheduled' | 'completed' | 'skipped';
  }) {
    if (payload.mode === 'edit' && payload.blockId) {
      await updateBlock.mutateAsync({
        id: payload.blockId,
        patch: {
          date: payload.date,
          title: payload.title,
          subjectId: payload.subjectId,
          startTime: payload.startTime,
          endTime: payload.endTime,
          status: payload.status,
        },
      });
    } else {
      await createBlock.mutateAsync({
        date: payload.date,
        title: payload.title,
        subjectId: payload.subjectId,
        taskId: payload.taskId ?? null,
        topicId: payload.topicId ?? null,
        startTime: payload.startTime,
        endTime: payload.endTime,
      });
    }
    setModalVisible(false);
  }

  async function handleDeleteFromModal(blockId: string) {
    await deleteBlock.mutateAsync(blockId);
    setModalVisible(false);
  }

  return (
    <ScreenContainer>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <AppText variant="h1">Study Planner</AppText>
          <AppText variant="caption" color="secondary" numberOfLines={2}>
            Plan your day or let AI build it for you
          </AppText>
        </View>
        <Pressable
          onPress={() => openCreateModal(selectedDate)}
          testID="open-add-block-modal"
          accessibilityLabel="Add study block"
          style={[styles.addPill, { backgroundColor: colors.accentPrimary }]}
        >
          <Plus size={16} color={colors.textInverse} />
          <AppText variant="label" color="inverse">
            Add
          </AppText>
        </Pressable>
      </View>

      <MonthCalendarStrip
        selectedDate={selectedDate}
        onSelectDate={(d) => setSelectedDate(d)}
      />

      <View
        style={[
          styles.segmentedTrack,
          { backgroundColor: colors.bgMuted, borderColor: colors.borderSubtle },
        ]}
      >
        {(['daily', 'weekly'] as const).map((mode) => {
          const active = viewMode === mode;
          return (
            <Pressable
              key={mode}
              onPress={() => setViewMode(mode)}
              style={[
                styles.segmentedTab,
                active && {
                  backgroundColor: colors.bgElevated,
                  borderColor: colors.borderSubtle,
                  borderWidth: 1,
                },
              ]}
            >
              <AppText
                variant="bodyMedium"
                color={active ? 'accent' : 'secondary'}
              >
                {mode === 'daily' ? 'Daily Planner' : 'Weekly Planner'}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {viewMode === 'daily' ? (
        dailyQuery.isLoading ? (
          <SkeletonCard lines={4} />
        ) : dailyQuery.isError || !dailyQuery.data ? (
          <ErrorState
            message={dailyQuery.error?.message ?? 'Unable to load daily planner'}
            onRetry={() => void dailyQuery.refetch()}
          />
        ) : (
          <>
            <Card style={styles.card}>
              <View style={styles.rowBetween}>
                <AppText variant="h3">Daily Stats</AppText>
                <Badge
                  label={`${dailyQuery.data.completionPercent ?? 0}% done`}
                  tone="success"
                />
              </View>
              <View style={styles.statsGrid}>
                <View style={[styles.statBox, { backgroundColor: colors.bgMuted }]}>
                  <Clock size={16} color={colors.accentPrimary} />
                  <AppText variant="h3">{dailyQuery.data.plannedMinutes}m</AppText>
                  <AppText variant="caption" color="secondary">
                    Planned
                  </AppText>
                </View>
                <View style={[styles.statBox, { backgroundColor: colors.bgMuted }]}>
                  <CheckCircle2 size={16} color={colors.statusSuccess} />
                  <AppText variant="h3">
                    {dailyQuery.data.completedMinutes ?? 0}m
                  </AppText>
                  <AppText variant="caption" color="secondary">
                    Completed
                  </AppText>
                </View>
                <View style={[styles.statBox, { backgroundColor: colors.bgMuted }]}>
                  <Zap size={16} color={colors.statusWarning} />
                  <AppText variant="h3">{dailyQuery.data.availableMinutes}m</AppText>
                  <AppText variant="caption" color="secondary">
                    Left Today
                  </AppText>
                </View>
              </View>
              <ProgressBar value={dailyQuery.data.completionPercent ?? 0} />
              {generateAiDaily.isError || generateDeterministic.isError ? (
                <AppText variant="caption" color="error">
                  {generateAiDaily.error?.message ??
                    generateDeterministic.error?.message ??
                    'Failed to generate daily plan'}
                </AppText>
              ) : null}
              <View style={styles.actionsRow}>
                <Button
                  label="AI Plan"
                  accessibilityLabel="AI Plan Day"
                  onPress={() => generateAiDaily.mutate()}
                  loading={generateAiDaily.isPending}
                  style={styles.flexBtn}
                  testID="ai-plan-day-button"
                />
                <Button
                  label="Quick Plan"
                  accessibilityLabel="Auto-Plan Day"
                  variant="secondary"
                  onPress={() => generateDeterministic.mutate()}
                  loading={generateDeterministic.isPending}
                  style={styles.flexBtn}
                  testID="auto-plan-day-button"
                />
              </View>
            </Card>

            {dailyQuery.data.googleEvents &&
            dailyQuery.data.googleEvents.length > 0 ? (
              <Card style={styles.card}>
                <View style={styles.rowStart}>
                  <CalendarIcon size={16} color={colors.accentPrimary} />
                  <AppText variant="h3">Google Calendar Events</AppText>
                </View>
                {dailyQuery.data.googleEvents.map((ev) => (
                  <View
                    key={ev.id}
                    style={[
                      styles.eventRow,
                      { backgroundColor: colors.bgMuted },
                    ]}
                  >
                    <AppText
                      variant="bodyMedium"
                      style={styles.flexTitle}
                      numberOfLines={1}
                    >
                      {ev.title}
                    </AppText>
                    <AppText variant="caption" color="secondary">
                      {ev.startTime.slice(11, 16)}–{ev.endTime.slice(11, 16)}
                    </AppText>
                  </View>
                ))}
              </Card>
            ) : null}

            {dailyQuery.data.conflicts.length > 0 ? (
              <Card
                style={[
                  styles.card,
                  {
                    borderColor: colors.statusError,
                    backgroundColor: colors.statusErrorBg,
                  },
                ]}
              >
                <View style={styles.rowStart}>
                  <AlertTriangle size={16} color={colors.statusError} />
                  <AppText variant="h3" color="error">
                    Schedule Conflicts ({dailyQuery.data.conflicts.length})
                  </AppText>
                </View>
                {dailyQuery.data.conflicts.map((c, idx) => (
                  <AppText key={idx} variant="caption" color="error">
                    • &quot;{c.blockATitle}&quot; overlaps &quot;{c.blockBTitle}&quot; (
                    {c.overlapMinutes}m)
                  </AppText>
                ))}
              </Card>
            ) : null}

            <View style={styles.sectionHeader}>
              <AppText variant="h2">Scheduled Blocks</AppText>
              <AppText variant="caption" color="secondary">
                {dailyQuery.data.blocks.length} total
              </AppText>
            </View>

            {dailyQuery.data.blocks.length === 0 ? (
              <EmptyState
                title="No blocks scheduled for this date"
                message="Tap + Add, AI Plan Day, or schedule an unfinished task below."
              />
            ) : (
              dailyQuery.data.blocks.map((block, index) => {
                const isDone = block.status === 'completed';
                return (
                  <Card key={block.id} style={styles.blockCard}>
                    <View
                      style={[
                        styles.accentStrip,
                        {
                          backgroundColor: isDone
                            ? colors.statusSuccess
                            : colors.accentPrimary,
                        },
                      ]}
                    />
                    <View style={styles.blockBody}>
                      <View style={styles.rowBetween}>
                        <AppText
                          variant="h3"
                          style={styles.flexTitle}
                          numberOfLines={2}
                        >
                          {block.title}
                        </AppText>
                        <View style={styles.topBadges}>
                          {block.source === 'ai_engine' ? (
                            <Badge label="AI" tone="accent" />
                          ) : null}
                          <Badge
                            label={block.status}
                            tone={isDone ? 'success' : 'neutral'}
                          />
                        </View>
                      </View>

                      <View style={styles.timePillRow}>
                        <Clock size={13} color={colors.textSecondary} />
                        <AppText variant="caption" color="secondary">
                          {block.startTime.slice(11, 16)} –{' '}
                          {block.endTime.slice(11, 16)} · {block.estimatedMinutes}m
                        </AppText>
                      </View>

                      <View style={styles.blockActions}>
                        <Pressable
                          onPress={() =>
                            void updateBlock.mutateAsync({
                              id: block.id,
                              patch: { status: isDone ? 'scheduled' : 'completed' },
                            })
                          }
                          style={[
                            styles.actionChip,
                            {
                              backgroundColor: isDone
                                ? colors.bgMuted
                                : colors.accentPrimaryMuted,
                            },
                          ]}
                        >
                          <Check
                            size={14}
                            color={
                              isDone ? colors.statusSuccess : colors.accentPrimary
                            }
                          />
                          <AppText
                            variant="label"
                            color={isDone ? 'secondary' : 'accent'}
                          >
                            {isDone ? 'Completed' : 'Complete'}
                          </AppText>
                        </Pressable>

                        <Pressable
                          onPress={() => openEditModal(block)}
                          testID={`edit-block-${block.id}`}
                          style={[
                            styles.actionChip,
                            { backgroundColor: colors.bgMuted },
                          ]}
                        >
                          <Pencil size={14} color={colors.textPrimary} />
                          <AppText variant="label" color="primary">
                            Edit
                          </AppText>
                        </Pressable>

                        {index > 0 ? (
                          <Pressable
                            onPress={() =>
                              void updateBlock.mutateAsync({
                                id: block.id,
                                patch: {
                                  orderIndex: Math.max(0, block.orderIndex - 1),
                                },
                              })
                            }
                            accessibilityLabel="Move block up"
                            style={[
                              styles.iconActionBtn,
                              { backgroundColor: colors.bgMuted },
                            ]}
                          >
                            <ArrowUp size={15} color={colors.textSecondary} />
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  </Card>
                );
              })
            )}

            <View style={styles.sectionHeader}>
              <AppText variant="h2">Unfinished Tasks</AppText>
              <AppText variant="caption" color="secondary">
                {dailyQuery.data.unfinishedTasks.length} pending
              </AppText>
            </View>

            {dailyQuery.data.unfinishedTasks.length === 0 ? (
              <AppText variant="caption" color="secondary">
                All pending tasks are scheduled or completed.
              </AppText>
            ) : (
              dailyQuery.data.unfinishedTasks.map((task) => (
                <Card key={task.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <AppText
                      variant="bodyMedium"
                      style={styles.flexTitle}
                      numberOfLines={2}
                    >
                      {task.title}
                    </AppText>
                    <Badge label={task.priority} />
                  </View>
                  <View style={styles.rowBetween}>
                    <AppText variant="caption" color="secondary">
                      Est. {task.estimatedDurationMinutes}m
                    </AppText>
                    <Pressable
                      onPress={() => openScheduleTaskModal(task)}
                      style={[
                        styles.actionChip,
                        { backgroundColor: colors.accentPrimaryMuted },
                      ]}
                    >
                      <Plus size={14} color={colors.accentPrimary} />
                      <AppText variant="label" color="accent">
                        Schedule
                      </AppText>
                    </Pressable>
                  </View>
                </Card>
              ))
            )}
          </>
        )
      ) : weeklyQuery.isLoading ? (
        <SkeletonCard lines={4} />
      ) : weeklyQuery.isError || !weeklyQuery.data ? (
        <ErrorState
          message={weeklyQuery.error?.message ?? 'Unable to load weekly planner'}
          onRetry={() => void weeklyQuery.refetch()}
        />
      ) : (
        <>
          <Card style={styles.card}>
            <View style={styles.rowBetween}>
              <AppText variant="h3">Week of {weeklyQuery.data.weekStart}</AppText>
              <Sparkles size={18} color={colors.accentPrimary} />
            </View>
            <View style={styles.statsGrid}>
              <View style={[styles.statBox, { backgroundColor: colors.bgMuted }]}>
                <AppText variant="h3">
                  {weeklyQuery.data.plannedSessionsCount}
                </AppText>
                <AppText variant="caption" color="secondary">
                  Sessions
                </AppText>
              </View>
              <View style={[styles.statBox, { backgroundColor: colors.bgMuted }]}>
                <AppText variant="h3">
                  {Math.round((weeklyQuery.data.plannedTotalMinutes / 60) * 10) / 10}h
                </AppText>
                <AppText variant="caption" color="secondary">
                  Planned
                </AppText>
              </View>
              <View style={[styles.statBox, { backgroundColor: colors.bgMuted }]}>
                <AppText variant="h3">
                  {weeklyQuery.data.completedTasksCount}
                </AppText>
                <AppText variant="caption" color="secondary">
                  Tasks Done
                </AppText>
              </View>
            </View>
            {generateAiWeekly.isError ? (
              <AppText variant="caption" color="error">
                {generateAiWeekly.error?.message ??
                  'Failed to generate weekly AI plan'}
              </AppText>
            ) : null}
            <Button
              label="AI Plan Entire Week"
              onPress={() => generateAiWeekly.mutate()}
              loading={generateAiWeekly.isPending}
              testID="ai-plan-week-button"
            />
          </Card>

          <Card style={styles.card}>
            <View style={styles.rowBetween}>
              <AppText variant="h3">7-Day Workload</AppText>
              <AppText variant="caption" color="secondary">
                Tap a day to view or + to add
              </AppText>
            </View>
            {weeklyQuery.data.workloadDistribution.map((d) => {
              const pct = Math.min(100, Math.round((d.plannedMinutes / 180) * 100));
              const isSelected = d.date === selectedDate;
              return (
                <View key={d.date} style={styles.barRow}>
                  <Pressable
                    onPress={() => {
                      setSelectedDate(d.date);
                      setViewMode('daily');
                    }}
                    style={styles.barTapArea}
                  >
                    <AppText
                      variant="caption"
                      color={isSelected ? 'accent' : 'primary'}
                      style={styles.barLabel}
                    >
                      {formatDayShort(d.date)}
                    </AppText>
                    <View style={styles.barTrack}>
                      <ProgressBar value={pct} height={10} />
                    </View>
                    <AppText
                      variant="caption"
                      color="secondary"
                      style={styles.barVal}
                    >
                      {d.plannedMinutes}m
                    </AppText>
                  </Pressable>
                  <Pressable
                    onPress={() => openCreateModal(d.date)}
                    accessibilityLabel={`Add block on ${d.date}`}
                    style={[
                      styles.weekAddBtn,
                      { backgroundColor: colors.accentPrimaryMuted },
                    ]}
                  >
                    <Plus size={14} color={colors.accentPrimary} />
                  </Pressable>
                </View>
              );
            })}
          </Card>

          <Card style={styles.card}>
            <AppText variant="h3">Subject Distribution</AppText>
            {weeklyQuery.data.subjectDistribution.length === 0 ? (
              <AppText variant="caption" color="secondary">
                No subject-linked blocks planned this week yet.
              </AppText>
            ) : (
              weeklyQuery.data.subjectDistribution.map((s) => (
                <View key={s.subjectId} style={styles.subjRow}>
                  <View style={styles.rowBetween}>
                    <View style={styles.rowStart}>
                      <View
                        style={[styles.subjDot, { backgroundColor: s.color }]}
                      />
                      <AppText variant="body">{s.subjectName}</AppText>
                    </View>
                    <AppText variant="caption" color="secondary">
                      {s.plannedMinutes}m
                    </AppText>
                  </View>
                  <ProgressBar
                    value={Math.min(
                      100,
                      Math.round(
                        (s.plannedMinutes /
                          Math.max(1, weeklyQuery.data!.plannedTotalMinutes)) *
                          100,
                      ),
                    )}
                    color={s.color}
                    height={6}
                  />
                </View>
              ))
            )}
          </Card>
        </>
      )}

      <PlannerBlockModal
        visible={modalVisible}
        initial={modalInitial}
        subjects={subjectOptions}
        saving={createBlock.isPending || updateBlock.isPending}
        deleting={deleteBlock.isPending}
        onClose={() => setModalVisible(false)}
        onSave={handleSaveModal}
        onDelete={handleDeleteFromModal}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    minHeight: 40,
    borderRadius: radii.full,
  },
  segmentedTrack: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: 4,
  },
  segmentedTab: {
    flex: 1,
    minHeight: 40,
    borderRadius: radii.md,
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
  rowStart: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  flexTitle: {
    flex: 1,
  },
  topBadges: {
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
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexBtn: { flex: 1 },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  blockCard: {
    flexDirection: 'row',
    padding: 0,
    overflow: 'hidden',
  },
  accentStrip: {
    width: 4,
  },
  blockBody: {
    flex: 1,
    padding: spacing.md,
    gap: spacing.xs,
  },
  timePillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  blockActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    borderRadius: radii.full,
  },
  iconActionBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 'auto',
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  barTapArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 36,
  },
  barLabel: { width: 54 },
  barTrack: { flex: 1 },
  barVal: { width: 42, textAlign: 'right' },
  weekAddBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjRow: { gap: spacing.xs },
  subjDot: {
    width: 10,
    height: 10,
    borderRadius: radii.full,
  },
});
