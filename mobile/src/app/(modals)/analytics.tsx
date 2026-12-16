import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  useAnalyticsOverviewQuery,
  useGenerateWeeklyReportMutation,
  useMissedSessionsQuery,
  useScheduleComebackMutation,
  useWeeklyReportsQuery,
} from '../../features/intelligence/intelligenceApi';
import { spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { ErrorState } from '../../shared/ui/ErrorState';
import { ModalHeader } from '../../shared/ui/ModalHeader';
import { ProgressBar } from '../../shared/ui/ProgressBar';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../shared/ui/Skeleton';

export default function AnalyticsScreen() {
  const router = useRouter();
  const analyticsQuery = useAnalyticsOverviewQuery();
  const missedQuery = useMissedSessionsQuery();
  const reportsQuery = useWeeklyReportsQuery();
  const comebackMutation = useScheduleComebackMutation();
  const generateReport = useGenerateWeeklyReportMutation();

  const latestReport = reportsQuery.data?.[0];

  return (
    <ScreenContainer>
      <ModalHeader
        title="Progress & Insights"
        subtitle="Streaks, study time & weekly AI report"
      />

      {analyticsQuery.isLoading ? (
        <SkeletonCard lines={4} />
      ) : analyticsQuery.isError || !analyticsQuery.data ? (
        <ErrorState
          message={analyticsQuery.error?.message ?? 'Unable to load analytics'}
          onRetry={() => void analyticsQuery.refetch()}
        />
      ) : (
        <>
          <Card style={styles.card}>
            <View style={styles.rowBetween}>
              <AppText variant="h3">Study Streaks</AppText>
              <Badge
                label={`${analyticsQuery.data.streaks.currentStreakDays}d streak`}
                tone="success"
              />
            </View>
            <AppText variant="caption" color="secondary">
              Longest streak: {analyticsQuery.data.streaks.longestStreakDays} days
              • Tasks done: {analyticsQuery.data.completedTasksTotal} •
              Flashcard reviews: {analyticsQuery.data.flashcardReviewsTotal}
            </AppText>
          </Card>

          <Card style={styles.card}>
            <AppText variant="h3">Planned vs. Actual Study Time</AppText>
            <AppText variant="body" color="secondary">
              Actual: {analyticsQuery.data.plannedVsActual.actualMinutesTotal}m /
              Planned: {analyticsQuery.data.plannedVsActual.plannedMinutesTotal}m
            </AppText>
            <AppText variant="caption" color="secondary">
              Quiz improvement delta:{' '}
              {analyticsQuery.data.quizImprovementDelta >= 0 ? '+' : ''}
              {analyticsQuery.data.quizImprovementDelta}%
            </AppText>
          </Card>

          <Card style={styles.card}>
            <AppText variant="h3">AI Recommendations</AppText>
            {analyticsQuery.data.recommendations.map((rec, i) => (
              <AppText key={i} variant="body" color="secondary">
                • {rec}
              </AppText>
            ))}
          </Card>

          {analyticsQuery.data.weakTopics.length > 0 ? (
            <Card style={styles.card}>
              <AppText variant="h3">Weak Topics</AppText>
              {analyticsQuery.data.weakTopics.map((wt) => (
                <View key={wt.topicId} style={styles.topicRow}>
                  <View style={styles.rowBetween}>
                    <AppText variant="bodyMedium">{wt.name}</AppText>
                    <Badge label={`${wt.masteryLevel}% (${wt.band})`} tone="warning" />
                  </View>
                  <ProgressBar value={wt.masteryLevel} height={6} />
                </View>
              ))}
            </Card>
          ) : null}

          {missedQuery.data && missedQuery.data.length > 0 ? (
            <Card style={styles.card}>
              <AppText variant="h3">Gentle Comeback Suggestions</AppText>
              {missedQuery.data.map((m) => (
                <View key={m.blockId} style={styles.topicRow}>
                  <AppText variant="bodyMedium">
                    {m.comebackSuggestion.title} (
                    {m.comebackSuggestion.suggestedMinutes}m)
                  </AppText>
                  <AppText variant="caption" color="secondary">
                    {m.comebackSuggestion.supportiveMessage}
                  </AppText>
                  <Button
                    label="Schedule Comeback"
                    variant="secondary"
                    onPress={() => void comebackMutation.mutateAsync(m.blockId)}
                    loading={comebackMutation.isPending}
                  />
                </View>
              ))}
            </Card>
          ) : null}

          <Card style={styles.card}>
            <View style={styles.rowBetween}>
              <AppText variant="h3">Weekly AI Report</AppText>
              <Button
                label="Generate"
                variant="secondary"
                onPress={() => void generateReport.mutateAsync()}
                loading={generateReport.isPending}
                testID="generate-weekly-report-button"
              />
            </View>
            {latestReport ? (
              <>
                <AppText variant="bodyMedium" color="accent">
                  {latestReport.headline}
                </AppText>
                <AppText variant="caption" color="secondary">
                  Week of {latestReport.weekStartDate} •{' '}
                  {latestReport.studyMinutes}m studied • Avg Quiz:{' '}
                  {latestReport.averageQuizAccuracy}%
                </AppText>
                {latestReport.nextWeekPriorities.map((p, idx) => (
                  <AppText key={idx} variant="caption" color="secondary">
                    • {p}
                  </AppText>
                ))}
              </>
            ) : (
              <AppText variant="caption" color="secondary">
                No weekly report generated yet.
              </AppText>
            )}
          </Card>
        </>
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
  topicRow: { gap: spacing.xs },
});
