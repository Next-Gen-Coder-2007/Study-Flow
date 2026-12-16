import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ApiError } from '../../core/api/client';
import { useAppDispatch, useAppSelector } from '../../core/store';
import { updateMeRequest } from '../../features/auth/authApi';
import {
  setUserProfile,
  signOutSession,
} from '../../features/auth/authSlice';
import {
  ThemePreference,
  useTheme,
} from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Input } from '../../shared/ui/Input';
import { ModalHeader } from '../../shared/ui/ModalHeader';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';

export default function SettingsModalScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const user = useAppSelector((s) => s.auth.user);
  const { colors, preference, setPreference } = useTheme();

  const [name, setName] = useState(user?.name ?? '');
  const [goalMinutes, setGoalMinutes] = useState(
    String(user?.preferences.dailyStudyGoalMinutes ?? 120),
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSaveProfile() {
    setError(null);
    setFeedback(null);
    const parsedMinutes = Number.parseInt(goalMinutes, 10);
    if (Number.isNaN(parsedMinutes) || parsedMinutes < 15 || parsedMinutes > 720) {
      setError('Daily study goal must be between 15 and 720 minutes.');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateMeRequest({
        name: name.trim(),
        preferences: {
          dailyStudyGoalMinutes: parsedMinutes,
          theme: preference,
        },
      });
      dispatch(setUserProfile(updated));
      setFeedback('Account settings saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    queryClient.clear();
    await dispatch(signOutSession());
  }

  const themeOptions: ThemePreference[] = ['light', 'dark', 'system'];

  return (
    <ScreenContainer>
      <ModalHeader title="Settings" subtitle={user?.email ?? 'Manage your account'} />

      <Card style={styles.card}>
        <AppText variant="caption" color="secondary">
          Signed in as {user?.email ?? '—'}
        </AppText>

        {error ? (
          <AppText variant="caption" color="error">
            {error}
          </AppText>
        ) : null}
        {feedback ? (
          <AppText variant="caption" color="accent">
            {feedback}
          </AppText>
        ) : null}

        <Input label="Display Name" value={name} onChangeText={setName} />
        <Input
          label="Daily Study Goal (minutes)"
          value={goalMinutes}
          onChangeText={setGoalMinutes}
          keyboardType="number-pad"
        />

        <AppText variant="label" color="secondary">
          Theme
        </AppText>
        <View style={styles.themeRow}>
          {themeOptions.map((option) => {
            const selected = preference === option;
            return (
              <Pressable
                key={option}
                accessibilityRole="button"
                onPress={() => setPreference(option)}
                style={[
                  styles.themeChip,
                  {
                    backgroundColor: selected
                      ? colors.accentPrimaryMuted
                      : colors.bgMuted,
                    borderColor: selected
                      ? colors.accentPrimary
                      : colors.borderSubtle,
                  },
                ]}
              >
                <AppText
                  variant="caption"
                  color={selected ? 'accent' : 'secondary'}
                >
                  {option.charAt(0).toUpperCase() + option.slice(1)}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <Button
          label="Save Changes"
          onPress={handleSaveProfile}
          loading={saving}
        />
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3">Integrations &amp; Alerts</AppText>
        <Button
          label="Google Calendar Connection"
          variant="secondary"
          onPress={() => router.push('/(modals)/google-calendar')}
        />
        <Button
          label="Notifications & Quiet Hours"
          variant="secondary"
          onPress={() => router.push('/(modals)/notifications')}
        />
      </Card>

      <Button
        label="Sign Out"
        variant="destructive"
        onPress={handleSignOut}
        testID="settings-signout-button"
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  card: {
    gap: spacing.md,
  },
  themeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  themeChip: {
    flex: 1,
    minHeight: 44,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
