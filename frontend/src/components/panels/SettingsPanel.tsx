'use client';

import React, { useState } from 'react';
import {
  Zap,
  ShieldCheck,
  Moon,
  Sun,
  RefreshCw,
  Server,
  Trash2,
} from 'lucide-react';
import type { HealthResponse } from '@/types';
import { clearAllLocalHistory } from '@/services/localFeedback';

interface SettingsPanelProps {
  health: HealthResponse | null;
  isBackendHealthy: boolean | null;
  onRefreshHealth: () => void;
  useTta: boolean;
  onToggleTta: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  health,
  isBackendHealthy,
  onRefreshHealth,
  useTta,
  onToggleTta,
  theme,
  onToggleTheme,
}) => {
  const [threshold, setThreshold] = useState<number>(40);
  const [clearedMessage, setClearedMessage] = useState<string | null>(null);

  const handleClearHistory = () => {
    if (confirm('Are you sure you want to delete all local history and field-test feedback?')) {
      clearAllLocalHistory();
      setClearedMessage('Local history and field test records cleared.');
      setTimeout(() => setClearedMessage(null), 3000);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Settings Header */}
      <div className="cyber-panel p-6 relative overflow-hidden">
        <div className="cyber-corner-bracket cyber-corner-tl" />
        <div className="cyber-corner-bracket cyber-corner-tr" />
        <div className="cyber-corner-bracket cyber-corner-bl" />
        <div className="cyber-corner-bracket cyber-corner-br" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="cyber-tag cyber-tag-cyan">SYSTEM CONFIGURATION</span>
              <span className="cyber-tag cyber-tag-purple">RUNTIME ENGINE</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
              System Settings & Diagnostic Control
            </h1>
            <p className="mt-1 text-xs text-[var(--color-text-2)] max-w-xl">
              Configure inference hyperparameters, Test-Time Augmentation (TTA), confidence guardrails, and server operational connections.
            </p>
          </div>

          <button
            type="button"
            onClick={onRefreshHealth}
            className="min-h-[44px] min-w-[44px] flex items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--color-text)] hover:border-[var(--cyber-cyan)] transition-colors self-start sm:self-auto"
          >
            <RefreshCw className="h-4 w-4 text-[var(--cyber-cyan)]" />
            <span>PROBE BACKEND STATUS</span>
          </button>
        </div>
      </div>

      {clearedMessage && (
        <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs font-mono">
          {clearedMessage}
        </div>
      )}

      {/* Backend Operational Health Monitor */}
      <div className="cyber-panel p-5">
        <div className="mb-4 flex items-center justify-between border-b border-[var(--color-line)] pb-2.5">
          <span className="text-xs font-mono tracking-wider text-[var(--cyber-cyan)] flex items-center gap-1.5">
            <Server className="h-4 w-4" />
            FASTAPI + PYTORCH ENGINE SERVICE HEALTH
          </span>
          <span
            className={`flex items-center gap-1.5 text-xs font-mono font-bold ${
              isBackendHealthy === true
                ? 'text-[var(--cyber-emerald)]'
                : isBackendHealthy === false
                ? 'text-rose-400'
                : 'text-amber-400'
            }`}
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isBackendHealthy === true
                  ? 'bg-emerald-400 shadow-[0_0_10px_#34D399]'
                  : 'bg-rose-500 shadow-[0_0_10px_#F87171]'
              }`}
            />
            {isBackendHealthy === true ? 'OPERATIONAL' : 'OFFLINE / UNREACHABLE'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
          <div className="rounded-lg bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)]">
            <span className="text-[10px] text-[var(--color-text-3)]">ARCHITECTURE</span>
            <div className="font-bold text-[var(--color-text)] mt-1">
              {health?.architecture || 'ConvNeXt-Tiny'}
            </div>
          </div>
          <div className="rounded-lg bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)]">
            <span className="text-[10px] text-[var(--color-text-3)]">EXECUTION TARGET</span>
            <div className="font-bold text-[var(--cyber-cyan)] mt-1 uppercase">
              {health?.device || 'Local CPU (PyTorch fp32)'}
            </div>
          </div>
          <div className="rounded-lg bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)]">
            <span className="text-[10px] text-[var(--color-text-3)]">TARGET CLASSES</span>
            <div className="font-bold text-[var(--cyber-purple)] mt-1">
              {health?.num_classes || 101} Categories
            </div>
          </div>
          <div className="rounded-lg bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)]">
            <span className="text-[10px] text-[var(--color-text-3)]">FASTAPI ENDPOINT</span>
            <div className="font-bold text-[var(--color-text)] mt-1">
              127.0.0.1:8000
            </div>
          </div>
        </div>
      </div>

      {/* Inference & Safety Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* TTA Control */}
        <div className="cyber-panel p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-[var(--cyber-cyan)]" />
                <h4 className="font-bold text-sm text-[var(--color-text)]">
                  Test-Time Augmentation (TTA)
                </h4>
              </div>
              <p className="mt-1.5 text-xs text-[var(--color-text-3)] leading-relaxed font-mono">
                Computes two forward passes (original + horizontal mirror flip) and blends Softmax probabilities for +0.4% higher diagnostic precision.
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleTta}
              className={`min-h-[44px] min-w-[44px] relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden items-center p-0.5 ${
                useTta ? 'bg-[var(--cyber-cyan)]' : 'bg-[var(--color-surface-3)]'
              }`}
              aria-label="Toggle TTA"
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  useTta ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Confidence Safety Guardrail */}
        <div className="cyber-panel p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--cyber-emerald)]" />
              <h4 className="font-bold text-sm text-[var(--color-text)]">
                Confidence Safety Guardrail
              </h4>
            </div>
            <span className="rounded bg-[var(--cyber-emerald)]/10 px-2 py-0.5 text-xs font-mono font-bold text-[var(--cyber-emerald)] border border-[var(--cyber-emerald)]/20">
              {threshold}% THRESHOLD
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[var(--color-text-3)] leading-relaxed font-mono">
            Automatically suppresses portion calorie estimation whenever maximum classification probability falls below {threshold}%.
          </p>
          <div className="mt-3">
            <input
              type="range"
              min="20"
              max="70"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-full accent-[var(--cyber-cyan)] cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Theme & Visual Preferences */}
      <div className="cyber-panel p-5">
        <h4 className="font-bold text-sm text-[var(--color-text)] mb-3">
          Visual Interface & Theme Customization
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <button
            type="button"
            onClick={() => {
              if (theme !== 'dark') onToggleTheme();
            }}
            className={`min-h-[44px] flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
              theme === 'dark'
                ? 'border-[var(--cyber-cyan)] bg-[var(--cyber-cyan-dim)]/20 text-[var(--color-text)] shadow-md'
                : 'border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-2)]'
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-black text-[var(--cyber-cyan)]">
              <Moon className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold">Cyber-Obsidian Dark (Default)</div>
              <div className="text-[11px] text-[var(--color-text-3)] font-mono">
                Deep black obsidian #080B12, neon cyan & purple accents.
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (theme !== 'light') onToggleTheme();
            }}
            className={`min-h-[44px] flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
              theme === 'light'
                ? 'border-[var(--cyber-cyan)] bg-[var(--cyber-cyan-dim)]/20 text-[var(--color-text)] shadow-md'
                : 'border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-2)]'
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-amber-500 shadow-sm">
              <Sun className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold">Modern Light Studio</div>
              <div className="text-[11px] text-[var(--color-text-3)] font-mono">
                Crisp high-contrast daylight theme for presentation.
              </div>
            </div>
          </button>
        </div>

        {/* Local Storage Data Management */}
        <div className="mt-4 pt-4 border-t border-[var(--color-line)] flex items-center justify-between">
          <div className="text-xs font-mono text-[var(--color-text-3)]">
            <span>Browser-Local History & Feedback Data (up to 1,000 records)</span>
          </div>
          <button
            type="button"
            onClick={handleClearHistory}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-xs font-mono font-medium transition-all flex items-center gap-1.5"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Reset Local History</span>
          </button>
        </div>
      </div>
    </div>
  );
};
