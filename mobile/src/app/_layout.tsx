import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { registerSessionExpiredHandler } from '../core/api/client';
import { store, useAppDispatch, useAppSelector } from '../core/store';
import {
  bootstrapAuthSession,
  forceUnauthenticated,
} from '../features/auth/authSlice';
import { FloatingTimerBar } from '../features/timer/components/FloatingTimerBar';
import { configureNotifications } from '../features/timer/timerNotifications';
import { clearTimerState, syncActiveSession } from '../features/timer/timerSlice';
import { ThemeProvider, useTheme } from '../shared/theme/ThemeProvider';
import { AppText } from '../shared/ui/AppText';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function AuthGate({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const segments = useSegments();
  const { status, user } = useAppSelector((s) => s.auth);
  const { colors, mode, setPreference } = useTheme();

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      queryClient.clear();
      dispatch(clearTimerState());
      dispatch(forceUnauthenticated());
    });
    void dispatch(bootstrapAuthSession());
    void configureNotifications();
  }, [dispatch]);

  useEffect(() => {
    if (status === 'authenticated') {
      void dispatch(syncActiveSession());
    } else if (status === 'unauthenticated') {
      dispatch(clearTimerState());
    }
  }, [status, dispatch]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && status === 'authenticated') {
        void dispatch(syncActiveSession());
      }
    });
    return () => sub.remove();
  }, [status, dispatch]);

  useEffect(() => {
    if (user?.preferences.theme) {
      setPreference(user.preferences.theme);
    }
  }, [user?.preferences.theme, setPreference]);

  useEffect(() => {
    if (status === 'bootstrapping') return;
    const inAuthGroup = segments[0] === '(auth)';

    if (status === 'unauthenticated' && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (status === 'authenticated' && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [status, segments, router]);

  if (status === 'bootstrapping') {
    return (
      <View style={[styles.splash, { backgroundColor: colors.bgPrimary }]}>
        <AppText variant="display" color="accent">
          StudyFlow
        </AppText>
        <ActivityIndicator size="large" color={colors.accentPrimary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1 }}>{children}</View>
      {status === 'authenticated' ? <FloatingTimerBar /> : null}
    </View>
  );
}

export default function RootLayout() {
  const [client] = useState(() => queryClient);

  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <QueryClientProvider client={client}>
          <ThemeProvider initialPreference="light">
            <AuthGate>
              <Slot />
            </AuthGate>
          </ThemeProvider>
        </QueryClientProvider>
      </Provider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
});
