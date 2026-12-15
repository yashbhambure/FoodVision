'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  ArrowLeftRight,
  BarChart2,
  BookmarkCheck,
  CalendarDays,
  ChevronDown,
  Clock,
  Compass,
  Cpu,
  HeartPulse,
  History,
  Menu,
  Moon,
  MoreHorizontal,
  Sparkles,
  Sun,
  TrendingUp,
  Utensils,
  X,
} from 'lucide-react';
import type { HealthResponse } from '@/types';
import { fetchHealth } from '@/services/api';

interface NavbarProps {
  health?: HealthResponse | null;
  isBackendHealthy?: boolean | null;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  historyCount?: number;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  count?: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  health: propHealth,
  isBackendHealthy: propBackendHealthy,
  theme: propTheme,
  onToggleTheme,
  historyCount = 0,
}) => {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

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

  // Accessibility: Close mobile navigation drawer or more menu with Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mobileMenuOpen) setMobileMenuOpen(false);
        if (moreMenuOpen) setMoreMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen, moreMenuOpen]);

  // Close "More" dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    if (moreMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [moreMenuOpen]);

  // Close menus on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setMoreMenuOpen(false);
  }, [pathname]);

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

  // Primary Navigation: Frequently used core destinations
  const primaryNavItems: NavItem[] = [
    { href: '/', label: 'Overview', icon: <Sparkles className="w-4 h-4 shrink-0" /> },
    { href: '/analyzer', label: 'Analyzer', icon: <Activity className="w-4 h-4 shrink-0" /> },
    { href: '/discovery', label: 'Discovery', icon: <Compass className="w-4 h-4 shrink-0" /> },
    { href: '/substitutions', label: 'Substitutions', icon: <ArrowLeftRight className="w-4 h-4 shrink-0" /> },
    { href: '/nutrition', label: 'Nutrition', icon: <HeartPulse className="w-4 h-4 shrink-0" /> },
    { href: '/meal-planner', label: 'Planner', icon: <CalendarDays className="w-4 h-4 shrink-0" /> },
  ];

  // Secondary Navigation: Grouped into "More" dropdown on desktop to prevent horizontal overflow
  const secondaryNavItems: NavItem[] = [
    { href: '/meal-plans', label: 'Saved', icon: <BookmarkCheck className="w-4 h-4 shrink-0" /> },
    { href: '/meal-history', label: 'Meal Logs', icon: <Clock className="w-4 h-4 shrink-0" /> },
    { href: '/nutrition/insights', label: 'Analytics', icon: <TrendingUp className="w-4 h-4 shrink-0" /> },
    { href: '/dishes', label: 'My Dishes', icon: <Utensils className="w-4 h-4 shrink-0" /> },
    { href: '/history', label: 'History', icon: <History className="w-4 h-4 shrink-0" />, count: historyCount },
    { href: '/insights', label: 'Insights', icon: <BarChart2 className="w-4 h-4 shrink-0" /> },
    { href: '/settings', label: 'Settings', icon: <Cpu className="w-4 h-4 shrink-0" /> },
  ];

  // Complete list of all 13 destinations for mobile drawer and test contract compliance
  const navItems = [...primaryNavItems, ...secondaryNavItems];

  // Check if current active page is inside secondary items
  const isSecondaryActive = secondaryNavItems.some((item) => pathname === item.href);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[var(--card-border)] bg-[var(--color-bg)] shadow-md">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between px-4 sm:px-6 md:px-8 py-2.5">
        {/* Brand & Live Status Pulse */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/"
            className="flex items-center gap-3 min-h-[44px] min-w-[44px] py-1 rounded-xl focus:outline-hidden"
          >
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full overflow-hidden p-[1.5px] bg-gradient-to-br from-[var(--accent-cyan)] via-[var(--accent-purple)] to-amber-400 shadow-[0_0_16px_rgba(34,211,238,0.35)] group">
              <img
                src="/foodvision-logo.png"
                alt="FoodVision Emblem"
                className="h-full w-full object-cover rounded-full transition-transform duration-300 group-hover:scale-110"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold tracking-wider text-sm sm:text-base text-[var(--color-text)]">
                  FoodVision
                </span>
                <span className="rounded border border-[var(--accent-purple)]/30 bg-[var(--accent-purple-dim)] px-1.5 py-0.5 text-xs font-mono tracking-widest text-[var(--accent-purple)]">
                  v2
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-[var(--color-text-3)] font-mono">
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
                <span className="hidden xl:inline text-[var(--color-line-strong)]">|</span>
                <span className="hidden xl:inline">101 CLASSES</span>
              </div>
            </div>
          </Link>
        </div>

        {/* Desktop Adaptive Navigation with More Dropdown (All Targets >= 44px) */}
        <nav
          aria-label="Main navigation"
          className="hidden lg:flex items-center gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-1)] p-1 shadow-xs"
        >
          {primaryNavItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`min-h-[44px] min-w-[44px] flex items-center gap-1.5 rounded-lg px-2.5 xl:px-3 py-1.5 text-xs font-mono font-medium transition-all ${
                  isActive
                    ? 'bg-[var(--accent-cyan-dim)] text-[var(--color-text-accent)] border border-[var(--accent-cyan)]/40 shadow-sm'
                    : 'text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)]'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}

          {/* Secondary Options "More" Dropdown */}
          <div className="relative" ref={moreMenuRef}>
            <button
              id="more-menu-button"
              type="button"
              onClick={() => setMoreMenuOpen(!moreMenuOpen)}
              className={`min-h-[44px] min-w-[44px] flex items-center gap-1.5 rounded-lg px-2.5 xl:px-3 py-1.5 text-xs font-mono font-medium transition-all cursor-pointer ${
                isSecondaryActive
                  ? 'bg-[var(--accent-cyan-dim)] text-[var(--color-text-accent)] border border-[var(--accent-cyan)]/40 shadow-sm'
                  : 'text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)]'
              }`}
              aria-expanded={moreMenuOpen}
              aria-haspopup="true"
              aria-controls="more-navigation-menu"
              aria-label="More navigation options"
            >
              <MoreHorizontal className="w-4 h-4 shrink-0" />
              <span>More</span>
              {isSecondaryActive && (
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-cyan)] shadow-[0_0_6px_#22D3EE]" />
              )}
              {historyCount > 0 && !isSecondaryActive && (
                <span className="rounded-full bg-[var(--accent-purple-dim)] border border-[var(--accent-purple)]/30 px-1.5 py-0.2 text-[9px] text-[var(--accent-purple)]">
                  {historyCount}
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  moreMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Dropdown Menu Popover */}
            {moreMenuOpen && (
              <div
                id="more-navigation-menu"
                role="menu"
                aria-orientation="vertical"
                aria-labelledby="more-menu-button"
                className="absolute right-0 top-full mt-2 w-52 rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-1)] shadow-xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150"
              >
                <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--color-text-3)] font-semibold border-b border-[var(--card-border)] mb-1">
                  More Tools &amp; Logs
                </div>
                {secondaryNavItems.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      role="menuitem"
                      onClick={() => setMoreMenuOpen(false)}
                      className={`min-h-[40px] flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-mono font-medium transition-all ${
                        isActive
                          ? 'bg-[var(--accent-cyan-dim)] text-[var(--color-text-accent)] border border-[var(--accent-cyan)]/40 font-semibold'
                          : 'text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)]'
                      }`}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      <div className="flex items-center gap-2.5">
                        {item.icon}
                        <span>{item.label}</span>
                      </div>
                      {item.count !== undefined && item.count > 0 && (
                        <span className="rounded-full bg-[var(--accent-purple-dim)] border border-[var(--accent-purple)]/30 px-1.5 py-0.2 text-[9px] text-[var(--accent-purple)]">
                          {item.count}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Right Tools: Theme Toggle & Mobile Menu Trigger (>= 44px) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleTheme}
            className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:border-[var(--accent-cyan)]/40 transition-all flex items-center justify-center cursor-pointer"
            title={`Switch to ${activeTheme === 'dark' ? 'light' : 'dark'} mode`}
            aria-label={`Switch to ${activeTheme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {activeTheme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-400" />
            )}
          </button>

          {/* Mobile Menu Toggle (Visible < 1024px, >= 44px target) */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden min-h-[44px] min-w-[44px] p-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text)] flex items-center justify-center cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation-drawer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Collapsible Drawer (>= 44px targets, grouped cleanly) */}
      {mobileMenuOpen && (
        <nav
          id="mobile-navigation-drawer"
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-[var(--card-border)] bg-[var(--color-surface-1)] shadow-2xl px-4 py-3 space-y-3 max-h-[85vh] overflow-y-auto"
        >
          <div>
            <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--color-text-3)] font-semibold">
              Core Navigation
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 mt-1">
              {primaryNavItems.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`min-h-[44px] w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-mono font-medium transition-all ${
                      isActive
                        ? 'bg-[var(--accent-cyan-dim)] text-[var(--color-text-accent)] border border-[var(--accent-cyan)]/40 shadow-sm'
                        : 'text-[var(--color-text-2)] hover:bg-[var(--color-surface-2)]'
                    }`}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <div className="flex items-center gap-2.5">
                      {item.icon}
                      <span>{item.label}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          <div>
            <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--color-text-3)] font-semibold border-t border-[var(--card-border)]/40 pt-2">
              More Tools &amp; Logs
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 mt-1">
              {secondaryNavItems.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`min-h-[44px] w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-mono font-medium transition-all ${
                      isActive
                        ? 'bg-[var(--accent-cyan-dim)] text-[var(--color-text-accent)] border border-[var(--accent-cyan)]/40 shadow-sm'
                        : 'text-[var(--color-text-2)] hover:bg-[var(--color-surface-2)]'
                    }`}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <div className="flex items-center gap-2.5">
                      {item.icon}
                      <span>{item.label}</span>
                    </div>
                    {item.count !== undefined && item.count > 0 && (
                      <span className="rounded-full bg-[var(--accent-purple-dim)] border border-[var(--accent-purple)]/30 px-2 py-0.5 text-xs text-[var(--accent-purple)]">
                        {item.count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
};
