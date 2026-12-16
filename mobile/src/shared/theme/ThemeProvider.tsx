import React, { createContext, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { ColorPalette, darkPalette, lightPalette, ThemeMode } from './tokens';

export type ThemePreference = 'light' | 'dark' | 'system';

interface ThemeContextValue {
  mode: ThemeMode;
  preference: ThemePreference;
  colors: ColorPalette;
  setPreference: (pref: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'light',
  preference: 'light',
  colors: lightPalette,
  setPreference: () => undefined,
});

export function ThemeProvider({
  children,
  initialPreference = 'light',
}: {
  children: React.ReactNode;
  initialPreference?: ThemePreference;
}) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>(initialPreference);

  const mode: ThemeMode = useMemo(() => {
    if (preference === 'system') {
      return systemScheme === 'dark' ? 'dark' : 'light';
    }
    return preference;
  }, [preference, systemScheme]);

  const colors = mode === 'dark' ? darkPalette : lightPalette;

  const value = useMemo(
    () => ({ mode, preference, colors, setPreference }),
    [mode, preference, colors],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
