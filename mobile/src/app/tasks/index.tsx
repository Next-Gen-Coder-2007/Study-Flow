import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  TaskStatus,
  useTasksQuery,
} from '../../features/tasks/tasksApi';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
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

export default function TasksListScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<TaskStatus | undefined>(undefined);
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority'>('dueDate');

  const tasksQuery = useTasksQuery({
    search: search.trim() || undefined,
    status,
    sortBy,
    sortOrder: 'asc',
  });

  return (
    <ScreenContainer>
      <ModalHeader
        title="Tasks"
        subtitle="Track assignments & deadlines"
        rightElement={
          <Button
            label="New"
            onPress={() => router.push('/(modals)/task-form')}
          />
        }
      />

      <Input
        label="Search Tasks"
        value={search}
        onChangeText={setSearch}
        placeholder="Search by title or description..."
      />

      <View style={styles.filterRow}>
        {(['all', 'pending', 'in_progress', 'completed'] as const).map((st) => {
          const active = (st === 'all' && !status) || status === st;
          return (
            <Pressable
              key={st}
              onPress={() => setStatus(st === 'all' ? undefined : st)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.accentPrimaryMuted : colors.bgMuted,
                  borderColor: active ? colors.accentPrimary : colors.borderSubtle,
                },
              ]}
            >
              <AppText variant="caption" color={active ? 'accent' : 'secondary'}>
                {st.replace('_', ' ')}
              </AppText>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => setSortBy((s) => (s === 'dueDate' ? 'priority' : 'dueDate'))}
          style={[
            styles.chip,
            { backgroundColor: colors.bgMuted, borderColor: colors.borderSubtle },
          ]}
        >
          <AppText variant="caption" color="secondary">
            Sort: {sortBy === 'dueDate' ? 'Due Date' : 'Priority'}
          </AppText>
        </Pressable>
      </View>

      {tasksQuery.isLoading ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : tasksQuery.isError ? (
        <ErrorState
          message={tasksQuery.error.message}
          onRetry={() => void tasksQuery.refetch()}
        />
      ) : !tasksQuery.data || tasksQuery.data.length === 0 ? (
        <EmptyState
          title="No tasks yet"
          message="Create a study task linked to a subject or topic."
          actionLabel="Create Task"
          onAction={() => router.push('/(modals)/task-form')}
        />
      ) : (
        tasksQuery.data.map((task) => (
          <Pressable
            key={task.id}
            onPress={() => router.push(`/tasks/${task.id}`)}
          >
            <Card style={styles.card}>
              <View style={styles.rowBetween}>
                <AppText variant="h3">{task.title}</AppText>
                <Badge
                  label={task.status.replace('_', ' ')}
                  tone={task.status === 'completed' ? 'success' : 'accent'}
                />
              </View>
              <AppText variant="caption" color="secondary">
                Priority: {task.priority} • Est. {task.estimatedDurationMinutes}m
              </AppText>
            </Card>
          </Pressable>
        ))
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
  card: { gap: spacing.xs },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1,
    justifyContent: 'center',
  },
});
