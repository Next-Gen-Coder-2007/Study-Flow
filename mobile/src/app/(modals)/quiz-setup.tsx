import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import {
  QuestionType,
  QuizDifficulty,
  QuizMode,
  useGenerateQuizMutation,
  useStartQuizAttemptMutation,
} from '../../features/quizzes/quizzesApi';
import {
  useSubjectsQuery,
  useTopicsQuery,
} from '../../features/subjects/subjectsApi';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Input } from '../../shared/ui/Input';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';

const MODES: QuizMode[] = ['practice', 'examination', 'adaptive', 'revision'];
const DIFFICULTIES: QuizDifficulty[] = ['easy', 'medium', 'hard', 'mixed', 'adaptive'];
const QUESTION_TYPES: Array<{ key: QuestionType; label: string }> = [
  { key: 'single_mcq', label: 'MCQ' },
  { key: 'multi_mcq', label: 'Multi-MCQ' },
  { key: 'true_false', label: 'True/False' },
  { key: 'fill_blank', label: 'Fill Blank' },
  { key: 'short_theory', label: 'Short Theory' },
  { key: 'numerical', label: 'Numerical' },
  { key: 'programming', label: 'Code' },
  { key: 'debugging', label: 'Debug' },
  { key: 'case_study', label: 'Case Study' },
];

export default function QuizSetupScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const subjectsQuery = useSubjectsQuery({});

  const [subjectId, setSubjectId] = useState('');
  const activeSubjectId = subjectId || subjectsQuery.data?.[0]?.id || '';
  const topicsQuery = useTopicsQuery({ subjectId: activeSubjectId || undefined });

  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>([]);
  const [count, setCount] = useState('5');
  const [mode, setMode] = useState<QuizMode>('practice');
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('mixed');
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>([
    'single_mcq',
    'short_theory',
    'numerical',
  ]);
  const [timed, setTimed] = useState(false);
  const [timeLimit, setTimeLimit] = useState('15');
  const [customInstructions, setCustomInstructions] = useState('');
  const [error, setError] = useState<string | null>(null);

  const generateQuiz = useGenerateQuizMutation();
  const startAttempt = useStartQuizAttemptMutation();

  function toggleType(t: QuestionType) {
    setSelectedTypes((prev) =>
      prev.includes(t)
        ? prev.length > 1
          ? prev.filter((x) => x !== t)
          : prev
        : [...prev, t],
    );
  }

  async function handleGenerate() {
    setError(null);
    if (!activeSubjectId) {
      setError('Create a subject first.');
      return;
    }
    try {
      const quiz = await generateQuiz.mutateAsync({
        subjectId: activeSubjectId,
        topicIds: selectedTopicIds,
        count: Math.max(1, Math.min(30, Number.parseInt(count, 10) || 5)),
        difficulty,
        questionTypes: selectedTypes,
        timed,
        timeLimitMinutes: timed ? Number.parseInt(timeLimit, 10) || 15 : null,
        mode,
        customInstructions: customInstructions.trim() || undefined,
      });
      const attempt = await startAttempt.mutateAsync(quiz.id);
      router.replace(`/quiz/${quiz.id}?attemptId=${attempt.attemptId}` as never);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate quiz');
    }
  }

  return (
    <ScreenContainer>
      <View style={styles.rowBetween}>
        <Button label="Back" variant="ghost" onPress={() => router.back()} />
        <AppText variant="h2">Configure Quiz</AppText>
        <View style={{ width: 60 }} />
      </View>

      {!subjectsQuery.data || subjectsQuery.data.length === 0 ? (
        <EmptyState
          title="No subjects available"
          message="Create a subject first before generating a quiz."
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
              const active = activeSubjectId === s.id;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => {
                    setSubjectId(s.id);
                    setSelectedTopicIds([]);
                  }}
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

          {topicsQuery.data && topicsQuery.data.length > 0 ? (
            <>
              <AppText variant="label" color="secondary">
                Topics (optional)
              </AppText>
              <View style={styles.chipRow}>
                {topicsQuery.data.map((t) => {
                  const active = selectedTopicIds.includes(t.id);
                  return (
                    <Pressable
                      key={t.id}
                      onPress={() =>
                        setSelectedTopicIds((prev) =>
                          prev.includes(t.id)
                            ? prev.filter((x) => x !== t.id)
                            : [...prev, t.id],
                        )
                      }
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
                        {t.name}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          <AppText variant="label" color="secondary">
            Mode
          </AppText>
          <View style={styles.chipRow}>
            {MODES.map((m) => {
              const active = mode === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setMode(m)}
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
                    {m}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <AppText variant="label" color="secondary">
            Difficulty
          </AppText>
          <View style={styles.chipRow}>
            {DIFFICULTIES.map((d) => {
              const active = difficulty === d;
              return (
                <Pressable
                  key={d}
                  onPress={() => setDifficulty(d)}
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
                    {d}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <AppText variant="label" color="secondary">
            Question Formats
          </AppText>
          <View style={styles.chipRow}>
            {QUESTION_TYPES.map((qt) => {
              const active = selectedTypes.includes(qt.key);
              return (
                <Pressable
                  key={qt.key}
                  onPress={() => toggleType(qt.key)}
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
                    {qt.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <Input
            label="Number of Questions"
            value={count}
            onChangeText={setCount}
            keyboardType="number-pad"
          />

          <View style={styles.rowBetween}>
            <AppText variant="body">Timed Quiz</AppText>
            <Switch value={timed} onValueChange={setTimed} />
          </View>

          {timed ? (
            <Input
              label="Time Limit (minutes)"
              value={timeLimit}
              onChangeText={setTimeLimit}
              keyboardType="number-pad"
            />
          ) : null}

          <Input
            label="Custom Instructions (optional)"
            value={customInstructions}
            onChangeText={setCustomInstructions}
            placeholder="e.g., Focus on edge cases and derivations"
          />

          <Button
            label="Generate & Start Quiz"
            onPress={handleGenerate}
            loading={generateQuiz.isPending || startAttempt.isPending}
            testID="generate-quiz-button"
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
