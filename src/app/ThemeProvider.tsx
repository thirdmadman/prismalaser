'use client';
import type { ReactNode } from 'react';
import { useEffect } from 'react';

import { readStoredTheme, selectTheme, setTheme } from './features/configs/configsSlice';
import { useAppDispatch, useAppSelector } from './hooks';

interface IThemeProviderProps {
  readonly children: ReactNode;
}

export default function ThemeProvider({ children }: IThemeProviderProps) {
  const theme = useAppSelector(selectTheme);
  const dispatch = useAppDispatch();

  // Hydration-safe sync: the initial render is always light (server and client
  // agree), then the stored preference is applied after hydration.
  useEffect(() => {
    const stored = readStoredTheme();
    if (stored !== theme) {
      dispatch(setTheme(stored));
    }
  }, [theme, dispatch]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  return <>{children}</>;
}
