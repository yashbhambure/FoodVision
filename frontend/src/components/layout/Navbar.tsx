/**
 * frontend/src/components/layout/Navbar.tsx
 * Top navigation bar with verified health telemetry, theme toggle,
 * motion toggle, and accessible touch/keyboard controls.
 */

import React, { useState } from 'react';
import {
  Activity,
  BarChart2,
  Cpu,
  History,
  Menu,
  Moon,
  Sun,
  Utensils,
  X,
} from 'lucide-react';
import { useTheme } from '../../context/useTheme';
import type { HealthResponse, NavigationTab } from '../../types';

interface NavbarProps {
  currentTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  isBackendHealthy: boolean | null;
  healthInfo?: HealthResponse | null;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  isBackendHealthy,
  healthInfo,
}) => {
  const { theme, toggleTheme, reducedMotion, toggleReducedMotion } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { id: NavigationTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <Utensils className="w-4 h-4" /> },
    { id: 'analyzer', label: 'Food Analyzer', icon: <Cpu className="w-4 h-4" /> },
    { id: 'history', label: 'History', icon: <History className="w-4 h-4" /> },
    { id: 'insights', label: 'Model Insights', icon: <BarChart2 className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Cpu className="w-4 h-4" /> },
  ];

  const handleTabClick = (tab: NavigationTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  const statusLabel =
    isBackendHealthy === true
      ? `${healthInfo?.architecture || 'ConvNeXt-Tiny'} · ${healthInfo?.device?.toUpperCase() || 'CPU'} · Ready`
      : isBackendHealthy === false
      ? 'Backend Offline (Retrying)'
      : 'Connecting to API...';

  return (
    <header className="sticky top-0 z-40 w-full glass-panel border-b border-subtle transition-colors">
      <div className="app-container h-14 flex items-center justify-between">
        {/* Brand Logo & Title */}
        <button
          onClick={() => handleTabClick('overview')}
          className="flex items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 rounded-[8px] min-h-[44px] py-1"
          type="button"
        >
          <div className="w-8 h-8 rounded-[8px] bg-indigo-600 flex items-center justify-center text-white shrink-0">
            <Utensils className="w-4 h-4" />
          </div>

          <div className="flex items-center gap-2">
            <span className="font-semibold text-base tracking-tight text-primary">
              FoodVision
            </span>
            <span className="text-xs font-mono font-medium px-1.5 py-0.5 rounded-[8px] bg-black/5 dark:bg-white/5 border border-subtle text-secondary">
              v2
            </span>
          </div>
        </button>

        {/* Desktop Navigation Links (Visible on lg screens >= 1024px) */}
        <nav className="hidden lg:flex items-center gap-1">
          {navItems.map((item) => {
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleTabClick(item.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-[8px] text-sm font-medium transition-colors min-h-[44px] ${
                  isActive
                    ? 'bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 border border-indigo-600/20'
                    : 'text-secondary hover:text-primary hover:bg-black/5 dark:hover:bg-white/5 border border-transparent'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Status Indicators & Controls */}
        <div className="flex items-center gap-2">
          {/* Live API Health Status Indicator (Visible on wide xl screens >= 1280px) */}
          <div
            className="hidden xl:flex items-center gap-2 px-2.5 py-1 rounded-[8px] text-xs font-mono border border-subtle bg-black/5 dark:bg-white/5 min-h-[36px]"
            title={statusLabel}
            role="status"
            aria-live="polite"
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isBackendHealthy === true
                  ? 'bg-emerald-500'
                  : isBackendHealthy === false
                  ? 'bg-rose-500'
                  : 'bg-amber-500'
              }`}
            />
            <span className="text-secondary truncate max-w-[200px]">
              {statusLabel}
            </span>
          </div>

          {/* Reduced Motion Toggle Button */}
          <button
            onClick={toggleReducedMotion}
            aria-label={reducedMotion ? 'Enable interface motion' : 'Reduce interface motion'}
            title={reducedMotion ? 'Motion is paused. Click to enable' : 'Motion is active. Click to reduce'}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 min-h-[44px] rounded-[8px] border text-xs font-medium transition-colors ${
              reducedMotion
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                : 'border-subtle text-secondary hover:text-primary hover:bg-black/5 dark:hover:bg-white/5'
            }`}
            type="button"
          >
            <Activity className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Motion: {reducedMotion ? 'Off' : 'On'}</span>
          </button>

          {/* Theme Toggle Button */}
          <button
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[8px] border border-subtle text-secondary hover:text-primary hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            type="button"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-600" />
            )}
          </button>

          {/* Mobile Menu Hamburger (Visible on screens < 1024px) */}
          <button
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[8px] border border-subtle text-secondary hover:text-primary"
            type="button"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu (Visible when open on < 1024px) */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-subtle px-4 pt-2 pb-4 space-y-1 glass-panel-elevated">
          {navItems.map((item) => {
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleTabClick(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 min-h-[44px] rounded-[8px] text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 border border-indigo-600/20'
                    : 'text-secondary hover:text-primary hover:bg-black/5 dark:hover:bg-white/5'
                }`}
                type="button"
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-2 border-t border-subtle flex items-center justify-between text-xs text-secondary px-1 min-h-[44px]">
            <span>Status:</span>
            <span className="font-mono">{statusLabel}</span>
          </div>
        </div>
      )}
    </header>
  );
};
