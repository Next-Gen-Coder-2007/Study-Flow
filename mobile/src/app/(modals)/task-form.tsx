import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSubjectsQuery } from '../../features/subjects/subjectsApi';
import {
  TaskPriority,
  useCreateTaskMutation,
} from '../../features/tasks/tasksApi';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Input } from '../../shared/ui/Input';
import { ModalHeader } from '../../shared/ui/ModalHeader';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';

export default function TaskFormModalScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const subjectsQuery = useSubjectsQuery({});
  const createTask = useCreateTaskMutation();

  const [subjectId, setSubjectId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState('30');
  const [dueOffsetDays, setDueOffsetDays] = useState<number | null>(0);
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [error, setError] = useState<string | null>(null);

  const selectedSubjectId = subjectId || subjectsQuery.data?.[0]?.id || '';

  async function handleCreate() {
    setError(null);
    if (!selectedSubjectId) {
      setError('Create a subject first before adding tasks.');
      return;
    }
    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }
    let dueDate: string | null = null;
    if (dueOffsetDays !== null) {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() + dueOffsetDays);
      d.setUTCHours(18, 0, 0, 0);
      dueDate = d.toISOString();
    }
    await createTask.mutateAsync({
      subjectId: selectedSubjectId,
      title: title.trim(),
      description: description.trim(),
      estimatedDurationMinutes: Number.parseInt(duration, 10) || 30,
      priority,
      dueDate,
    });
    router.back();
  }

  return (
    <ScreenContainer>
      <ModalHeader
        title="New Task"
        subtitle="Auto-syncs with Google Calendar when connected"
      />

      {!subjectsQuery.data || subjectsQuery.data.length === 0 ? (
        <EmptyState
          title="No subjects available"
          message="Tasks must belong to a subject. Create a subject in Study first."
          actionLabel="Go Back"
          onAction={() => router.back()}
        />
      ) : (
        <Card style={styles.card}>
          {error ? (
            <AppText variant="caption" color="error">
              {error}
            </AppText>
          ) : null}

          <AppText variant="label" color="secondary">
            Subject
          </AppText>
          <View style={styles.chipRow}>
            {subjectsQuery.data.map((s) => {
              const active = selectedSubjectId === s.id;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => setSubjectId(s.id)}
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
                    {s.name}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <Input
            label="Task Title"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g., Solve 15 practice problems"
          />
          <Input
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Optional details"
          />

          <AppText variant="label" color="secondary">
            Due Date
          </AppText>
          <View style={styles.chipRow}>
            {[
              { label: 'Today', days: 0 },
              { label: 'Tomorrow', days: 1 },
              { label: 'In 3 Days', days: 3 },
              { label: 'Next Week', days: 7 },
              { label: 'No Due Date', days: null },
            ].map((opt) => {
              const active = dueOffsetDays === opt.days;
              return (
                <Pressable
                  key={opt.label}
                  onPress={() => setDueOffsetDays(opt.days)}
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
                    {opt.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <Input
            label="Estimated Duration (minutes)"
            value={duration}
            onChangeText={setDuration}
            keyboardType="number-pad"
          />

          <AppText variant="label" color="secondary">
            Priority
          </AppText>
          <View style={styles.chipRow}>
            {(['low', 'medium', 'high', 'urgent'] as const).map((p) => {
              const active = priority === p;
              return (
                <Pressable
                  key={p}
                  onPress={() => setPriority(p)}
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
                    {p}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <Button
            label="Create Task"
            onPress={handleCreate}
            loading={createTask.isPending}
          />
        </Card>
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
  card: { gap: spacing.md },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1,
    justifyContent: 'center',
  },
});
