'use client';

import React, { useEffect, useState } from 'react';
import { SettingsPanel } from '@/components/panels/SettingsPanel';
import { fetchHealth } from '@/services/api';
import type { HealthResponse } from '@/types';

export default function SettingsPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [isBackendHealthy, setIsBackendHealthy] = useState<boolean | null>(null);
  const [useTta, setUseTta] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  const checkHealth = () => {
    fetchHealth(4000)
      .then((h) => {
        setHealth(h);
        setIsBackendHealthy(Boolean(h.status === 'ok' && h.model_loaded));
      })
      .catch(() => {
        setHealth(null);
        setIsBackendHealthy(false);
      });
  };

  useEffect(() => {
    checkHealth();
    try {
      const savedTheme = localStorage.getItem('foodvision_theme') as 'dark' | 'light';
      if (savedTheme) {
        setTheme(savedTheme);
      }
    } catch {}
  }, []);

  const handleToggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    document.documentElement.classList.toggle('light', next === 'light');
    try {
      localStorage.setItem('foodvision_theme', next);
    } catch {}
  };

  return (
    <div>
      <SettingsPanel
        health={health}
        isBackendHealthy={isBackendHealthy}
        onRefreshHealth={checkHealth}
        useTta={useTta}
        onToggleTta={() => setUseTta((prev) => !prev)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />
    </div>
  );
}
