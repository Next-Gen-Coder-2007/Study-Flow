import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useCompleteCalendarCallbackMutation } from '../../../features/integrations/calendarApi';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { spacing } from '../../../shared/theme/tokens';
import { AppText } from '../../../shared/ui/AppText';
import { Button } from '../../../shared/ui/Button';
import { ScreenContainer } from '../../../shared/ui/ScreenContainer';

export default function GoogleCalendarOAuthCallbackScreen() {
  const { code, error: oauthError } = useLocalSearchParams<{
    code?: string;
    error?: string;
  }>();
  const router = useRouter();
  const { colors } = useTheme();
  const completeCallback = useCompleteCalendarCallbackMutation();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (oauthError) {
      setError(`Google OAuth error: ${oauthError}`);
      return;
    }
    if (!code) {
      setError('Missing authorization code from Google.');
      return;
    }
    completeCallback
      .mutateAsync(String(code))
      .then(() => {
        router.replace('/(modals)/google-calendar');
      })
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to complete Google Calendar connection.',
        );
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, oauthError]);

  return (
    <ScreenContainer>
      <View style={styles.center}>
        {error ? (
          <>
            <AppText variant="h3" color="error">
              Connection Failed
            </AppText>
            <AppText variant="body" color="secondary">
              {error}
            </AppText>
            <Button
              label="Back to Google Calendar"
              onPress={() => router.replace('/(modals)/google-calendar')}
            />
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={colors.accentPrimary} />
            <AppText variant="body" color="secondary">
              Completing Google Calendar connection...
            </AppText>
          </>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
});
