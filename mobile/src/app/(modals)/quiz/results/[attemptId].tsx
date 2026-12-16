import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuizResultQuery } from '../../../../features/quizzes/quizzesApi';
import { spacing } from '../../../../shared/theme/tokens';
import { AppText } from '../../../../shared/ui/AppText';
import { Badge } from '../../../../shared/ui/Badge';
import { Button } from '../../../../shared/ui/Button';
import { Card } from '../../../../shared/ui/Card';
import { ErrorState } from '../../../../shared/ui/ErrorState';
import { ProgressBar } from '../../../../shared/ui/ProgressBar';
import { ScreenContainer } from '../../../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../../../shared/ui/Skeleton';

export default function QuizResultsScreen() {
  const { attemptId } = useLocalSearchParams<{ attemptId: string }>();
  const router = useRouter();
  const resultQuery = useQuizResultQuery(String(attemptId ?? ''));

  if (resultQuery.isLoading) {
    return (
      <ScreenContainer>
        <SkeletonCard lines={4} />
      </ScreenContainer>
    );
  }

  if (resultQuery.isError || !resultQuery.data) {
    return (
      <ScreenContainer>
        <ErrorState
          message={resultQuery.error?.message ?? 'Quiz result not found'}
          onRetry={() => void resultQuery.refetch()}
        />
      </ScreenContainer>
    );
  }

  const r = resultQuery.data;

  return (
    <ScreenContainer>
      <View style={styles.rowBetween}>
        <AppText variant="h1">Quiz Results</AppText>
        <Button label="Done" variant="ghost" onPress={() => router.replace('/(tabs)/study')} />
      </View>

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <AppText variant="display" color="accent">
            {r.accuracyPercent}%
          </AppText>
          <Badge label={`${r.totalScore} / ${r.maxScore} pts`} tone="accent" />
        </View>
        <ProgressBar value={r.accuracyPercent} />
        <AppText variant="caption" color="secondary">
          Time: {r.timeTakenSeconds}s • Correct: {r.correctCount} • Incorrect:{' '}
          {r.incorrectCount} • Skipped: {r.skippedCount}
        </AppText>
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3">Topic-Wise Performance</AppText>
        {r.topicPerformance.map((tp, idx) => (
          <View key={idx} style={styles.rowBetween}>
            <AppText variant="body">{tp.topicName}</AppText>
            <AppText variant="caption" color="secondary">
              {tp.correct}/{tp.total} ({tp.accuracyPercent}%)
            </AppText>
          </View>
        ))}
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3">Difficulty-Wise Performance</AppText>
        {r.difficultyPerformance.map((dp) => (
          <View key={dp.difficulty} style={styles.rowBetween}>
            <AppText variant="body">{dp.difficulty}</AppText>
            <AppText variant="caption" color="secondary">
              {dp.correct}/{dp.total} ({dp.accuracyPercent}%)
            </AppText>
          </View>
        ))}
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3">Recommended Next Steps</AppText>
        {r.recommendedNextSteps.map((step, i) => (
          <AppText key={i} variant="body" color="secondary">
            • {step}
          </AppText>
        ))}
      </Card>

      <AppText variant="h2">Question Explanations</AppText>
      {r.answers.map((ans, idx) => (
        <Card key={ans.questionId} style={styles.card}>
          <View style={styles.rowBetween}>
            <AppText variant="h3">Q{idx + 1}</AppText>
            <Badge
              label={ans.skipped ? 'Skipped' : ans.isCorrect ? 'Correct' : 'Incorrect'}
              tone={ans.skipped ? 'neutral' : ans.isCorrect ? 'success' : 'error'}
            />
          </View>
          <AppText variant="body">{ans.feedback}</AppText>
          {ans.aiConfidence !== null ? (
            <AppText variant="caption" color="tertiary">
              AI Grading Confidence: {Math.round(ans.aiConfidence * 100)}%
            </AppText>
          ) : null}
          <AppText variant="caption" color="secondary">
            Explanation: {ans.explanation}
          </AppText>
        </Card>
      ))}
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
