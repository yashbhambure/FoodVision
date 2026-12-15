'use client';

import React, { useRef } from 'react';
import { Camera, Compass, Layers } from 'lucide-react';

interface DiscoveryNavigationProps {
  activeTab: 'gallery' | 'search' | 'explorer';
  onTabChange: (tab: 'gallery' | 'search' | 'explorer') => void;
  resultCount?: number;
}

export const DiscoveryNavigation: React.FC<DiscoveryNavigationProps> = ({
  activeTab,
  onTabChange,
  resultCount,
}) => {
  const tabs = [
    {
      id: 'gallery' as const,
      label: 'Explore Gallery',
      icon: <Compass className="w-4 h-4" />,
      description: '160 curated reference dishes',
    },
    {
      id: 'search' as const,
      label: 'Visual Search',
      icon: <Camera className="w-4 h-4" />,
      description: 'Upload an image & find matches',
    },
    {
      id: 'explorer' as const,
      label: 'Food Explorer',
      icon: <Layers className="w-4 h-4" />,
      description: 'Filter by cuisine & category',
    },
  ];

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    let targetIndex = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      targetIndex = (index + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      targetIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      targetIndex = 0;
    } else if (e.key === 'End') {
      targetIndex = tabs.length - 1;
    }

    if (targetIndex !== -1) {
      e.preventDefault();
      onTabChange(tabs[targetIndex].id);
      tabRefs.current[targetIndex]?.focus();
    }
  };

  return (
    <div className="w-full border-b border-[var(--card-border)] pb-4">
      <div
        role="tablist"
        aria-label="Discovery view navigation"
        className="flex flex-wrap items-center gap-2 sm:gap-3 p-1.5 rounded-2xl bg-[var(--color-surface-1)] border border-[var(--card-border)]"
      >
        {tabs.map((tab, idx) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              role="tab"
              id={`discovery-tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls={`discovery-panel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onTabChange(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`min-h-[44px] flex-1 min-w-[140px] flex items-center justify-center sm:justify-start gap-2.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                isActive
                  ? 'bg-[var(--accent-cyan-dim)] text-[var(--color-text-accent)] border border-[var(--accent-cyan)]/40 shadow-xs'
                  : 'text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] border border-transparent'
              }`}
            >
              <span className={isActive ? 'text-[var(--accent-cyan)]' : 'text-[var(--color-text-3)]'}>
                {tab.icon}
              </span>
              <div className="text-left">
                <span className="block font-semibold">{tab.label}</span>
                <span className="hidden md:block text-[10px] text-[var(--color-text-3)] font-normal">
                  {tab.description}
                </span>
              </div>
              {tab.id === 'search' && resultCount !== undefined && resultCount > 0 && (
                <span className="ml-auto rounded-full bg-[var(--accent-cyan)]/20 px-2 py-0.5 text-[10px] font-mono text-[var(--accent-cyan)] font-bold">
                  {resultCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

