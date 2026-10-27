'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BarChart2,
  Cpu,
  History,
  Menu,
  Moon,
  Sparkles,
  Sun,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import type { HealthResponse } from '@/types';
import { fetchHealth } from '@/services/api';

interface NavbarProps {
  health?: HealthResponse | null;
  isBackendHealthy?: boolean | null;
  useTta?: boolean;
  onToggleTta?: () => void;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  historyCount?: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  health: propHealth,
  isBackendHealthy: propBackendHealthy,
  useTta = false,
  onToggleTta,
  theme: propTheme,
  onToggleTheme,
  historyCount = 0,
}) => {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [localHealth, setLocalHealth] = useState<HealthResponse | null>(null);
  const [localHealthy, setLocalHealthy] = useState<boolean | null>(null);
  const [localTheme, setLocalTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('foodvision_theme');
        if (stored === 'light' || stored === 'dark') return stored;
      } catch {}
    }
    return 'dark';
  });

  useEffect(() => {
    if (propHealth === undefined) {
      fetchHealth(3000)
        .then((res) => {
          setLocalHealth(res);
          setLocalHealthy(res.status === 'healthy' || res.status === 'ok');
        })
        .catch(() => {
          setLocalHealthy(false);
        });
    }
  }, [propHealth]);

  const activeTheme = propTheme || localTheme;
  const health = propHealth !== undefined ? propHealth : localHealth;
  const isBackendHealthy = propBackendHealthy !== undefined ? propBackendHealthy : localHealthy;

  const handleToggleTheme = () => {
    if (onToggleTheme) {
      onToggleTheme();
      return;
    }
    const next = activeTheme === 'dark' ? 'light' : 'dark';
    setLocalTheme(next);
    try {
      localStorage.setItem('foodvision_theme', next);
      if (next === 'light') {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
      } else {
        document.documentElement.classList.remove('light');
        document.documentElement.classList.add('dark');
      }
    } catch {}
  };

  const navItems = [
    { href: '/', label: 'Overview', icon: <Sparkles className="w-4 h-4" /> },
    { href: '/analyzer', label: 'Analyzer', icon: <Activity className="w-4 h-4" /> },
    { href: '/dishes', label: 'My dishes', icon: <Utensils className="w-4 h-4" /> },
    { href: '/history', label: 'History', icon: <History className="w-4 h-4" />, count: historyCount },
    { href: '/insights', label: 'Insights', icon: <BarChart2 className="w-4 h-4" /> },
    { href: '/settings', label: 'Settings', icon: <Cpu className="w-4 h-4" /> },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[var(--cyber-card-border)] bg-[var(--color-bg)]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1920px] items-center justify-between px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-2.5">
        {/* Brand & Live Status Pulse */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-3 min-h-[44px] min-w-[44px] py-1 rounded-xl focus:outline-hidden"
          >
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full overflow-hidden p-[1.5px] bg-gradient-to-br from-[var(--cyber-cyan)] via-[var(--cyber-purple)] to-amber-400 shadow-[0_0_16px_rgba(0,240,255,0.35)] group">
              <img
                src="/foodvision-logo.png"
                alt="FoodVision Emblem"
                className="h-full w-full object-cover rounded-full transition-transform duration-300 group-hover:scale-110"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-wider text-sm sm:text-base text-[var(--color-text)]">
                  FOODVISION<span className="text-[var(--cyber-cyan)]">.AI</span>
                </span>
                <span className="rounded border border-[var(--cyber-purple)]/30 bg-[var(--cyber-purple-dim)] px-1.5 py-0.5 text-[10px] font-mono tracking-widest text-[var(--cyber-purple)]">
                  v2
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
          </Link>
        </div>

        {/* Desktop 6-Item Navigation (All Targets >= 44px) */}
        <nav className="hidden lg:flex items-center gap-1 rounded-xl border border-[var(--cyber-card-border)] bg-[var(--color-surface-1)]/80 p-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`min-h-[44px] min-w-[44px] flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-mono font-medium transition-all ${
                  isActive
                    ? 'bg-[var(--cyber-cyan-dim)] text-[var(--cyber-cyan)] border border-[var(--cyber-cyan)]/40 shadow-sm'
                    : 'text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)]/50'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.count !== undefined && item.count > 0 && (
                  <span className="ml-1 rounded-full bg-[var(--cyber-purple-dim)] border border-[var(--cyber-purple)]/30 px-1.5 py-0.2 text-[9px] text-[var(--cyber-purple)]">
                    {item.count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Tools: Theme & TTA Toggles (>= 44px) */}
        <div className="flex items-center gap-2">
          {onToggleTta && (
            <button
              type="button"
              onClick={onToggleTta}
              className={`min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl border text-xs font-mono font-medium transition-all flex items-center gap-1.5 ${
                useTta
                  ? 'border-[var(--cyber-cyan)]/40 bg-[var(--cyber-cyan-dim)] text-[var(--cyber-cyan)]'
                  : 'border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-3)] hover:text-[var(--color-text-2)]'
              }`}
              title="Test-Time Augmentation (5-crop ensemble)"
            >
              <Zap className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">TTA</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleTheme}
            className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:border-[var(--cyber-cyan)]/40 transition-all flex items-center justify-center cursor-pointer"
            title={`Switch to ${activeTheme === 'dark' ? 'light' : 'dark'} mode`}
            aria-label={`Switch to ${activeTheme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {activeTheme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-400" />}
          </button>

          {/* Mobile Menu Toggle (Visible < 1024px, >= 44px target) */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden min-h-[44px] min-w-[44px] p-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text)] flex items-center justify-center"
            aria-label="Open navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer (>= 44px targets for each item) */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[var(--cyber-card-border)] bg-[var(--color-bg)]/95 px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`min-h-[44px] w-full flex items-center justify-between rounded-xl px-4 py-3 text-xs font-mono font-medium transition-all ${
                  isActive
                    ? 'bg-[var(--cyber-cyan-dim)] text-[var(--cyber-cyan)] border border-[var(--cyber-cyan)]/40'
                    : 'text-[var(--color-text-2)] hover:bg-[var(--color-surface-2)]'
                }`}
              >
                <div className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </div>
                {item.count !== undefined && item.count > 0 && (
                  <span className="rounded-full bg-[var(--cyber-purple-dim)] border border-[var(--cyber-purple)]/30 px-2 py-0.5 text-[10px] text-[var(--cyber-purple)]">
                    {item.count}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
};
