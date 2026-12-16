import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import TutorScreen from '../src/app/(tabs)/tutor';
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

describe('StudyFlow Mobile Phase 8 — AI Study Tutor', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('renders structured tutor explanation, steps, common mistakes, and verified citations', async () => {
    jest
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce([]) // subjects
      .mockResolvedValueOnce([
        {
          id: 'conv-1',
          subjectId: null,
          topicId: null,
          title: 'Eigenvalues',
          mode: 'socratic',
          lastMessageAt: '2026-12-16T10:00:00.000Z',
          createdAt: '2026-12-16T10:00:00.000Z',
        },
      ])
      .mockResolvedValueOnce({
        conversation: {
          id: 'conv-1',
          title: 'Eigenvalues',
          mode: 'socratic',
        },
        messages: [
          {
            id: 'm1',
            conversationId: 'conv-1',
            role: 'assistant',
            content: 'Let us solve det(A - lambda I) = 0 together.',
            structured: {
              summary: 'Characteristic equation',
              steps: ['Subtract lambda from diagonal entries'],
              commonMistakes: ['Subtracting lambda from off-diagonal entries'],
              followUpQuestions: ['What is the trace of A?'],
              uncertain: false,
            },
            citations: [
              {
                noteId: 'n1',
                noteTitle: 'Linear Algebra Notes',
                pageNumber: 1,
                snippet: 'det(A - lambda I) = 0',
              },
            ],
            createdAt: '2026-12-16T10:00:01.000Z',
          },
        ],
      });

    const { getByText } = renderWithQuery(<TutorScreen />);

    await waitFor(() => {
      expect(getByText(/det\(A - lambda I\) = 0/)).toBeTruthy();
      expect(getByText(/Subtract lambda from diagonal entries/)).toBeTruthy();
      expect(getByText(/Linear Algebra Notes, p\. 1/)).toBeTruthy();
      expect(getByText('What is the trace of A?')).toBeTruthy();
    });
  }, 15000);

  it('renders Markdown headings, formulas, code blocks, and switches chat history via modal', async () => {
    jest
      .spyOn(apiClient, 'apiRequest')
      .mockImplementation(async (path: string) => {
        if (path.startsWith('/subjects')) return [];
        if (path === '/tutor/conversations') {
          return [
            {
              id: 'conv-1',
              subjectId: null,
              topicId: null,
              title: 'Quadratic Formula',
              mode: 'intermediate',
              lastMessageAt: '2026-12-16T10:00:00.000Z',
              createdAt: '2026-12-16T10:00:00.000Z',
            },
            {
              id: 'conv-2',
              subjectId: null,
              topicId: null,
              title: 'Binary Search',
              mode: 'advanced',
              lastMessageAt: '2026-12-15T09:00:00.000Z',
              createdAt: '2026-12-15T09:00:00.000Z',
            },
          ];
        }
        if (path === '/tutor/conversations/conv-2/messages') {
          return {
            conversation: {
              id: 'conv-2',
              title: 'Binary Search',
              mode: 'advanced',
            },
            messages: [
              {
                id: 'm2',
                conversationId: 'conv-2',
                role: 'assistant',
                content:
                  '## Binary Search\n```mermaid\nflowchart TD\nA[Pick Mid] --> B{Target Found?}\nB -->|Yes| C[Return Index]\n```\n| Case | Time |\n| --- | --- |\n| Worst | O(log n) |\n```ts\nconst mid = (l + r) >> 1;\n```',
                structured: null,
                citations: [],
                createdAt: '2026-12-15T09:00:01.000Z',
              },
            ],
          };
        }
        return {
          conversation: {
            id: 'conv-1',
            title: 'Quadratic Formula',
            mode: 'intermediate',
          },
          messages: [
            {
              id: 'm1',
              conversationId: 'conv-1',
              role: 'assistant',
              content:
                '## Formula\n$$\nx = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\n$$',
              structured: null,
              citations: [],
              createdAt: '2026-12-16T10:00:01.000Z',
            },
          ],
        };
      });

    const { getByText, getAllByText, getByTestId } = renderWithQuery(<TutorScreen />);

    await waitFor(() => {
      expect(getByText('Formula')).toBeTruthy();
      expect(getByText(/√\(b² - 4ac\)/)).toBeTruthy();
    });

    fireEvent.press(getByTestId('open-tutor-history'));
    await waitFor(() => {
      expect(getByTestId('tutor-history-modal')).toBeTruthy();
      expect(getByTestId('history-conv-conv-2')).toBeTruthy();
    });

    fireEvent.press(getByTestId('history-conv-conv-2'));
    await waitFor(() => {
      expect(getAllByText('Binary Search').length).toBeGreaterThan(0);
      expect(getByTestId('visual-diagram-card')).toBeTruthy();
      expect(getByText('Pick Mid')).toBeTruthy();
      expect(getByText('Return Index')).toBeTruthy();
      expect(getByText('O(log n)')).toBeTruthy();
      expect(getByText(/const mid = \(l \+ r\) >> 1;/)).toBeTruthy();
    });
  }, 15000);
});
