import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import SubjectListScreen from '../src/app/(tabs)/study';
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

describe('StudyFlow Mobile Phase 4 — Academic Management', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('renders empty state when user has no subjects and allows creating one', async () => {
    const apiSpy = jest
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce([]) // initial empty list
      .mockResolvedValueOnce({
        id: '65f000000000000000000001',
        name: 'Calculus II',
        description: '',
        color: '#4F46E5',
        icon: 'book-open',
        category: 'Mathematics',
        targetCompletionDate: null,
        priority: 'medium',
        isArchived: false,
        totalTopics: 0,
        masteredTopics: 0,
        progress: 0,
        createdAt: '2026-12-16T00:00:00.000Z',
        updatedAt: '2026-12-16T00:00:00.000Z',
      })
      .mockResolvedValueOnce([
        {
          id: '65f000000000000000000001',
          name: 'Calculus II',
          description: '',
          color: '#4F46E5',
          icon: 'book-open',
          category: 'Mathematics',
          targetCompletionDate: null,
          priority: 'medium',
          isArchived: false,
          totalTopics: 0,
          masteredTopics: 0,
          progress: 0,
          createdAt: '2026-12-16T00:00:00.000Z',
          updatedAt: '2026-12-16T00:00:00.000Z',
        },
      ]);

    const { getByText, getByTestId } = renderWithQuery(<SubjectListScreen />);

    await waitFor(() => {
      expect(getByText('No subjects yet')).toBeTruthy();
    });

    fireEvent.press(getByTestId('toggle-create-subject'));
    fireEvent.changeText(getByTestId('subject-name-input'), 'Calculus II');
    fireEvent.press(getByTestId('subject-create-submit'));

    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        '/subjects',
        expect.objectContaining({ method: 'POST' }),
      );
      expect(getByText('Calculus II')).toBeTruthy();
    });
  }, 15000);

  it('renders recoverable error state when subject fetch fails', async () => {
    jest
      .spyOn(apiClient, 'apiRequest')
      .mockRejectedValueOnce(new Error('Network unavailable'));

    const { getByText } = renderWithQuery(<SubjectListScreen />);

    await waitFor(() => {
      expect(getByText('Something went wrong')).toBeTruthy();
      expect(getByText('Try Again')).toBeTruthy();
    });
  }, 15000);
});
