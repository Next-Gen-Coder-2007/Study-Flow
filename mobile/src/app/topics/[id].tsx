import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  TopicStatus,
  useAddTopicRevisionMutation,
  useTopicQuery,
  useUpdateTopicMutation,
} from '../../features/subjects/subjectsApi';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { ErrorState } from '../../shared/ui/ErrorState';
import { Input } from '../../shared/ui/Input';
import { ProgressBar } from '../../shared/ui/ProgressBar';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../shared/ui/Skeleton';

const STATUS_OPTIONS: TopicStatus[] = [
  'not_started',
  'learning',
  'needs_revision',
  'mastered',
];

export default function TopicDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const topicId = String(id ?? '');
  const router = useRouter();
  const { colors } = useTheme();

  const topicQuery = useTopicQuery(topicId);
  const updateTopic = useUpdateTopicMutation(topicId);
  const addRevision = useAddTopicRevisionMutation(topicId);

  const [notes, setNotes] = useState('');
  const [revisionNote, setRevisionNote] = useState('');

  useEffect(() => {
    if (topicQuery.data) {
      setNotes(topicQuery.data.notes);
    }
  }, [topicQuery.data]);

  if (topicQuery.isLoading) {
    return (
      <ScreenContainer>
        <SkeletonCard />
      </ScreenContainer>
    );
  }

  if (topicQuery.isError || !topicQuery.data) {
    return (
      <ScreenContainer>
        <ErrorState
          message={topicQuery.error?.message ?? 'Topic not found'}
          onRetry={() => void topicQuery.refetch()}
        />
      </ScreenContainer>
    );
  }

  const topic = topicQuery.data;

  return (
    <ScreenContainer>
      <Button label="Back" variant="ghost" onPress={() => router.back()} />

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <AppText variant="h1">{topic.name}</AppText>
          <Badge label={topic.difficulty} />
        </View>
        <AppText variant="caption" color="secondary">
          Mastery: {topic.masteryLevel}% • Est. {topic.estimatedDurationMinutes}m
        </AppText>
        <ProgressBar value={topic.masteryLevel} />
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3">Status</AppText>
        <View style={styles.chipRow}>
          {STATUS_OPTIONS.map((st) => {
            const active = topic.status === st;
            return (
              <Pressable
                key={st}
                onPress={() => void updateTopic.mutateAsync({ status: st })}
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
          label="Topic Notes"
          value={notes}
          onChangeText={setNotes}
          multiline
          placeholder="Key formulas, concepts, or reminders..."
        />
        <Button
          label="Save Notes"
          onPress={() => void updateTopic.mutateAsync({ notes })}
          loading={updateTopic.isPending}
        />
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3">Revision History</AppText>
        <Input
          label="Log Revision"
          value={revisionNote}
          onChangeText={setRevisionNote}
          placeholder="What did you revise?"
        />
        <Button
          label="Add Revision Entry"
          variant="secondary"
          onPress={async () => {
            if (!revisionNote.trim()) return;
            await addRevision.mutateAsync(revisionNote.trim());
            setRevisionNote('');
          }}
          loading={addRevision.isPending}
        />
        {topic.revisionHistory.length === 0 ? (
          <AppText variant="caption" color="secondary">
            No revisions logged yet.
          </AppText>
        ) : (
          topic.revisionHistory.map((rev, i) => (
            <AppText key={i} variant="caption" color="secondary">
              • {rev.revisedAt.slice(0, 10)}: {rev.summary}
            </AppText>
          ))
        )}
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
