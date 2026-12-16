import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';

export default function ForgotPasswordScreen() {
  const router = useRouter();

  return (
    <ScreenContainer>
      <View style={styles.wrapper}>
        <AppText variant="h1">Password Reset</AppText>
        <Card style={styles.card}>
          <AppText variant="body" color="secondary">
            Self-service email password reset will be enabled once transactional
            email delivery is configured in the Integrations phase.
          </AppText>
          <Button label="Back to Sign In" onPress={() => router.back()} />
        </Card>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.lg, paddingTop: spacing.xl },
  card: { gap: spacing.md },
});
