import React from 'react';
import { StyleSheet } from 'react-native';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { spacing } from '../theme/tokens';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <Card style={styles.container}>
      <AppText variant="h3">{title}</AppText>
      <AppText variant="body" color="secondary">
        {message}
      </AppText>
      {onRetry ? <Button label="Try Again" onPress={onRetry} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
});
