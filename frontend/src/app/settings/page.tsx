'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { getUseTta, subscribeTta, toggleTta } from '@/services/inferencePreferences';
import { SettingsPanel } from '@/components/panels/SettingsPanel';
import { useInterfaceTheme } from '@/context/useTheme';
import { fetchHealth, fetchModelInfo } from '@/services/api';
import type { HealthResponse } from '@/types';

export default function SettingsPage() {
  const [threshold, setThreshold] = useState<number>();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [isBackendHealthy, setIsBackendHealthy] = useState<boolean | null>(null);
  const useTta = useSyncExternalStore(subscribeTta, getUseTta, () => false);
  const { theme, toggleTheme } = useInterfaceTheme();

  const checkHealth = () => {
    fetchModelInfo(4000).then((info) => setThreshold(info.low_confidence_threshold)).catch(() => setThreshold(undefined));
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
  }, []);

  return (
    <div>
      <SettingsPanel
        health={health}
        confidenceThreshold={threshold}
        isBackendHealthy={isBackendHealthy}
        onRefreshHealth={checkHealth}
        useTta={useTta}
        onToggleTta={toggleTta}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    </div>
  );
}
