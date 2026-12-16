import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  TaskStatus,
  useDeleteTaskMutation,
  useTaskQuery,
  useUpdateTaskMutation,
} from '../../features/tasks/tasksApi';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { ErrorState } from '../../shared/ui/ErrorState';
import { Input } from '../../shared/ui/Input';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../shared/ui/Skeleton';

const TASK_STATUSES: TaskStatus[] = [
  'pending',
  'in_progress',
  'completed',
  'cancelled',
];

export default function TaskDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const taskId = String(id ?? '');
  const router = useRouter();
  const { colors } = useTheme();

  const taskQuery = useTaskQuery(taskId);
  const updateTask = useUpdateTaskMutation(taskId);
  const deleteTask = useDeleteTaskMutation();

  const [actualMinutes, setActualMinutes] = useState('0');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (taskQuery.data) {
      setActualMinutes(String(taskQuery.data.actualTimeSpentMinutes));
      setNotes(taskQuery.data.notes);
    }
  }, [taskQuery.data]);

  if (taskQuery.isLoading) {
    return (
      <ScreenContainer>
        <SkeletonCard />
      </ScreenContainer>
    );
  }

  if (taskQuery.isError || !taskQuery.data) {
    return (
      <ScreenContainer>
        <ErrorState
          message={taskQuery.error?.message ?? 'Task not found'}
          onRetry={() => void taskQuery.refetch()}
        />
      </ScreenContainer>
    );
  }

  const task = taskQuery.data;

  async function handleDelete() {
    await deleteTask.mutateAsync(taskId);
    router.back();
  }

  return (
    <ScreenContainer>
      <View style={styles.rowBetween}>
        <Button label="Back" variant="ghost" onPress={() => router.back()} />
        <Button
          label="Delete"
          variant="destructive"
          onPress={handleDelete}
          loading={deleteTask.isPending}
        />
      </View>

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <AppText variant="h1">{task.title}</AppText>
          <Badge label={task.priority} />
        </View>
        {task.description ? (
          <AppText variant="body" color="secondary">
            {task.description}
          </AppText>
        ) : null}
        <AppText variant="caption" color="secondary">
          Estimated: {task.estimatedDurationMinutes}m • Actual:{' '}
          {task.actualTimeSpentMinutes}m
        </AppText>
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3">Completion Status</AppText>
        <View style={styles.chipRow}>
          {TASK_STATUSES.map((st) => {
            const active = task.status === st;
            return (
              <Pressable
                key={st}
                onPress={() => void updateTask.mutateAsync({ status: st })}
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
                <AppText variant="caption" color={active ? 'accent' : 'secondary'}>
                  {st.replace('_', ' ')}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card style={styles.card}>
        <Input
          label="Actual Time Spent (minutes)"
          value={actualMinutes}
          onChangeText={setActualMinutes}
          keyboardType="number-pad"
        />
        <Input
          label="Task Notes"
          value={notes}
          onChangeText={setNotes}
          multiline
          placeholder="Notes or blockers..."
        />
        <Button
          label="Save Updates"
          onPress={() =>
            void updateTask.mutateAsync({
              actualTimeSpentMinutes: Number.parseInt(actualMinutes, 10) || 0,
              notes,
            })
          }
          loading={updateTask.isPending}
        />
      </Card>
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
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1,
    justifyContent: 'center',
  },
});
