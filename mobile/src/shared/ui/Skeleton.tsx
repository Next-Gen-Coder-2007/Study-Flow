import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radii, spacing } from '../theme/tokens';

export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.bgSecondary,
          borderColor: colors.borderSubtle,
        },
      ]}
    >
      {Array.from({ length: lines }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.line,
            {
              backgroundColor: colors.bgMuted,
              width: idx === 0 ? '60%' : idx === lines - 1 ? '40%' : '90%',
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  line: {
    height: 14,
    borderRadius: radii.sm,
  },
});
