import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import DashboardScreen from '../src/app/(tabs)/index';
import PlannerScreen from '../src/app/(tabs)/plan';
import * as apiClient from '../src/core/api/client';
import { ThemeProvider } from '../src/shared/theme/ThemeProvider';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  Link: ({ children }: { children: React.ReactNode }) => children,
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

describe('StudyFlow Mobile Phase 5 — Dashboard & Planner', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('renders Dashboard with real backend summary data', async () => {
    jest.spyOn(apiClient, 'apiRequest').mockResolvedValueOnce({
      date: '2026-12-16',
      userName: 'Aarav',
      todayStudyDurationMinutes: 45,
      todayProgressPercent: 38,
      plannedVsCompletedTasks: {
        plannedBlocks: 2,
        completedBlocks: 1,
        completedTasksToday: 1,
        pendingTasksTotal: 3,
      },
      activeTimer: null,
      dailyGoalProgress: {
        targetMinutes: 120,
        completedMinutes: 45,
        targetTasks: 3,
        completedTasks: 1,
      },
      weeklyProgress: {
        weekStart: '2026-12-14',
        targetMinutes: 600,
        completedMinutes: 180,
        progressPercent: 30,
      },
      subjectProgress: [
        { id: 's1', name: 'Linear Algebra', color: '#4F46E5', totalTopics: 4, progress: 50 },
      ],
      upcomingDeadlines: [
        { id: 't1', title: 'Eigenvalues worksheet', priority: 'high', dueDate: '2026-12-18T00:00:00.000Z' },
      ],
      nextRecommendedAction: {
        type: 'start_block',
        title: 'Start: Practice Problems',
        subtitle: '30m planned block',
        targetRoute: '/(tabs)/plan',
      },
      weeklyConsistency: [
        { date: '2026-12-14', minutesStudied: 60, goalMet: false },
        { date: '2026-12-15', minutesStudied: 75, goalMet: false },
        { date: '2026-12-16', minutesStudied: 45, goalMet: false },
      ],
    });

    const { getByText } = renderWithQuery(<DashboardScreen />);

    await waitFor(() => {
      expect(getByText('Hi, Aarav')).toBeTruthy();
      expect(getByText('Linear Algebra')).toBeTruthy();
      expect(getByText('Eigenvalues worksheet')).toBeTruthy();
      expect(getByText('Start: Practice Problems')).toBeTruthy();
    });
  }, 15000);

  it('renders Daily Planner conflicts and triggers Auto-Plan Day', async () => {
    const apiSpy = jest
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValue({
        date: '2026-12-16',
        dailyTargetMinutes: 120,
        plannedMinutes: 60,
        availableMinutes: 60,
        blocks: [],
        unfinishedTasks: [],
        conflicts: [
          {
            blockAId: 'b1',
            blockATitle: 'Math',
            blockBId: 'b2',
            blockBTitle: 'Physics',
            overlapMinutes: 15,
          },
        ],
      });

    const { getByText, getByTestId } = renderWithQuery(<PlannerScreen />);

    await waitFor(() => {
      expect(getByText('Schedule Conflicts (1)')).toBeTruthy();
    });

    fireEvent.press(getByTestId('auto-plan-day-button'));
    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        '/planner/daily/generate',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  }, 15000);

  it('toggles MonthCalendarStrip and triggers AI Plan Day & AI Plan Entire Week', async () => {
    const apiSpy = jest
      .spyOn(apiClient, 'apiRequest')
      .mockImplementation(async (path: string) => {
        if (path.startsWith('/subjects')) {
          return [];
        }
        if (path.startsWith('/planner/weekly')) {
          return {
            weekStart: '2026-12-14',
            weeklyGoal: null,
            plannedSessionsCount: 4,
            plannedTotalMinutes: 180,
            completedTasksCount: 2,
            subjectDistribution: [
              { subjectId: 's1', name: 'Algorithms', color: '#4F46E5', minutes: 120 },
            ],
            workloadDistribution: [
              { date: '2026-12-14', plannedMinutes: 60 },
              { date: '2026-12-15', plannedMinutes: 120 },
            ],
            upcomingDeadlines: [],
          };
        }
        return {
          date: '2026-12-16',
          dailyTargetMinutes: 120,
          plannedMinutes: 60,
          completedMinutes: 30,
          completionPercent: 50,
          availableMinutes: 60,
          blocks: [],
          unfinishedTasks: [],
          conflicts: [],
          googleEvents: [],
        };
      });

    const { getByText, getByTestId } = renderWithQuery(<PlannerScreen />);

    await waitFor(() => {
      expect(getByTestId('toggle-month-calendar')).toBeTruthy();
      expect(getByTestId('ai-plan-day-button')).toBeTruthy();
    });

    fireEvent.press(getByTestId('toggle-month-calendar'));
    fireEvent.press(getByTestId('ai-plan-day-button'));

    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        '/planner/daily/generate-ai',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    fireEvent.press(getByText('Weekly Planner'));
    await waitFor(() => {
      expect(getByTestId('ai-plan-week-button')).toBeTruthy();
    });

    fireEvent.press(getByTestId('ai-plan-week-button'));
    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        '/planner/weekly/generate-ai',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  }, 15000);

  it('opens Add and Edit modals to create and update study blocks', async () => {
    const apiSpy = jest
      .spyOn(apiClient, 'apiRequest')
      .mockImplementation(async (path: string) => {
        if (path.startsWith('/subjects')) {
          return [{ id: 's1', name: 'Algorithms', color: '#4F46E5' }];
        }
        if (path.startsWith('/planner/weekly')) {
          return {
            weekStart: '2026-12-14',
            weeklyGoal: null,
            plannedSessionsCount: 1,
            plannedTotalMinutes: 45,
            completedTasksCount: 0,
            subjectDistribution: [],
            workloadDistribution: [],
            upcomingDeadlines: [],
          };
        }
        return {
          date: '2026-12-16',
          dailyTargetMinutes: 120,
          plannedMinutes: 45,
          completedMinutes: 0,
          completionPercent: 0,
          availableMinutes: 75,
          blocks: [
            {
              id: 'b1',
              date: '2026-12-16',
              taskId: null,
              subjectId: 's1',
              topicId: null,
              title: 'Dynamic Programming',
              startTime: '2026-12-16T09:00:00.000Z',
              endTime: '2026-12-16T09:45:00.000Z',
              estimatedMinutes: 45,
              orderIndex: 0,
              status: 'scheduled',
              source: 'manual',
            },
          ],
          unfinishedTasks: [],
          conflicts: [],
          googleEvents: [],
        };
      });

    const { getByTestId } = renderWithQuery(<PlannerScreen />);

    await waitFor(() => {
      expect(getByTestId('open-add-block-modal')).toBeTruthy();
      expect(getByTestId('edit-block-b1')).toBeTruthy();
    });

    // Open Add Modal and create a block
    fireEvent.press(getByTestId('open-add-block-modal'));
    await waitFor(() => {
      expect(getByTestId('planner-block-modal')).toBeTruthy();
    });
    fireEvent.changeText(getByTestId('block-title-input'), 'Graph Theory');
    fireEvent.press(getByTestId('save-block-button'));

    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        '/planner/blocks',
        expect.objectContaining({
          method: 'POST',
          body: expect.objectContaining({ title: 'Graph Theory' }),
        }),
      );
    });

    // Open Edit Modal and update block b1
    fireEvent.press(getByTestId('edit-block-b1'));
    await waitFor(() => {
      expect(getByTestId('planner-block-modal')).toBeTruthy();
    });
    fireEvent.changeText(getByTestId('block-title-input'), 'DP Revision');
    fireEvent.press(getByTestId('save-block-button'));

    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        '/planner/blocks/b1',
        expect.objectContaining({
          method: 'PATCH',
          body: expect.objectContaining({ title: 'DP Revision' }),
        }),
      );
    });
  }, 15000);
});
