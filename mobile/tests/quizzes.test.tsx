import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react-native';
import QuizResultsScreen from '../src/app/(modals)/quiz/results/[attemptId]';
import * as apiClient from '../src/core/api/client';
import { ThemeProvider } from '../src/shared/theme/ThemeProvider';

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({ attemptId: 'att-1' }),
}));

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider>{ui}</ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('StudyFlow Mobile Phase 9 — Quiz & Results', () => {
  it('renders quiz results with topic/difficulty breakdown, AI confidence, and explanations', async () => {
    jest.spyOn(apiClient, 'apiRequest').mockResolvedValueOnce({
      id: 'att-1',
      quizId: 'q-1',
      subjectId: 's-1',
      status: 'submitted',
      submittedAt: '2026-12-16T10:00:00.000Z',
      timeTakenSeconds: 120,
      totalScore: 4,
      maxScore: 5,
      accuracyPercent: 80,
      correctCount: 2,
      incorrectCount: 1,
      skippedCount: 0,
      topicPerformance: [
        { topicId: 't1', topicName: 'Kinematics', correct: 2, total: 3, accuracyPercent: 67 },
      ],
      difficultyPerformance: [
        { difficulty: 'medium', correct: 2, total: 3, accuracyPercent: 67 },
      ],
      answers: [
        {
          questionId: 'q1',
          type: 'short_theory',
          topicId: 't1',
          topicName: 'Kinematics',
          difficulty: 'medium',
          selectedOptionIndices: [],
          textAnswer: 'F = ma',
          skipped: false,
          isCorrect: true,
          pointsEarned: 2,
          maxPoints: 2,
          feedback: 'Accurate Newton second law explanation.',
          missingPoints: [],
          explanation: 'Force equals mass times acceleration.',
          aiConfidence: 0.91,
        },
      ],
      recommendedNextSteps: ['Review weak topics with AI Tutor'],
    });

    const { getByText } = renderWithQuery(<QuizResultsScreen />);

    await waitFor(() => {
      expect(getByText('80%')).toBeTruthy();
      expect(getByText('4 / 5 pts')).toBeTruthy();
      expect(getByText('Kinematics')).toBeTruthy();
      expect(getByText(/AI Grading Confidence: 91%/)).toBeTruthy();
      expect(getByText(/Force equals mass times acceleration/)).toBeTruthy();
    });
  }, 15000);
});
