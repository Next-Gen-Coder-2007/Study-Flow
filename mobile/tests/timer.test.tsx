import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { render } from '@testing-library/react-native';
import { FloatingTimerBar } from '../src/features/timer/components/FloatingTimerBar';
import {
  computeSessionElapsedMs,
  formatDurationMs,
  StudySessionDTO,
} from '../src/features/timer/timerMath';
import timerReducer, { syncActiveSession } from '../src/features/timer/timerSlice';
import * as timerApi from '../src/features/timer/timerApi';
import { ThemeProvider } from '../src/shared/theme/ThemeProvider';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => '/plan', // Outside /focus so FloatingTimerBar is visible
}));

describe('StudyFlow Mobile Phase 6 — Persistent Timer & Reconstruction', () => {
  it('reconstructs elapsed focus & break time from server timestamps without JS interval drift', () => {
    const baseNow = new Date('2026-12-16T10:15:00.000Z').getTime();
    const session: StudySessionDTO = {
      id: 'sess-1',
      subjectId: null,
      topicId: null,
      taskId: null,
      mode: 'pomodoro',
      status: 'active',
      currentPhase: 'focus',
      targetFocusMinutes: 25,
      targetBreakMinutes: 5,
      startedAt: '2026-12-16T10:00:00.000Z',
      phaseStartedAt: '2026-12-16T10:10:00.000Z', // 5m elapsed in current active phase
      pausedAt: null,
      endedAt: null,
      accumulatedFocusMs: 10 * 60000, // 10m accumulated prior to resume
      accumulatedBreakMs: 3 * 60000, // 3m break tracked separately
      durationMinutes: 0,
      breakDurationMinutes: 0,
      notes: '',
      interruptionsCount: 0,
      interruptions: [],
      serverTime: '2026-12-16T10:15:00.000Z',
    };

    const result = computeSessionElapsedMs(session, baseNow, 0);
    expect(result.focusMs).toBe(15 * 60000);
    expect(result.breakMs).toBe(3 * 60000);
    expect(result.remainingTargetMs).toBe(10 * 60000);
    expect(formatDurationMs(result.remainingTargetMs!)).toBe('10:00');
  });

  it('restores active session on app reopen and renders FloatingTimerBar across screens', async () => {
    const mockSession: StudySessionDTO = {
      id: 'sess-2',
      subjectId: null,
      topicId: null,
      taskId: null,
      mode: 'stopwatch',
      status: 'active',
      currentPhase: 'focus',
      targetFocusMinutes: null,
      targetBreakMinutes: null,
      startedAt: '2026-12-16T10:00:00.000Z',
      phaseStartedAt: '2026-12-16T10:00:00.000Z',
      pausedAt: null,
      endedAt: null,
      accumulatedFocusMs: 0,
      accumulatedBreakMs: 0,
      durationMinutes: 0,
      breakDurationMinutes: 0,
      notes: '',
      interruptionsCount: 0,
      interruptions: [],
      serverTime: new Date().toISOString(),
    };

    jest.spyOn(timerApi, 'fetchActiveSessionRequest').mockResolvedValueOnce(mockSession);

    const testStore = configureStore({ reducer: { timer: timerReducer } });
    await testStore.dispatch(syncActiveSession());

    expect(testStore.getState().timer.activeSession?.id).toBe('sess-2');

    const { getByTestId, getByText } = render(
      <Provider store={testStore}>
        <ThemeProvider>
          <FloatingTimerBar />
        </ThemeProvider>
      </Provider>,
    );

    expect(getByTestId('floating-timer-bar')).toBeTruthy();
    expect(getByText(/STOPWATCH/)).toBeTruthy();
  }, 15000);
});
