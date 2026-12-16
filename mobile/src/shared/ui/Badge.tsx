import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radii, spacing } from '../theme/tokens';
import { AppText } from './AppText';

type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'error';

export function Badge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: BadgeTone;
}) {
  const { colors } = useTheme();

  const bgMap: Record<BadgeTone, string> = {
    neutral: colors.bgMuted,
    accent: colors.accentPrimaryMuted,
    success: colors.statusSuccessBg,
    warning: colors.statusWarningBg,
    error: colors.statusErrorBg,
  };

  const textColorMap: Record<BadgeTone, string> = {
    neutral: colors.textSecondary,
    accent: colors.accentPrimary,
    success: colors.statusSuccess,
    warning: colors.statusWarning,
    error: colors.statusError,
  };

  return (
    <View style={[styles.badge, { backgroundColor: bgMap[tone] }]}>
      <AppText variant="label" style={{ color: textColorMap[tone] }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    alignSelf: 'flex-start',
  },
});
