export type ThemeMode = 'light' | 'dark';

export interface ColorPalette {
  bgPrimary: string;
  bgSecondary: string;
  bgElevated: string;
  bgMuted: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textInverse: string;
  borderSubtle: string;
  borderStrong: string;
  accentPrimary: string;
  accentPrimaryMuted: string;
  accentSecondary: string;
  accentSecondaryMuted: string;
  accentViolet: string;
  accentVioletMuted: string;
  statusSuccess: string;
  statusSuccessBg: string;
  statusWarning: string;
  statusWarningBg: string;
  statusError: string;
  statusErrorBg: string;
  tabBarBg: string;
  tabInactive: string;
}

export const lightPalette: ColorPalette = {
  bgPrimary: '#F6F8FC',
  bgSecondary: '#FFFFFF',
  bgElevated: '#FFFFFF',
  bgMuted: '#F1F5F9',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textTertiary: '#64748B',
  textInverse: '#FFFFFF',
  borderSubtle: '#E2E8F0',
  borderStrong: '#CBD5E1',
  accentPrimary: '#4F46E5',
  accentPrimaryMuted: '#EEF2FF',
  accentSecondary: '#0284C7',
  accentSecondaryMuted: '#E0F2FE',
  accentViolet: '#7C3AED',
  accentVioletMuted: '#EDE9FE',
  statusSuccess: '#16A34A',
  statusSuccessBg: '#DCFCE7',
  statusWarning: '#D97706',
  statusWarningBg: '#FEF3C7',
  statusError: '#DC2626',
  statusErrorBg: '#FEF2F2',
  tabBarBg: '#FFFFFF',
  tabInactive: '#64748B',
};

export const darkPalette: ColorPalette = {
  bgPrimary: '#0B1120',
  bgSecondary: '#111827',
  bgElevated: '#1E293B',
  bgMuted: '#1E293B',
  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textTertiary: '#94A3B8',
  textInverse: '#0F172A',
  borderSubtle: '#1E293B',
  borderStrong: '#334155',
  accentPrimary: '#818CF8',
  accentPrimaryMuted: '#1E1B4B',
  accentSecondary: '#38BDF8',
  accentSecondaryMuted: '#0C4A6E',
  accentViolet: '#A78BFA',
  accentVioletMuted: '#2E1065',
  statusSuccess: '#4ADE80',
  statusSuccessBg: '#052E16',
  statusWarning: '#FBBF24',
  statusWarningBg: '#451A03',
  statusError: '#F87171',
  statusErrorBg: '#450A0A',
  tabBarBg: '#111827',
  tabInactive: '#94A3B8',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const },
  h1: { fontSize: 24, lineHeight: 30, fontWeight: '700' as const },
  h2: { fontSize: 20, lineHeight: 26, fontWeight: '600' as const },
  h3: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyMedium: { fontSize: 15, lineHeight: 22, fontWeight: '500' as const },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '600' as const },
};
