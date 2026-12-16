import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  TopicDifficulty,
  TopicStatus,
  useCreateTopicMutation,
  useDeleteSubjectMutation,
  useSubjectQuery,
  useTopicsQuery,
} from '../../features/subjects/subjectsApi';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { EmptyState } from '../../shared/ui/EmptyState';
import { ErrorState } from '../../shared/ui/ErrorState';
import { Input } from '../../shared/ui/Input';
import { ProgressBar } from '../../shared/ui/ProgressBar';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../shared/ui/Skeleton';

export default function SubjectDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const subjectId = String(id ?? '');
  const router = useRouter();
  const { colors } = useTheme();

  const [statusFilter, setStatusFilter] = useState<TopicStatus | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [showAddTopic, setShowAddTopic] = useState(false);
  const [topicName, setTopicName] = useState('');
  const [difficulty, setDifficulty] = useState<TopicDifficulty>('intermediate');

  const subjectQuery = useSubjectQuery(subjectId);
  const topicsQuery = useTopicsQuery({
    subjectId,
    status: statusFilter,
    search: search.trim() || undefined,
  });
  const createTopic = useCreateTopicMutation();
  const deleteSubject = useDeleteSubjectMutation();

  async function handleCreateTopic() {
    if (!topicName.trim()) return;
    await createTopic.mutateAsync({
      subjectId,
      name: topicName.trim(),
      difficulty,
    });
    setTopicName('');
    setShowAddTopic(false);
  }

  async function handleDeleteSubject() {
    await deleteSubject.mutateAsync(subjectId);
    router.back();
  }

  if (subjectQuery.isLoading) {
    return (
      <ScreenContainer>
        <SkeletonCard />
        <SkeletonCard />
      </ScreenContainer>
    );
  }

  if (subjectQuery.isError || !subjectQuery.data) {
    return (
      <ScreenContainer>
        <ErrorState
          message={subjectQuery.error?.message ?? 'Subject not found'}
          onRetry={() => void subjectQuery.refetch()}
        />
      </ScreenContainer>
    );
  }

  const subject = subjectQuery.data;

  return (
    <ScreenContainer>
      <View style={styles.rowBetween}>
        <Button label="Back" variant="ghost" onPress={() => router.back()} />
        <Button
          label="Delete"
          variant="destructive"
          onPress={handleDeleteSubject}
          loading={deleteSubject.isPending}
        />
      </View>

      <Card style={styles.card}>
        <AppText variant="h1">{subject.name}</AppText>
        {subject.description ? (
          <AppText variant="body" color="secondary">
            {subject.description}
          </AppText>
        ) : null}
        <AppText variant="caption" color="secondary">
          {subject.totalTopics} topics • {subject.progress}% mastered
        </AppText>
        <ProgressBar value={subject.progress} color={subject.color} />
      </Card>

      <View style={styles.rowBetween}>
        <AppText variant="h2">Topics</AppText>
        <Button
          label={showAddTopic ? 'Cancel' : 'Add Topic'}
          variant={showAddTopic ? 'ghost' : 'primary'}
          onPress={() => setShowAddTopic((v) => !v)}
        />
      </View>

      {showAddTopic ? (
        <Card style={styles.card}>
          <Input
            label="Topic Name"
            value={topicName}
            onChangeText={setTopicName}
            placeholder="e.g., Eigenvalues & Eigenvectors"
          />
          <View style={styles.filterRow}>
            {(['beginner', 'intermediate', 'advanced'] as const).map((d) => (
              <Pressable
                key={d}
                onPress={() => setDifficulty(d)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      difficulty === d ? colors.accentPrimaryMuted : colors.bgMuted,
                    borderColor:
                      difficulty === d ? colors.accentPrimary : colors.borderSubtle,
                  },
                ]}
              >
                <AppText
                  variant="caption"
                  color={difficulty === d ? 'accent' : 'secondary'}
                >
                  {d}
                </AppText>
              </Pressable>
            ))}
          </View>
          <Button
            label="Save Topic"
            onPress={handleCreateTopic}
            loading={createTopic.isPending}
          />
        </Card>
      ) : null}

      <Input
        label="Search Topics"
        value={search}
        onChangeText={setSearch}
        placeholder="Filter topics..."
      />

      <View style={styles.filterRow}>
        {(
          ['all', 'not_started', 'learning', 'needs_revision', 'mastered'] as const
        ).map((st) => {
          const active = (st === 'all' && !statusFilter) || statusFilter === st;
          return (
            <Pressable
              key={st}
              onPress={() => setStatusFilter(st === 'all' ? undefined : st)}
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
      </View>

      {topicsQuery.isLoading ? (
        <SkeletonCard />
      ) : topicsQuery.isError ? (
        <ErrorState
          message={topicsQuery.error.message}
          onRetry={() => void topicsQuery.refetch()}
        />
      ) : !topicsQuery.data || topicsQuery.data.length === 0 ? (
        <EmptyState
          title="No topics yet"
          message="Break this subject down into focused topics."
          actionLabel="Add Topic"
          onAction={() => setShowAddTopic(true)}
        />
      ) : (
        topicsQuery.data.map((topic) => (
          <Pressable
            key={topic.id}
            onPress={() => router.push(`/topics/${topic.id}`)}
          >
            <Card style={styles.card}>
              <View style={styles.rowBetween}>
                <AppText variant="h3">{topic.name}</AppText>
                <Badge
                  label={topic.status.replace('_', ' ')}
                  tone={topic.status === 'mastered' ? 'success' : 'accent'}
                />
              </View>
              <AppText variant="caption" color="secondary">
                {topic.difficulty} • {topic.estimatedDurationMinutes}m • Mastery{' '}
                {topic.masteryLevel}%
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
  card: { gap: spacing.sm },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1,
    justifyContent: 'center',
  },
});
