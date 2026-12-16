import React, { forwardRef } from 'react';
import { Text, TextProps } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { typography } from '../theme/tokens';

export type TextVariant = keyof typeof typography;

interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: 'primary' | 'secondary' | 'tertiary' | 'accent' | 'error' | 'inverse';
}

export const AppText = forwardRef<Text, AppTextProps>(function AppText(
  { variant = 'body', color = 'primary', style, ...rest },
  ref,
) {
  const { colors } = useTheme();
  const colorMap = {
    primary: colors.textPrimary,
    secondary: colors.textSecondary,
    tertiary: colors.textTertiary,
    accent: colors.accentPrimary,
    error: colors.statusError,
    inverse: colors.textInverse,
  };

  return (
    <Text
      ref={ref}
      maxFontSizeMultiplier={1.4}
      style={[typography[variant], { color: colorMap[color] }, style]}
      {...rest}
    />
  );
});
