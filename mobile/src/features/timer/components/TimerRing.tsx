import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { AppText } from '../../../shared/ui/AppText';

interface TimerRingProps {
  progress: number; // 0..1
  timeText: string;
  phaseLabel: string;
  subLabel: string;
  accentColor: string;
  size?: number;
}

export function TimerRing({
  progress,
  timeText,
  phaseLabel,
  subLabel,
  accentColor,
  size = 236,
}: TimerRingProps) {
  const { colors } = useTheme();
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));
  const strokeDashoffset = circumference * (1 - clamped);

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size} style={styles.svg}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.bgMuted}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={accentColor}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.center}>
        <AppText variant="label" color="accent" style={styles.phase}>
          {phaseLabel}
        </AppText>
        <AppText
          variant="display"
          style={[styles.digits, { fontVariant: ['tabular-nums'] }]}
          testID="active-timer-display"
        >
          {timeText}
        </AppText>
        <AppText variant="caption" color="secondary">
          {subLabel}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  svg: {
    position: 'absolute',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  phase: {
    letterSpacing: 1.2,
  },
  digits: {
    fontSize: 44,
    lineHeight: 52,
  },
});
