import { Link } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { ApiError } from '../../core/api/client';
import { useAppDispatch } from '../../core/store';
import { registerRequest } from '../../features/auth/authApi';
import { persistAndDispatchAuth } from '../../features/auth/authSlice';
import { RegisterFormSchema } from '../../features/auth/auth.types';
import { spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Input } from '../../shared/ui/Input';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';

export default function RegisterScreen() {
  const dispatch = useAppDispatch();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
  }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleRegister() {
    setServerError(null);
    const parsed = RegisterFormSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      const nextErrors: { name?: string; email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'name') nextErrors.name = issue.message;
        if (issue.path[0] === 'email') nextErrors.email = issue.message;
        if (issue.path[0] === 'password') nextErrors.password = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const timezone =
        Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const result = await registerRequest({
        ...parsed.data,
        timezone,
      });
      await persistAndDispatchAuth(dispatch, result);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to create account right now. Please try again.');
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
          <AppText variant="h1">Create your account</AppText>
          <AppText variant="body" color="secondary">
            Build structured study habits with AI-powered guidance.
          </AppText>
        </View>

        <Card style={styles.card}>
          {serverError ? (
            <AppText variant="caption" color="error" testID="register-error">
              {serverError}
            </AppText>
          ) : null}

          <Input
            label="Full Name"
            value={name}
            onChangeText={setName}
            placeholder="Aarav Sharma"
            error={fieldErrors.name}
            testID="register-name-input"
          />

          <Input
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@university.edu"
            error={fieldErrors.email}
            testID="register-email-input"
          />

          <Input
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Min 8 chars, upper, lower & digit"
            error={fieldErrors.password}
            testID="register-password-input"
          />

          <Button
            label="Create Account"
            onPress={handleRegister}
            loading={submitting}
            testID="register-submit-button"
          />
        </Card>

        <View style={styles.footer}>
          <AppText variant="body" color="secondary">
            Already have an account?
          </AppText>
          <Link href="/(auth)/login" asChild>
            <AppText variant="bodyMedium" color="accent">
              Sign in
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
  card: {
    gap: spacing.md,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xs,
  },
});
