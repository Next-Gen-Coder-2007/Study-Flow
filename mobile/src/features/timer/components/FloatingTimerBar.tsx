import { usePathname, useRouter } from 'expo-router';
import { Pause, Play, Timer } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAppSelector } from '../../../core/store';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../../shared/theme/tokens';
import { AppText } from '../../../shared/ui/AppText';
import {
  computeSessionElapsedMs,
  formatDurationMs,
} from '../timerMath';

/**
 * Shared application-level persistent timer bar.
 * Isolated 1-second display tick only re-renders this leaf component.
 */
export function FloatingTimerBar() {
  const router = useRouter();
  const pathname = usePathname();
  const { colors } = useTheme();
  const { activeSession, clockOffsetMs } = useAppSelector((s) => s.timer);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!activeSession || activeSession.status !== 'active') return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activeSession]);

  if (!activeSession || pathname === '/focus') {
    return null;
  }

  const { currentPhaseMs, remainingTargetMs } = computeSessionElapsedMs(
    activeSession,
    nowMs,
    clockOffsetMs,
  );
  const displayText =
    remainingTargetMs !== null
      ? formatDurationMs(remainingTargetMs)
      : formatDurationMs(currentPhaseMs);

  return (
    <Pressable
      testID="floating-timer-bar"
      accessibilityRole="button"
      accessibilityLabel="Open active study timer"
      onPress={() => router.push('/(tabs)/focus')}
      style={[
        styles.bar,
        {
          backgroundColor: colors.accentPrimary,
        },
      ]}
    >
      <View style={styles.left}>
        <Timer size={18} color={colors.textInverse} />
        <AppText variant="bodyMedium" color="inverse">
          {activeSession.mode.replace('_', ' ').toUpperCase()} •{' '}
          {activeSession.currentPhase.toUpperCase()}
        </AppText>
      </View>
      <View style={styles.right}>
        <AppText
          variant="h3"
          color="inverse"
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {displayText}
        </AppText>
        {activeSession.status === 'active' ? (
          <Pause size={16} color={colors.textInverse} />
        ) : (
          <Play size={16} color={colors.textInverse} />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 48,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
