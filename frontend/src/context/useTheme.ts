/**
 * frontend/src/context/useTheme.ts
 * Dedicated custom hook for consuming ThemeContext.
 */

import { useContext, useSyncExternalStore } from 'react';
import { ThemeContext } from './themeContextDef';

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

type InterfaceTheme = 'dark' | 'light';

function readInterfaceTheme(): InterfaceTheme {
  return document.documentElement.classList.contains('light') ? 'light' : 'dark';
}

function applyInterfaceTheme(theme: InterfaceTheme) {
  document.documentElement.classList.toggle('light', theme === 'light');
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

function subscribeToTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  try {
    const saved = localStorage.getItem('foodvision_theme');
    if (saved === 'light' || saved === 'dark') applyInterfaceTheme(saved);
  } catch {}
  return () => observer.disconnect();
}

export function useInterfaceTheme() {
  const theme = useSyncExternalStore(subscribeToTheme, readInterfaceTheme, (): InterfaceTheme => 'dark');
  function toggleTheme() {
    const next = readInterfaceTheme() === 'dark' ? 'light' : 'dark';
    applyInterfaceTheme(next);
    try { localStorage.setItem('foodvision_theme', next); } catch {}
  }
  return { theme, toggleTheme };
}
