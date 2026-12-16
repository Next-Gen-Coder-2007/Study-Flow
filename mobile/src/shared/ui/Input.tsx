import React from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radii, spacing } from '../theme/tokens';
import { AppText } from './AppText';

interface InputProps extends TextInputProps {
  label: string;
  error?: string;
}

export function Input({ label, error, style, ...rest }: InputProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <AppText variant="label" color="secondary" style={styles.label}>
        {label}
      </AppText>
      <TextInput
        placeholderTextColor={colors.textTertiary}
        accessibilityLabel={label}
        style={[
          styles.input,
          {
            backgroundColor: colors.bgSecondary,
            borderColor: error ? colors.statusError : colors.borderSubtle,
            color: colors.textPrimary,
          },
          style,
        ]}
        {...rest}
      />
      {error ? (
        <AppText variant="caption" color="error" style={styles.errorText}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  label: {
    marginLeft: 2,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    fontSize: 15,
  },
  errorText: {
    marginLeft: 2,
  },
});
