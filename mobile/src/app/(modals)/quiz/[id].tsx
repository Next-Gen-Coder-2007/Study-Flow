import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  EvaluatedAnswerDTO,
  useCheckPracticeQuestionMutation,
  useQuizQuery,
  useSubmitAttemptMutation,
} from '../../../features/quizzes/quizzesApi';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../../shared/theme/tokens';
import { AppText } from '../../../shared/ui/AppText';
import { Badge } from '../../../shared/ui/Badge';
import { Button } from '../../../shared/ui/Button';
import { Card } from '../../../shared/ui/Card';
import { ErrorState } from '../../../shared/ui/ErrorState';
import { Input } from '../../../shared/ui/Input';
import { ScreenContainer } from '../../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../../shared/ui/Skeleton';

export default function QuizRunnerScreen() {
  const { id, attemptId } = useLocalSearchParams<{
    id: string;
    attemptId?: string;
  }>();
  const quizId = String(id ?? '');
  const activeAttemptId = String(attemptId ?? '');
  const router = useRouter();
  const { colors } = useTheme();

  const quizQuery = useQuizQuery(quizId);
  const checkPractice = useCheckPracticeQuestionMutation(quizId);
  const submitAttempt = useSubmitAttemptMutation(activeAttemptId);

  const [index, setIndex] = useState(0);
  const [startedAtMs] = useState(() => Date.now());
  const [selectedMap, setSelectedMap] = useState<Record<string, number[]>>({});
  const [textMap, setTextMap] = useState<Record<string, string>>({});
  const [showHint, setShowHint] = useState(false);
  const [practiceFeedback, setPracticeFeedback] =
    useState<EvaluatedAnswerDTO | null>(null);

  if (quizQuery.isLoading) {
    return (
      <ScreenContainer>
        <SkeletonCard lines={4} />
      </ScreenContainer>
    );
  }

  if (quizQuery.isError || !quizQuery.data) {
    return (
      <ScreenContainer>
        <ErrorState
          message={quizQuery.error?.message ?? 'Quiz not found'}
          onRetry={() => void quizQuery.refetch()}
        />
      </ScreenContainer>
    );
  }

  const quiz = quizQuery.data;
  const q = quiz.questions[index];
  if (!q) return null;

  const isChoice =
    q.type === 'single_mcq' ||
    q.type === 'multi_mcq' ||
    q.type === 'true_false';
  const currentSelected = selectedMap[q.questionId] ?? [];
  const currentText = textMap[q.questionId] ?? '';

  function toggleOption(optIdx: number) {
    setPracticeFeedback(null);
    if (q!.type === 'multi_mcq') {
      const exists = currentSelected.includes(optIdx);
      setSelectedMap((prev) => ({
        ...prev,
        [q!.questionId]: exists
          ? currentSelected.filter((i) => i !== optIdx)
          : [...currentSelected, optIdx],
      }));
    } else {
      setSelectedMap((prev) => ({ ...prev, [q!.questionId]: [optIdx] }));
    }
  }

  async function handleCheckPractice() {
    const res = await checkPractice.mutateAsync({
      questionId: q!.questionId,
      selectedOptionIndices: isChoice ? currentSelected : undefined,
      textAnswer: !isChoice ? currentText : undefined,
    });
    setPracticeFeedback(res);
  }

  async function handleSubmitAll() {
    const answers = quiz.questions.map((item) => {
      const choice =
        item.type === 'single_mcq' ||
        item.type === 'multi_mcq' ||
        item.type === 'true_false';
      const sel = selectedMap[item.questionId] ?? [];
      const txt = textMap[item.questionId] ?? '';
      const skipped = choice ? sel.length === 0 : txt.trim().length === 0;
      return {
        questionId: item.questionId,
        selectedOptionIndices: choice ? sel : [],
        textAnswer: !choice ? txt : '',
        skipped,
      };
    });

    const elapsedSec = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));
    const result = await submitAttempt.mutateAsync({
      timeTakenSeconds: elapsedSec,
      answers,
    });
    router.replace(`/(modals)/quiz/results/${result.id}` as never);
  }

  return (
    <ScreenContainer>
      <View style={styles.rowBetween}>
        <AppText variant="caption" color="secondary">
          Question {index + 1} of {quiz.questions.length}
        </AppText>
        <Badge label={`${quiz.mode.toUpperCase()} • ${q.difficulty}`} tone="accent" />
      </View>

      <Card style={styles.card}>
        <AppText variant="label" color="secondary">
          {q.topicName} • {q.type.replace('_', ' ')} ({q.maxPoints} pts)
        </AppText>
        <AppText variant="h2">{q.prompt}</AppText>

        {isChoice ? (
          <View style={styles.optionsList}>
            {q.options.map((opt, optIdx) => {
              const chosen = currentSelected.includes(optIdx);
              return (
                <Pressable
                  key={optIdx}
                  onPress={() => toggleOption(optIdx)}
                  style={[
                    styles.optionBtn,
                    {
                      backgroundColor: chosen
                        ? colors.accentPrimaryMuted
                        : colors.bgMuted,
                      borderColor: chosen
                        ? colors.accentPrimary
                        : colors.borderSubtle,
                    },
                  ]}
                >
                  <AppText
                    variant="body"
                    color={chosen ? 'accent' : 'primary'}
                  >
                    {opt}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Input
            label={
              q.type === 'numerical'
                ? `Answer${q.unit ? ` (unit: ${q.unit})` : ''}`
                : q.type === 'programming' || q.type === 'debugging'
                  ? `Code (${q.language})`
                  : 'Your Answer'
            }
            value={currentText}
            onChangeText={(val) => {
              setPracticeFeedback(null);
              setTextMap((prev) => ({ ...prev, [q.questionId]: val }));
            }}
            multiline={q.type !== 'numerical' && q.type !== 'fill_blank'}
            placeholder={
              q.starterCode || 'Type your answer here...'
            }
          />
        )}

        {quiz.mode !== 'examination' && q.hint ? (
          <Button
            label={showHint ? 'Hide Hint' : 'Show Hint'}
            variant="ghost"
            onPress={() => setShowHint((v) => !v)}
          />
        ) : null}

        {showHint && q.hint ? (
          <AppText variant="caption" color="secondary">
            Hint: {q.hint}
          </AppText>
        ) : null}

        {quiz.mode !== 'examination' ? (
          <Button
            label="Check Answer"
            variant="secondary"
            onPress={handleCheckPractice}
            loading={checkPractice.isPending}
          />
        ) : null}

        {practiceFeedback ? (
          <Card style={styles.feedbackCard}>
            <Badge
              label={practiceFeedback.isCorrect ? 'Correct' : 'Needs Review'}
              tone={practiceFeedback.isCorrect ? 'success' : 'error'}
            />
            <AppText variant="body">{practiceFeedback.feedback}</AppText>
            <AppText variant="caption" color="secondary">
              {practiceFeedback.explanation}
            </AppText>
          </Card>
        ) : null}
      </Card>

      <View style={styles.navRow}>
        <Button
          label="Previous"
          variant="ghost"
          disabled={index === 0}
          onPress={() => {
            setShowHint(false);
            setPracticeFeedback(null);
            setIndex((i) => Math.max(0, i - 1));
          }}
        />
        {index < quiz.questions.length - 1 ? (
          <Button
            label="Next"
            onPress={() => {
              setShowHint(false);
              setPracticeFeedback(null);
              setIndex((i) => i + 1);
            }}
          />
        ) : (
          <Button
            label="Submit Quiz"
            onPress={handleSubmitAll}
            loading={submitAttempt.isPending}
            testID="submit-quiz-button"
          />
        )}
      </View>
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
  optionsList: { gap: spacing.sm },
  optionBtn: {
    minHeight: 48,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    justifyContent: 'center',
  },
  feedbackCard: { gap: spacing.xs },
  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
