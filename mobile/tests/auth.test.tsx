import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import authReducer, {
  bootstrapAuthSession,
  signOutSession,
} from '../src/features/auth/authSlice';
import { ThemeProvider } from '../src/shared/theme/ThemeProvider';
import LoginScreen from '../src/app/(auth)/login';
import * as authApi from '../src/features/auth/authApi';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    setItemAsync: jest.fn(async (k: string, v: string) => {
      store.set(k, v);
    }),
    getItemAsync: jest.fn(async (k: string) => store.get(k) ?? null),
    deleteItemAsync: jest.fn(async (k: string) => {
      store.delete(k);
    }),
    __resetMockStore: () => store.clear(),
  };
});

jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
  useRouter: () => ({ replace: jest.fn(), back: jest.fn() }),
  useSegments: () => ['(auth)'],
}));

describe('StudyFlow Mobile Phase 3 — Auth & Persistence', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (SecureStore as unknown as { __resetMockStore: () => void }).__resetMockStore();
  });

  it('restores authenticated session on reopen when SecureStore holds valid tokens', async () => {
    await SecureStore.setItemAsync('studyflow_access_token', 'valid-access');
    await SecureStore.setItemAsync('studyflow_refresh_token', 'valid-refresh');

    jest.spyOn(authApi, 'getMeRequest').mockResolvedValueOnce({
      id: '507f1f77bcf86cd799439011',
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      timezone: 'Asia/Kolkata',
      avatarUrl: null,
      preferences: {
        dailyStudyGoalMinutes: 120,
        pomodoroFocusMinutes: 25,
        pomodoroBreakMinutes: 5,
        preferredStudyWindow: 'flexible',
        theme: 'light',
      },
      googleCalendarConnected: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });

    const testStore = configureStore({ reducer: { auth: authReducer } });
    await testStore.dispatch(bootstrapAuthSession());

    const state = testStore.getState().auth;
    expect(state.status).toBe('authenticated');
    expect(state.user?.email).toBe('aarav@example.com');
  });

  it('clears SecureStore tokens and resets state on signOutSession', async () => {
    await SecureStore.setItemAsync('studyflow_access_token', 'valid-access');
    await SecureStore.setItemAsync('studyflow_refresh_token', 'valid-refresh');
    jest.spyOn(authApi, 'logoutRequest').mockResolvedValueOnce(undefined);

    const testStore = configureStore({ reducer: { auth: authReducer } });
    await testStore.dispatch(signOutSession());

    expect(testStore.getState().auth.status).toBe('unauthenticated');
    expect(testStore.getState().auth.user).toBeNull();
    expect(await SecureStore.getItemAsync('studyflow_access_token')).toBeNull();
    expect(await SecureStore.getItemAsync('studyflow_refresh_token')).toBeNull();
  });

  it(
    'validates login inputs and authenticates via LoginScreen',
    async () => {
    const loginSpy = jest.spyOn(authApi, 'loginRequest').mockResolvedValueOnce({
      user: {
        id: '507f1f77bcf86cd799439011',
        name: 'Maya Patel',
        email: 'maya@example.com',
        timezone: 'UTC',
        avatarUrl: null,
        preferences: {
          dailyStudyGoalMinutes: 120,
          pomodoroFocusMinutes: 25,
          pomodoroBreakMinutes: 5,
          preferredStudyWindow: 'flexible',
          theme: 'light',
        },
        googleCalendarConnected: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      tokens: {
        accessToken: 'jwt-access',
        refreshToken: 'jwt-refresh',
        expiresIn: 900,
      },
    });

    const testStore = configureStore({ reducer: { auth: authReducer } });
    const { getByTestId, getByText } = render(
      <Provider store={testStore}>
        <ThemeProvider>
          <LoginScreen />
        </ThemeProvider>
      </Provider>,
    );

    // Invalid empty submit shows validation error
    fireEvent.press(getByTestId('login-submit-button'));
    expect(getByText('Enter a valid email address')).toBeTruthy();

    fireEvent.changeText(getByTestId('login-email-input'), 'maya@example.com');
    fireEvent.changeText(getByTestId('login-password-input'), 'Password123');
    fireEvent.press(getByTestId('login-submit-button'));

      await waitFor(() => {
        expect(loginSpy).toHaveBeenCalledWith({
          email: 'maya@example.com',
          password: 'Password123',
        });
        expect(testStore.getState().auth.status).toBe('authenticated');
      });
    },
    15000,
  );
});
