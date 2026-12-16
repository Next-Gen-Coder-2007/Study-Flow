import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  GoalPeriodType,
  useGoalsQuery,
  useUpsertGoalMutation,
} from '../../features/goals/goalsApi';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { ErrorState } from '../../shared/ui/ErrorState';
import { Input } from '../../shared/ui/Input';
import { ModalHeader } from '../../shared/ui/ModalHeader';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../shared/ui/Skeleton';

export default function GoalsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [periodType, setPeriodType] = useState<GoalPeriodType>('daily');

  const todayStr = new Date().toISOString().slice(0, 10);
  const goalsQuery = useGoalsQuery(periodType);
  const upsertGoal = useUpsertGoalMutation();

  const existing = goalsQuery.data?.[0];

  const [studyMinutes, setStudyMinutes] = useState('120');
  const [tasksTarget, setTasksTarget] = useState('3');
  const [topicsTarget, setTopicsTarget] = useState('5');
  const [problemsTarget, setProblemsTarget] = useState('20');
  const [objective, setObjective] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setStudyMinutes(String(existing.studyDurationTargetMinutes));
      setTasksTarget(String(existing.taskCompletionTarget));
      setTopicsTarget(String(existing.topicsToCompleteTarget));
      setProblemsTarget(String(existing.problemsToSolveTarget));
      setObjective(existing.personalObjectives[0] ?? '');
    }
  }, [existing]);

  async function handleSave() {
    setSavedMsg(null);
    await upsertGoal.mutateAsync({
      periodType,
      periodStart: existing?.periodStart ?? todayStr,
      studyDurationTargetMinutes: Number.parseInt(studyMinutes, 10) || 120,
      taskCompletionTarget: Number.parseInt(tasksTarget, 10) || 3,
      topicsToCompleteTarget: Number.parseInt(topicsTarget, 10) || 5,
      problemsToSolveTarget: Number.parseInt(problemsTarget, 10) || 20,
      personalObjectives: objective.trim() ? [objective.trim()] : [],
    });
    setSavedMsg(`${periodType === 'daily' ? 'Daily' : 'Weekly'} goal saved.`);
  }

  return (
    <ScreenContainer>
      <ModalHeader
        title="Study Goals"
        subtitle="Set your daily & weekly targets"
      />

      <View style={styles.tabRow}>
        {(['daily', 'weekly'] as const).map((pt) => {
          const active = periodType === pt;
          return (
            <Pressable
              key={pt}
              onPress={() => setPeriodType(pt)}
              style={[
                styles.tab,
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
              <AppText variant="bodyMedium" color={active ? 'accent' : 'secondary'}>
                {pt === 'daily' ? 'Daily Goal' : 'Weekly Goal'}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {goalsQuery.isLoading ? (
        <SkeletonCard />
      ) : goalsQuery.isError ? (
        <ErrorState
          message={goalsQuery.error.message}
          onRetry={() => void goalsQuery.refetch()}
        />
      ) : (
        <Card style={styles.card}>
          {savedMsg ? (
            <AppText variant="caption" color="accent">
              {savedMsg}
            </AppText>
          ) : null}

          <Input
            label="Study Duration Target (minutes)"
            value={studyMinutes}
            onChangeText={setStudyMinutes}
            keyboardType="number-pad"
          />

          {periodType === 'daily' ? (
            <Input
              label="Task Completion Target"
              value={tasksTarget}
              onChangeText={setTasksTarget}
              keyboardType="number-pad"
            />
          ) : (
            <>
              <Input
                label="Topics to Complete Target"
                value={topicsTarget}
                onChangeText={setTopicsTarget}
                keyboardType="number-pad"
              />
              <Input
                label="Problems to Solve Target"
                value={problemsTarget}
                onChangeText={setProblemsTarget}
                keyboardType="number-pad"
              />
            </>
          )}

          <Input
            label="Personal Objective"
            value={objective}
            onChangeText={setObjective}
            placeholder="e.g., Complete all Calculus derivatives exercises"
          />

          <Button
            label="Save Goal"
            onPress={handleSave}
            loading={upsertGoal.isPending}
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
  tabRow: { flexDirection: 'row', gap: spacing.sm },
  tab: {
    flex: 1,
    minHeight: 44,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { gap: spacing.md },
});
