'use client';

import React from 'react';
import {
  Activity,
  Layers,
  BarChart3,
  History,
  Settings,
  Sun,
  Moon,
  Zap,
} from 'lucide-react';
import type { HealthResponse } from '@/types';

export type HudTab = 'analyzer' | 'architecture' | 'benchmarks' | 'history' | 'settings';

interface NeuralHudNavbarProps {
  currentTab: HudTab;
  onTabChange: (tab: HudTab) => void;
  health: HealthResponse | null;
  isBackendHealthy: boolean | null;
  useTta: boolean;
  onToggleTta: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  historyCount: number;
}

export const NeuralHudNavbar: React.FC<NeuralHudNavbarProps> = ({
  currentTab,
  onTabChange,
  health,
  isBackendHealthy,
  useTta,
  onToggleTta,
  theme,
  onToggleTheme,
  historyCount,
}) => {
  return (
    <header className="hud-navbar sticky top-0 z-50 w-full border-b border-[var(--hud-card-border)] bg-[var(--color-bg)]/90 backdrop-blur-md">
      <div className="hud-navbar-inner mx-auto flex max-w-[1920px] items-center justify-between px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-3">
        {/* Brand & Live Telemetry Pulse */}
        <div className="hud-brand-wrap flex items-center gap-3">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full overflow-hidden p-[1.5px] bg-gradient-to-br from-[var(--hud-cyan)] via-[var(--hud-purple)] to-amber-400 shadow-[0_0_16px_rgba(0,240,255,0.35)] group">
            <img
              src="/foodvision-logo.png"
              alt="FoodVision AI Emblem"
              className="h-full w-full object-cover rounded-full transition-transform duration-300 group-hover:scale-110"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold tracking-wider text-sm sm:text-base text-[var(--color-text)]">
                FOODVISION<span className="text-[var(--hud-cyan)]">.AI</span>
              </span>
              <span className="rounded border border-[var(--hud-purple)]/30 bg-[var(--hud-purple-dim)] px-1.5 py-0.5 text-[10px] font-mono tracking-widest text-[var(--hud-purple)]">
                NEURAL HUD
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[var(--color-text-3)] font-mono">
              <span className="flex items-center gap-1.5">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    isBackendHealthy === true
                      ? 'bg-emerald-400 shadow-[0_0_8px_#34D399]'
                      : isBackendHealthy === false
                      ? 'bg-rose-500 shadow-[0_0_8px_#F87171]'
                      : 'bg-amber-400 animate-pulse'
                  }`}
                />
                {isBackendHealthy === true
                  ? `${health?.architecture || 'ConvNeXt-Tiny'} [${health?.device?.toUpperCase() || 'CPU'}]`
                  : isBackendHealthy === false
                  ? 'OFFLINE'
                  : 'CONNECTING...'}
              </span>
              <span className="hidden md:inline text-[var(--color-line-strong)]">|</span>
              <span className="hidden md:inline">101 CLASSES</span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="hud-nav-tabs flex items-center gap-1 rounded-xl border border-[var(--hud-card-border)] bg-[var(--color-surface-1)]/80 p-1">
          <button
            onClick={() => onTabChange('analyzer')}
            className={`hud-tab-item flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-mono font-medium transition-all ${
              currentTab === 'analyzer'
                ? 'bg-[var(--hud-cyan-dim)] text-[var(--hud-cyan)] border border-[var(--hud-cyan)]/40 shadow-sm'
                : 'text-[var(--color-text-2)] hover:text-[var(--color-text)]'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>[01] ANALYZER</span>
          </button>
          <button
            onClick={() => onTabChange('architecture')}
            className={`hud-tab-item flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-mono font-medium transition-all ${
              currentTab === 'architecture'
                ? 'bg-[var(--hud-cyan-dim)] text-[var(--hud-cyan)] border border-[var(--hud-cyan)]/40 shadow-sm'
                : 'text-[var(--color-text-2)] hover:text-[var(--color-text)]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>[02] ARCHITECTURE</span>
          </button>
          <button
            onClick={() => onTabChange('benchmarks')}
            className={`hud-tab-item flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-mono font-medium transition-all ${
              currentTab === 'benchmarks'
                ? 'bg-[var(--hud-cyan-dim)] text-[var(--hud-cyan)] border border-[var(--hud-cyan)]/40 shadow-sm'
                : 'text-[var(--color-text-2)] hover:text-[var(--color-text)]'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>[03] BENCHMARKS</span>
          </button>
          <button
            onClick={() => onTabChange('history')}
            className={`hud-tab-item flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-mono font-medium transition-all ${
              currentTab === 'history'
                ? 'bg-[var(--hud-cyan-dim)] text-[var(--hud-cyan)] border border-[var(--hud-cyan)]/40 shadow-sm'
                : 'text-[var(--color-text-2)] hover:text-[var(--color-text)]'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>[04] LOGS</span>
            {historyCount > 0 && (
              <span className="rounded-full bg-[var(--hud-purple)] px-1.5 py-0.2 text-[10px] text-white">
                {historyCount}
              </span>
            )}
          </button>
          <button
            onClick={() => onTabChange('settings')}
            className={`hud-tab-item flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-mono font-medium transition-all ${
              currentTab === 'settings'
                ? 'bg-[var(--hud-cyan-dim)] text-[var(--hud-cyan)] border border-[var(--hud-cyan)]/40 shadow-sm'
                : 'text-[var(--color-text-2)] hover:text-[var(--color-text)]'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            <span>[05] SYSTEM</span>
          </button>
        </nav>

        {/* Controls: TTA Toggle & Theme Switcher */}
        <div className="flex items-center gap-2">
          {/* TTA Mode Switch */}
          <button
            onClick={onToggleTta}
            title={useTta ? 'Test-Time Augmentation Active (2x forward passes)' : 'Standard Single Forward Pass'}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-mono transition-all ${
              useTta
                ? 'border-[var(--hud-cyan)] bg-[var(--hud-cyan-dim)] text-[var(--hud-cyan)] shadow-[0_0_12px_rgba(0,240,255,0.25)]'
                : 'border-[var(--color-line)] text-[var(--color-text-3)] hover:border-[var(--color-line-strong)]'
            }`}
          >
            <Zap className={`h-3 w-3 ${useTta ? 'text-[var(--hud-cyan)]' : 'text-[var(--color-text-3)]'}`} />
            <span>TTA {useTta ? 'ON' : 'OFF'}</span>
          </button>

          {/* Theme switch */}
          <button
            onClick={onToggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-2)] hover:text-[var(--color-text)] transition-colors"
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
};
