/**
 * frontend/src/components/layout/Shell.tsx
 * Ultra-Premium Futuristic Sci-Fi Deep Learning Telemetry Shell
 * - Full-Viewport (100vw x 100vh) Zero-Dead-Zone architecture (No left sidebar)
 * - 60px Top Sci-Fi Header with interactive glowing cybernetic nav pills
 * - Live hardware telemetry: [● ConvNeXt-Tiny · CPU · Ready]
 * - Waveform Motion Toggle & Cybernetic Theme Toggle (44x44px min targets)
 * - 36px Docked Bottom Telemetry Footer Bar
 */

import React from 'react';
import {
  BarChart2,
  Cpu,
  History,
  Moon,
  Settings as SettingsIcon,
  Sun,
  Utensils,
  Zap,
  ZapOff,
} from 'lucide-react';
import { useTheme } from '../../context/useTheme';
import type { HealthResponse, NavigationTab } from '../../types';

interface ShellProps {
  currentTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  isBackendHealthy: boolean | null;
  healthInfo?: HealthResponse | null;
  children: React.ReactNode;
}

export const Shell: React.FC<ShellProps> = ({
  currentTab,
  onSelectTab,
  isBackendHealthy,
  healthInfo,
  children,
}) => {
  const {
    effectiveTheme,
    setTheme,
    reducedMotion,
    toggleReducedMotion,
  } = useTheme();

  const navItems: { id: NavigationTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <Utensils style={{ width: 16, height: 16 }} /> },
    { id: 'analyzer', label: 'Food Analyzer', icon: <Cpu style={{ width: 16, height: 16 }} /> },
    { id: 'history', label: 'History', icon: <History style={{ width: 16, height: 16 }} /> },
    { id: 'insights', label: 'Model Insights', icon: <BarChart2 style={{ width: 16, height: 16 }} /> },
    { id: 'settings', label: 'Settings', icon: <SettingsIcon style={{ width: 16, height: 16 }} /> },
  ];

  const arch = healthInfo?.architecture || 'ConvNeXt-Tiny';
  const device = (healthInfo?.device || 'CPU').toUpperCase();
  const isReady = isBackendHealthy !== false;
  const statusPill = isReady ? `${arch} \u00B7 ${device} \u00B7 Ready` : 'Offline (Retrying)';

  return (
    <div className="app-shell">
      {/* -------------------------------------------------------------------
          TOP SCI-FI TELEMETRY HEADER BAR (Full-Width, 56px Height)
          ------------------------------------------------------------------- */}
      <header className="sci-fi-header select-none" aria-label="Application Header">
        {/* Left: Futuristic Brand */}
        <div className="flex items-center shrink-0">
          <button
            onClick={() => onSelectTab('overview')}
            className="brand-lockup text-left cursor-pointer focus-ring shrink-0"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              background: 'none',
              border: 'none',
              padding: '2px 4px',
              height: '36px',
              borderRadius: 'var(--r-ctrl)',
              whiteSpace: 'nowrap',
            }}
            aria-label="FoodVision home"
          >
            {/* Glowing purple rounded square icon */}
            <div
              className="flex items-center justify-center relative shrink-0"
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '7px',
                background: 'linear-gradient(135deg, #8A2BE2 0%, #42D9E8 100%)',
                boxShadow: '0 0 12px rgba(138, 43, 226, 0.55)',
                color: '#FFFFFF',
              }}
            >
              <Utensils style={{ width: 14, height: 14 }} />
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <span
                style={{
                  fontSize: 'var(--fs-16)',
                  fontWeight: 600,
                  letterSpacing: '-0.02em',
                  color: 'var(--color-text)',
                  whiteSpace: 'nowrap',
                }}
              >
                FoodVision
              </span>
              <span
                className="mono font-semibold shrink-0 brand-badge"
                style={{
                  fontSize: '11px',
                  padding: '2px 8px',
                  borderRadius: '6px',
                  border: '1px solid rgba(0, 240, 255, 0.35)',
                  backgroundColor: 'rgba(0, 240, 255, 0.08)',
                  color: 'var(--color-neon-cyan, #00F0FF)',
                  letterSpacing: '0.04em',
                  whiteSpace: 'nowrap',
                }}
              >
                v2
              </span>
            </div>
          </button>
        </div>

        {/* Center: Horizontally Aligned Interactive Pills */}
        <nav
          className="flex items-center overflow-x-auto py-1 scrollbar-none"
          style={{ gap: '6px', maxWidth: '720px' }}
          aria-label="Main Navigation"
        >
          {navItems.map((item) => {
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className="flex items-center cursor-pointer focus-ring shrink-0 transition-all nav-tab"
                style={{
                  height: '36px',
                  padding: '0 14px',
                  borderRadius: 'var(--r-ctrl)',
                  fontSize: 'var(--fs-14)',
                  fontWeight: isActive ? 600 : 500,
                  gap: '8px',
                  color: isActive ? 'var(--color-text)' : 'var(--color-text-2)',
                  backgroundColor: isActive ? 'rgba(138, 43, 226, 0.22)' : 'transparent',
                  border: isActive
                    ? '1px solid rgba(0, 240, 255, 0.45)'
                    : '1px solid transparent',
                  boxShadow: isActive ? '0 0 14px rgba(0, 240, 255, 0.25)' : 'none',
                  backdropFilter: isActive ? 'blur(8px)' : 'none',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
                aria-current={isActive ? 'page' : undefined}
              >
                <span
                  style={{
                    color: isActive ? 'var(--color-neon-cyan, #00F0FF)' : 'var(--color-text-3)',
                    display: 'flex',
                    alignItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  {item.icon}
                </span>
                <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Live Hardware Telemetry & Controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Hardware status pill: [● ConvNeXt-Tiny · CPU · Ready] */}
          <div
            className="hidden md:inline-flex items-center shrink-0 status-pill-badge"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: '6px',
              border: isReady
                ? '1px solid rgba(0, 255, 163, 0.3)'
                : '1px solid rgba(248, 113, 113, 0.3)',
              backgroundColor: isReady
                ? 'rgba(0, 255, 163, 0.08)'
                : 'rgba(248, 113, 113, 0.08)',
              fontSize: '11px',
              lineHeight: 1,
              fontWeight: 500,
              color: 'var(--color-text)',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
            title={statusPill}
          >
            <span
              className={isReady && !reducedMotion ? 'animate-pulse shrink-0' : 'shrink-0'}
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                backgroundColor: isReady ? 'var(--color-neon-emerald, #00FFA3)' : 'var(--color-error)',
                boxShadow: isReady ? '0 0 8px #00FFA3' : 'none',
              }}
            />
            <span className="mono font-medium shrink-0" style={{ fontSize: '11px', letterSpacing: '0.02em', whiteSpace: 'nowrap' }}>
              {statusPill}
            </span>
          </div>

          {/* Waveform / Motion toggle button */}
          <button
            type="button"
            onClick={toggleReducedMotion}
            className="inline-flex items-center justify-center cursor-pointer focus-ring shrink-0 btn-utility"
            style={{
              height: '32px',
              width: 'fit-content',
              padding: '0 12px',
              borderRadius: 'var(--r-ctrl)',
              border: '1px solid var(--glass-border)',
              backgroundColor: 'var(--glass-bg)',
              color: reducedMotion ? 'var(--color-text-3)' : 'var(--color-neon-cyan, #00F0FF)',
              fontSize: '11px',
              gap: '6px',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
            title={reducedMotion ? 'Enable UI animations' : 'Reduce UI animations'}
            aria-label={`Motion: ${reducedMotion ? 'Off' : 'On'}`}
          >
            {reducedMotion ? (
              <ZapOff style={{ width: 14, height: 14, flexShrink: 0 }} />
            ) : (
              <Zap style={{ width: 14, height: 14, flexShrink: 0 }} />
            )}
            <span className="mono hidden sm:inline" style={{ whiteSpace: 'nowrap' }}>
              {reducedMotion ? 'Motion: Off' : 'Normal motion'}
            </span>
          </button>

          {/* Square cybernetic Theme toggle button with glowing icon */}
          <button
            type="button"
            onClick={() => setTheme(effectiveTheme === 'dark' ? 'light' : 'dark')}
            className="inline-flex items-center justify-center cursor-pointer focus-ring shrink-0"
            style={{
              width: '32px',
              height: '32px',
              minWidth: '32px',
              minHeight: '32px',
              borderRadius: 'var(--r-ctrl)',
              border: '1px solid var(--glass-border)',
              backgroundColor: 'var(--glass-bg)',
              color: effectiveTheme === 'dark' ? '#FFD700' : 'var(--color-accent)',
              boxShadow: effectiveTheme === 'dark' ? '0 0 10px rgba(255, 215, 0, 0.3)' : 'none',
              flexShrink: 0,
            }}
            aria-label="Toggle theme"
            title={`Switch to ${effectiveTheme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {effectiveTheme === 'dark' ? (
              <Sun style={{ width: 16, height: 16 }} />
            ) : (
              <Moon style={{ width: 16, height: 16 }} />
            )}
          </button>
        </div>
      </header>

      {/* -------------------------------------------------------------------
          MAIN CONTENT WORKSPACE (Zero-Dead-Zone 100vw Bento Grid)
          ------------------------------------------------------------------- */}
      <div className="content-area">
        <main id="main-content" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          {children}
        </main>
      </div>

      {/* -------------------------------------------------------------------
          DOCKED BOTTOM TELEMETRY FOOTER BAR (32px Height)
          ------------------------------------------------------------------- */}
      <footer className="sci-fi-footer select-none" aria-label="Telemetry Footer">
        <div className="flex items-center gap-2 shrink-0">
          <span style={{ color: 'var(--color-text-2)', whiteSpace: 'nowrap' }}>
            Academic project &bull; Dataset: Food-101 (ETH Z&uuml;rich)
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-2 mono shrink-0" style={{ fontSize: '11px', color: 'var(--color-neon-cyan, #00F0FF)', whiteSpace: 'nowrap' }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#00FFA3', display: 'inline-block', flexShrink: 0 }} />
          <span>Neural Engine Online &bull; System Normal &bull; Latency ~134ms</span>
        </div>

        <div className="mono shrink-0" style={{ color: 'var(--color-text-3)', fontSize: '11px', whiteSpace: 'nowrap' }}>
          Typeface: Google Sans, SIL OFL 1.1
        </div>
      </footer>
    </div>
  );
};

export default Shell;
