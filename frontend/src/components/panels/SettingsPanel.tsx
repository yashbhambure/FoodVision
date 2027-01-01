'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Zap,
  ShieldCheck,
  Moon,
  Sun,
  RefreshCw,
  Server,
  Trash2,
  Lock,
  HardDriveDownload,
  ArrowRight,
  Settings,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import type { HealthResponse } from '@/types';
import { getApiBase } from '@/services/api';
import { useHydrated } from '@/hooks/useHydrated';
import { clearAllLocalHistory } from '@/services/localFeedback';

interface SettingsPanelProps {
  health: HealthResponse | null;
  confidenceThreshold?: number;
  isBackendHealthy: boolean | null;
  onRefreshHealth: () => void;
  useTta: boolean;
  onToggleTta: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  health,
  confidenceThreshold = 0.4,
  isBackendHealthy,
  onRefreshHealth,
  useTta,
  onToggleTta,
  theme,
  onToggleTheme,
}) => {
  const hydrated = useHydrated();
  const endpoint = hydrated ? new URL(getApiBase() || '/', window.location.href).host : '…';
  const threshold = Math.round(confidenceThreshold * 100);
  const [clearedMessage, setClearedMessage] = useState<string | null>(null);

  const handleClearHistory = () => {
    if (confirm('Are you sure you want to delete all local history and field-test feedback?')) {
      clearAllLocalHistory();
      setClearedMessage('Local history and field test records cleared.');
      setTimeout(() => setClearedMessage(null), 3000);
    }
  };

  return (
    <div className="space-y-8">
      {/* Settings Header */}
      <PageHeader
        title="Settings & diagnostics"
        description="Adjust prediction settings and check the local model service."
        icon={<Settings className="w-5 h-5" />}
        actions={
          <button
            type="button"
            onClick={onRefreshHealth}
            className="min-h-[44px] min-w-[44px] flex items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] px-4 py-2 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-2)] hover:border-[var(--accent-cyan)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="h-4 w-4 text-[var(--color-text-accent)]" />
            <span>Check backend status</span>
          </button>
        }
      />

      {clearedMessage && (
        <div className="p-3.5 sm:p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs font-mono">
          {clearedMessage}
        </div>
      )}

      {/* Backend Operational Health Monitor */}
      <div className="app-panel p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-line)] pb-3">
          <span className="text-xs font-mono tracking-wider text-[var(--accent-cyan)] flex items-center gap-2 font-medium">
            <Server className="h-4 w-4" />
            Model service health
          </span>
          <span
            className={`flex items-center gap-2 text-xs font-mono font-semibold ${
              isBackendHealthy === true
                ? 'text-[var(--accent-emerald)]'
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

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5 text-xs font-mono">
          <div className="rounded-xl bg-[var(--color-surface-1)] p-3.5 sm:p-4 border border-[var(--color-line)]">
            <span className="text-xs text-[var(--color-text-3)] font-medium">ARCHITECTURE</span>
            <div className="font-semibold text-[var(--color-text)] mt-1.5">
              {health?.architecture || 'ConvNeXt-Tiny'}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--color-surface-1)] p-3.5 sm:p-4 border border-[var(--color-line)]">
            <span className="text-xs text-[var(--color-text-3)] font-medium">EXECUTION TARGET</span>
            <div className="font-semibold text-[var(--accent-cyan)] mt-1.5 uppercase">
              {health?.device || 'Local CPU (PyTorch fp32)'}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--color-surface-1)] p-3.5 sm:p-4 border border-[var(--color-line)]">
            <span className="text-xs text-[var(--color-text-3)] font-medium">TARGET CLASSES</span>
            <div className="font-semibold text-[var(--accent-purple)] mt-1.5">
              {health?.num_classes || 101} Categories
            </div>
          </div>
          <div className="rounded-xl bg-[var(--color-surface-1)] p-3.5 sm:p-4 border border-[var(--color-line)]">
            <span className="text-xs text-[var(--color-text-3)] font-medium">FASTAPI ENDPOINT</span>
            <div className="font-semibold text-[var(--color-text)] mt-1.5">
              {endpoint}
            </div>
          </div>
        </div>
      </div>

      {/* Inference & Safety Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6 items-stretch">
        {/* TTA Control */}
        <div className="app-panel p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-[var(--accent-cyan)]" />
                <h4 className="font-semibold text-sm text-[var(--color-text)]">
                  Test-Time Augmentation (TTA)
                </h4>
              </div>
              <p className="mt-2 text-xs text-[var(--color-text-3)] leading-relaxed font-mono">
                Average predictions for the original photo and its mirror image. Applies to Analyzer and Overview samples and takes more time.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={useTta}
              aria-label="Toggle Test-Time Augmentation (TTA)"
              onClick={onToggleTta}
              className={`min-h-[44px] min-w-[44px] relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden items-center p-0.5 ${
                useTta ? 'bg-[var(--accent-cyan)]' : 'bg-[var(--color-surface-3)]'
              }`}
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
        <div className="app-panel p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--accent-emerald)]" />
                <h4 className="font-semibold text-sm text-[var(--color-text)]">
                  Confidence Safety Guardrail
                </h4>
              </div>
              <span className="rounded-lg bg-[var(--accent-emerald)]/10 px-2.5 py-1 text-xs font-mono font-semibold text-[var(--accent-emerald)] border border-[var(--accent-emerald)]/20">
                {threshold}% THRESHOLD
              </span>
            </div>
            <p className="mt-2 text-xs text-[var(--color-text-3)] leading-relaxed font-mono">
              The model withholds calorie estimates below {threshold}% confidence. This threshold is set by the server.
            </p>
          </div>
          <div className="mt-4 pt-2">
            <meter min={0} max={100} value={threshold} aria-label="Model confidence threshold"
              className="w-full accent-[var(--accent-cyan)]">{threshold}%</meter>
          </div>
        </div>
      </div>

      {/* Theme & Visual Preferences */}
      <div className="app-panel p-5 sm:p-6 space-y-5">
        <div className="border-b border-[var(--color-line)] pb-3">
          <h4 className="font-semibold text-sm text-[var(--color-text)]">
            Appearance
          </h4>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <button
            type="button"
            aria-pressed={theme === 'dark'}
            onClick={() => {
              if (theme !== 'dark') onToggleTheme();
            }}
            className={`min-h-[44px] flex items-center gap-3.5 rounded-xl border p-3.5 sm:p-4 text-left transition-all cursor-pointer ${
              theme === 'dark'
                ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-dim)]/20 text-[var(--color-text)] shadow-md'
                : 'border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black text-[var(--accent-cyan)]">
              <Moon className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold">Midnight (default)</div>
              <div className="text-xs text-[var(--color-text-3)] font-mono mt-0.5">
                Dark slate surfaces with mint highlights.
              </div>
            </div>
          </button>

          <button
            type="button"
            aria-pressed={theme === 'light'}
            onClick={() => {
              if (theme !== 'light') onToggleTheme();
            }}
            className={`min-h-[44px] flex items-center gap-3.5 rounded-xl border p-3.5 sm:p-4 text-left transition-all cursor-pointer ${
              theme === 'light'
                ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-dim)]/20 text-[var(--color-text)] shadow-md'
                : 'border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-amber-500 shadow-sm">
              <Sun className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold">Daylight</div>
              <div className="text-xs text-[var(--color-text-3)] font-mono mt-0.5">
                Light surfaces with deep teal highlights.
              </div>
            </div>
          </button>
        </div>

        {/* Local Storage Data Management */}
        <div className="pt-4 border-t border-[var(--color-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs font-mono text-[var(--color-text-3)]">
            <span>Browser-Local History & Feedback Data (up to 1,000 records)</span>
          </div>
          <button
            type="button"
            onClick={handleClearHistory}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-xs font-mono font-medium transition-all flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Reset Local History</span>
          </button>
        </div>
      </div>

      {/* Personal Nutrition Privacy & Data Management */}
      <div className="app-panel p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--color-line)] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h4 className="font-semibold text-sm text-[var(--color-text)]">
                Personal Nutrition Privacy, Data Export & Deletion
              </h4>
              <p className="text-xs text-[var(--color-text-3)] font-mono mt-0.5">
                Local SQLite inventory, structured JSON snapshots, RFC 4180 CSV exports, and granular deletion controls.
              </p>
            </div>
          </div>
          <span className="badge-tag badge-cyan self-start">LOCAL-FIRST</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
          <div className="text-xs text-[var(--color-text-2)] max-w-lg leading-relaxed">
            Manage your personal food and nutrition records with complete transparency. Download complete JSON backups or tabular spreadsheets, reset baseline targets, or permanently purge stored records.
          </div>

          <Link
            href="/settings/privacy"
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 px-4 py-2 text-xs font-semibold transition-colors shadow-sm self-start sm:self-auto shrink-0"
          >
            <HardDriveDownload className="h-4 w-4" />
            <span>Manage Privacy & Data</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
