/**
 * frontend/src/context/themeContextDef.ts
 * Context definition for Theme and Motion preferences.
 */

import { createContext } from 'react';
import type { Theme } from '../types';

export interface ThemeContextType {
  theme: Theme;
  effectiveTheme: 'light' | 'dark';
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  reducedMotion: boolean;
  toggleReducedMotion: () => void;
  setReducedMotion: (reduced: boolean) => void;
}

export const ThemeContext = createContext<ThemeContextType | undefined>(undefined);
