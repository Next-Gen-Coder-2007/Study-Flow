import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react-native';
import AnalyticsScreen from '../src/app/(modals)/analytics';
import * as apiClient from '../src/core/api/client';
import { ThemeProvider } from '../src/shared/theme/ThemeProvider';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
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

describe('StudyFlow Mobile Phase 10 — Learning Intelligence & Analytics', () => {
  it('renders streaks, planned vs actual time, weak topics, recommendations, and weekly report', async () => {
    jest
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce({
        streaks: { currentStreakDays: 4, longestStreakDays: 7, dailyGoalMinutes: 120 },
        plannedVsActual: { plannedMinutesTotal: 300, actualMinutesTotal: 240 },
        completedTasksTotal: 8,
        flashcardReviewsTotal: 15,
        quizTrend: [],
        quizImprovementDelta: 12,
        subjectPerformance: [],
        weakTopics: [
          {
            topicId: 't1',
            name: 'Entropy',
            masteryLevel: 35,
            band: 'Needs Attention',
            status: 'learning',
          },
        ],
        recommendations: ['Focus your next revision quiz on "Entropy".'],
      })
      .mockResolvedValueOnce([]) // missed sessions
      .mockResolvedValueOnce([
        {
          id: 'rep-1',
          weekStartDate: '2026-12-14',
          studyMinutes: 240,
          completedTasksCount: 8,
          subjectsCovered: ['Thermodynamics'],
          averageQuizAccuracy: 78,
          strongTopics: [],
          weakTopics: ['Entropy'],
          improvementTrend: '+12% across 2 quizzes',
          headline: '240 minutes of focused study this week.',
          insights: [],
          nextWeekPriorities: ['Revise Entropy'],
          createdAt: '2026-12-16T00:00:00.000Z',
        },
      ]);

    const { getByText } = renderWithQuery(<AnalyticsScreen />);

    await waitFor(() => {
      expect(getByText('4d streak')).toBeTruthy();
      expect(getByText(/Actual: 240m \/ Planned: 300m/)).toBeTruthy();
      expect(getByText('Entropy')).toBeTruthy();
      expect(getByText(/240 minutes of focused study this week/)).toBeTruthy();
    });
  }, 15000);
});
