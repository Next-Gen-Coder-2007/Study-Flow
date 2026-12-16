import { Link } from 'expo-router';
import { Sparkles } from 'lucide-react-native';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { ApiError } from '../../core/api/client';
import { useAppDispatch } from '../../core/store';
import { loginRequest } from '../../features/auth/authApi';
import { persistAndDispatchAuth } from '../../features/auth/authSlice';
import { LoginFormSchema } from '../../features/auth/auth.types';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Input } from '../../shared/ui/Input';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';

export default function LoginScreen() {
  const dispatch = useAppDispatch();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin() {
    setServerError(null);
    const parsed = LoginFormSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'email') nextErrors.email = issue.message;
        if (issue.path[0] === 'password') nextErrors.password = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await loginRequest(parsed.data);
      await persistAndDispatchAuth(dispatch, result);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.wrapper}
      >
        <View style={styles.header}>
          <View
            style={[
              styles.brandPill,
              { backgroundColor: colors.accentPrimaryMuted },
            ]}
          >
            <Sparkles size={18} color={colors.accentPrimary} />
            <AppText variant="bodyMedium" color="accent">
              StudyFlow
            </AppText>
          </View>
          <AppText variant="h1">Welcome back</AppText>
          <AppText variant="body" color="secondary">
            Sign in to continue your study plan and focus sessions.
          </AppText>
        </View>

        <Card style={styles.card}>
          {serverError ? (
            <AppText variant="caption" color="error" testID="login-error">
              {serverError}
            </AppText>
          ) : null}

          <Input
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            placeholder="you@university.edu"
            error={fieldErrors.email}
            testID="login-email-input"
          />

          <Input
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
            placeholder="Enter your password"
            error={fieldErrors.password}
            testID="login-password-input"
          />

          <Button
            label="Sign In"
            onPress={handleLogin}
            loading={submitting}
            testID="login-submit-button"
          />

          <Link href="/(auth)/forgot-password" asChild>
            <Button label="Forgot password?" variant="ghost" onPress={() => undefined} />
          </Link>
        </Card>

        <View style={styles.footer}>
          <AppText variant="body" color="secondary">
            New to StudyFlow?
          </AppText>
          <Link href="/(auth)/register" asChild>
            <AppText variant="bodyMedium" color="accent">
              Create account
            </AppText>
          </Link>
        </View>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xl,
    paddingTop: spacing.xl,
  },
  header: {
    gap: spacing.xs,
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    marginBottom: spacing.xs,
  },
  card: {
    gap: spacing.md,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xs,
  },
});
