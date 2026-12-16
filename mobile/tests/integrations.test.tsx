import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react-native';
import GoogleCalendarScreen from '../src/app/(modals)/google-calendar';
import NotificationsScreen from '../src/app/(modals)/notifications';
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

describe('StudyFlow Mobile Phase 7 — Google Calendar & Notifications', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('renders Google Calendar personal read-only vs StudyFlow events and conflicts', async () => {
    jest
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce({
        status: 'connected',
        externalEmail: 'student@gmail.com',
        lastSyncedAt: '2026-12-16T08:00:00.000Z',
        lastError: null,
      })
      .mockResolvedValueOnce({
        events: [
          {
            id: 'e1',
            externalEventId: 'g1',
            origin: 'external_personal',
            title: 'Doctor Visit',
            description: '',
            startTime: '2026-12-16T10:00:00.000Z',
            endTime: '2026-12-16T11:00:00.000Z',
            isAllDay: false,
            studyBlockId: null,
          },
          {
            id: 'e2',
            externalEventId: 'g2',
            origin: 'studyflow_created',
            title: 'StudyFlow: Algebra',
            description: '',
            startTime: '2026-12-16T14:00:00.000Z',
            endTime: '2026-12-16T15:00:00.000Z',
            isAllDay: false,
            studyBlockId: 'b1',
          },
        ],
        conflicts: [],
      });

    const { getByText } = renderWithQuery(<GoogleCalendarScreen />);

    await waitFor(() => {
      expect(getByText('Doctor Visit')).toBeTruthy();
      expect(getByText('Personal (Read-Only)')).toBeTruthy();
      expect(getByText('StudyFlow: Algebra')).toBeTruthy();
      expect(getByText('Remove StudyFlow Event')).toBeTruthy();
    });
  }, 15000);

  it('renders Notification Center with unread count and quiet hours preferences', async () => {
    jest
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce({
        items: [
          {
            id: 'n1',
            type: 'deadline_reminder',
            title: 'Math Homework Due',
            body: 'Due tomorrow at 9am',
            dataRoute: null,
            status: 'sent',
            scheduledFor: '2026-12-16T08:00:00.000Z',
            deliveredAt: '2026-12-16T08:00:00.000Z',
            readAt: null,
            createdAt: '2026-12-16T08:00:00.000Z',
          },
        ],
        unreadCount: 1,
      })
      .mockResolvedValueOnce({
        pushEnabled: true,
        emailEnabled: true,
        quietHoursEnabled: true,
        quietHoursStart: '22:00',
        quietHoursEnd: '07:00',
        enabledTypes: {},
      });

    const { getByText } = renderWithQuery(<NotificationsScreen />);

    await waitFor(() => {
      expect(getByText('Unread: 1')).toBeTruthy();
      expect(getByText('Math Homework Due')).toBeTruthy();
      expect(getByText(/Quiet Hours \(22:00–07:00\)/)).toBeTruthy();
    });
  }, 15000);
});
