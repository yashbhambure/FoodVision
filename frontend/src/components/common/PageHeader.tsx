'use client';

import React from 'react';
import { usePathname } from 'next/navigation';

function sectionName(path: string) {
  if (/^\/(nutrition|meal-)/.test(path)) return 'Nutrition';
  if (/^\/(history|dishes)/.test(path)) return 'Personal library';
  if (path.startsWith('/settings')) return 'Preferences';
  if (path.startsWith('/substitutions')) return 'Food matching';
  return 'Computer vision';
}

interface PageHeaderProps {
  /** Primary page heading */
  title: string;
  /** Concise, readable page description */
  description: string;
  /** Optional leading icon element */
  icon?: React.ReactNode;
  /** Optional single-line status or category badge(s) beside the title */
  badges?: React.ReactNode;
  /** Optional right-aligned page actions (buttons, links, selectors) */
  actions?: React.ReactNode;
  /** Optional secondary bar beneath the title row (e.g. sub-navigation tabs) */
  footer?: React.ReactNode;
  /** Optional technical note rendered unobtrusively beneath the description */
  technicalNote?: React.ReactNode;
  /** Optional extra classes on the outer header element */
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  icon,
  badges,
  actions,
  footer,
  technicalNote,
  className = '',
}) => {
  const section = sectionName(usePathname());
  return (
    <header className={`page-heading ${className}`}>
      <div className="page-heading__row">
        <div className="page-heading__intro">
          <div className="page-heading__section">
            {icon && <span aria-hidden="true">{icon}</span>}
            {section}
          </div>
          <h1>{title}</h1>
          <p>{description}</p>
          {badges && <div className="flex flex-wrap items-center gap-2">{badges}</div>}
          {technicalNote && <div className="text-xs text-[var(--color-text-3)]">{technicalNote}</div>}
        </div>

        {actions && (
          <div className="page-heading__actions">
            {actions}
          </div>
        )}
      </div>

      {footer && <div className="page-heading__footer">{footer}</div>}
    </header>
  );
};
