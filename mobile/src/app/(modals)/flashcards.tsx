import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  SrsRating,
  useCreateFlashcardMutation,
  useDueFlashcardsQuery,
  useReviewFlashcardMutation,
} from '../../features/intelligence/intelligenceApi';
import { spacing } from '../../shared/theme/tokens';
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

export default function FlashcardsScreen() {
  const router = useRouter();
  const dueQuery = useDueFlashcardsQuery();
  const createCard = useCreateFlashcardMutation();
  const reviewCard = useReviewFlashcardMutation();

  const [flipped, setFlipped] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');

  const currentCard = dueQuery.data?.[0];

  async function handleRate(rating: SrsRating) {
    if (!currentCard) return;
    await reviewCard.mutateAsync({
      id: currentCard.id,
      rating,
      idempotencyKey: `srs-${currentCard.id}-${Date.now()}`,
    });
    setFlipped(false);
  }

  async function handleAdd() {
    if (!front.trim() || !back.trim()) return;
    await createCard.mutateAsync({ front: front.trim(), back: back.trim() });
    setFront('');
    setBack('');
    setShowAdd(false);
  }

  return (
    <ScreenContainer>
      <ModalHeader
        title="Flashcards"
        subtitle="Tap to flip, rate to schedule"
        rightElement={
          <Button
            label={showAdd ? 'Close' : 'Add'}
            onPress={() => setShowAdd((v) => !v)}
          />
        }
      />

      {showAdd ? (
        <Card style={styles.card}>
          <Input
            label="Front (Prompt)"
            value={front}
            onChangeText={setFront}
            placeholder="e.g., What is Bayes' Theorem?"
          />
          <Input
            label="Back (Answer)"
            value={back}
            onChangeText={setBack}
            multiline
            placeholder="P(A|B) = P(B|A)P(A) / P(B)"
          />
          <Button
            label="Save Flashcard"
            onPress={handleAdd}
            loading={createCard.isPending}
          />
        </Card>
      ) : null}

      {dueQuery.isLoading ? (
        <SkeletonCard />
      ) : dueQuery.isError ? (
        <ErrorState
          message={dueQuery.error.message}
          onRetry={() => void dueQuery.refetch()}
        />
      ) : !currentCard ? (
        <EmptyState
          title="All caught up!"
          message="No flashcards are due right now. Add new cards or check back later."
          actionLabel="Add Flashcard"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        <Card style={styles.card}>
          <View style={styles.rowBetween}>
            <Badge label={`${dueQuery.data?.length ?? 0} due`} tone="accent" />
            <Badge
              label={`Interval: ${currentCard.srsState.intervalDays}d`}
              tone="neutral"
            />
          </View>

          <AppText variant="h2">{currentCard.front}</AppText>

          {flipped ? (
            <>
              <AppText variant="body" color="secondary">
                {currentCard.back}
              </AppText>
              <View style={styles.rateRow}>
                {(['again', 'hard', 'good', 'easy'] as const).map((r) => (
                  <Button
                    key={r}
                    label={r.toUpperCase()}
                    variant={r === 'again' ? 'destructive' : 'secondary'}
                    onPress={() => void handleRate(r)}
                    style={styles.flexBtn}
                  />
                ))}
              </View>
            </>
          ) : (
            <Button
              label="Show Answer"
              onPress={() => setFlipped(true)}
            />
          )}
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
  rateRow: { flexDirection: 'row', gap: spacing.xs },
  flexBtn: { flex: 1 },
});
