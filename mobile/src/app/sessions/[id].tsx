import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSessionSummaryQuery } from '../../features/timer/timerApi';
import { spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { ErrorState } from '../../shared/ui/ErrorState';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../shared/ui/Skeleton';

export default function SessionSummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const summaryQuery = useSessionSummaryQuery(String(id ?? ''));

  if (summaryQuery.isLoading) {
    return (
      <ScreenContainer>
        <SkeletonCard />
      </ScreenContainer>
    );
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    return (
      <ScreenContainer>
        <ErrorState
          message={summaryQuery.error?.message ?? 'Session not found'}
          onRetry={() => void summaryQuery.refetch()}
        />
      </ScreenContainer>
    );
  }

  const s = summaryQuery.data;

  return (
    <ScreenContainer>
      <Button label="Done" variant="ghost" onPress={() => router.back()} />

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <AppText variant="h1">Session Summary</AppText>
          <Badge
            label={s.status}
            tone={s.status === 'completed' ? 'success' : 'neutral'}
          />
        </View>
        <AppText variant="body" color="secondary">
          Mode: {s.mode.replace('_', ' ')}
        </AppText>
        <AppText variant="body">
          Actual Focus Time: {s.durationMinutes} minutes
        </AppText>
        <AppText variant="body" color="secondary">
          Break Time: {s.breakDurationMinutes} minutes
        </AppText>
        <AppText variant="body" color="secondary">
          Interruptions Logged: {s.interruptionsCount}
        </AppText>
        {s.notes ? (
          <AppText variant="body" color="secondary">
            Notes: {s.notes}
          </AppText>
        ) : null}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
