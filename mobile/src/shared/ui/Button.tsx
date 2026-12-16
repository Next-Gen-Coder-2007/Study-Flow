import React, { forwardRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radii, spacing } from '../theme/tokens';
import { AppText } from './AppText';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  style?: ViewStyle;
}

export const Button = forwardRef<View, ButtonProps>(function Button(
  {
    label,
    onPress,
    variant = 'primary',
    loading = false,
    disabled = false,
    accessibilityLabel,
    testID,
    style,
  },
  ref,
) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;

  const bgMap: Record<ButtonVariant, string> = {
    primary: colors.accentPrimary,
    secondary: colors.accentPrimaryMuted,
    ghost: 'transparent',
    destructive: colors.statusError,
  };

  const textColorMap: Record<ButtonVariant, 'inverse' | 'accent' | 'primary'> = {
    primary: 'inverse',
    secondary: 'accent',
    ghost: 'accent',
    destructive: 'inverse',
  };

  return (
    <Pressable
      ref={ref}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: bgMap[variant],
          opacity: isDisabled ? 0.55 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' || variant === 'destructive' ? colors.textInverse : colors.accentPrimary}
        />
      ) : (
        <AppText variant="bodyMedium" color={textColorMap[variant]}>
          {label}
        </AppText>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
