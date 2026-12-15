'use client';

import React from 'react';
import {
  Database,
  HardDrive,
  FileText,
  Bookmark,
  TrendingUp,
  User,
  ShieldAlert,
  ShieldCheck,
  Check,
  X,
  Server,
} from 'lucide-react';
import type { PrivacyInventoryResponse, PrivacyInventoryItem } from '@/types/nutrition';

interface DataInventoryCardProps {
  inventory: PrivacyInventoryResponse | null;
  isLoading: boolean;
  error?: string | null;
  onRefresh?: () => void;
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  nutrition_profile: <User className="w-4 h-4 text-emerald-400" />,
  meal_logs: <FileText className="w-4 h-4 text-cyan-400" />,
  saved_meal_plans: <Bookmark className="w-4 h-4 text-purple-400" />,
  nutrition_analytics: <TrendingUp className="w-4 h-4 text-amber-400" />,
};

export const DataInventoryCard: React.FC<DataInventoryCardProps> = ({
  inventory,
  isLoading,
  error,
  onRefresh,
}) => {
  return (
    <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-line)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-cyan-400" />
            <h3 className="text-base font-bold text-[var(--color-text)]">
              Personal Data Inventory &amp; Storage Transparency
            </h3>
          </div>
          <p className="text-xs text-[var(--color-text-3)]">
            Detailed breakdown of what personal nutrition data is stored on this system
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="px-3 py-1.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] hover:border-cyan-400 text-xs text-[var(--color-text-2)] hover:text-[var(--color-text)] transition-colors cursor-pointer"
            >
              Refresh
            </button>
          )}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs text-[var(--color-text-2)] font-mono">
            <HardDrive className="w-3.5 h-3.5 text-cyan-400" />
            <span>{inventory?.storage_type || 'Local SQLite Database'}</span>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="py-8 text-center text-xs text-[var(--color-text-3)] animate-pulse">
          Loading personal data inventory...
        </div>
      ) : error ? (
        <div className="py-6 text-center text-xs text-rose-400">
          {error}
        </div>
      ) : !inventory ? (
        <div className="py-6 text-center text-xs text-rose-400">
          Unable to inspect data inventory.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Storage Architecture Disclosure */}
          <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3.5 text-xs text-[var(--color-text-3)] space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-[var(--color-text-2)]">
              <Server className="w-4 h-4 text-cyan-400" />
              <span>Local Single-User Architecture Disclosure</span>
            </div>
            <p className="leading-relaxed text-[11px]">
              FoodVision AI stores personal records in a local server-managed SQLite database file (
              <code className="text-cyan-300 font-mono text-[10px]">{inventory.database_path}</code>).
              Records are partitioned by profile ID <span className="font-mono text-cyan-300">"{inventory.profile_id}"</span>.
              The application does not use external cloud synchronization, third-party analytics trackers,
              or remote user telemetry.
            </p>
          </div>

          {/* Inventory Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--color-line)] text-[var(--color-text-3)]">
                  <th className="py-2.5 px-3 font-semibold">Category</th>
                  <th className="py-2.5 px-3 font-semibold">What is Stored &amp; Purpose</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Records</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Exportable</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Deletable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {inventory.items.map((item: PrivacyInventoryItem) => (
                  <tr key={item.category} className="hover:bg-[var(--color-surface-2)] transition-colors">
                    <td className="py-3 px-3 font-semibold text-[var(--color-text)] whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {CATEGORY_ICONS[item.category] || <FileText className="w-4 h-4 text-cyan-400" />}
                        <span>{item.display_name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[var(--color-text-2)] leading-relaxed">
                      {item.description}
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-[var(--color-text)]">
                      {item.record_count}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {item.is_exportable ? (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 text-[10px] font-semibold border border-emerald-500/30">
                          <Check className="w-3 h-3" /> Yes
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-zinc-500/10 text-zinc-400 text-[10px] font-semibold">
                          <X className="w-3 h-3" /> No
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {item.is_deletable ? (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-cyan-500/10 text-cyan-400 text-[10px] font-semibold border border-cyan-500/30">
                          <Check className="w-3 h-3" /> Yes
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-zinc-500/10 text-zinc-400 text-[10px] font-semibold"
                          title="Derived dynamically from meal logs; updates automatically"
                        >
                          Derived
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-between items-center text-xs text-[var(--color-text-3)] pt-2 border-t border-[var(--color-line)] font-mono">
            <span>Total stored personal records:</span>
            <span className="font-bold text-[var(--color-text)]">{inventory.total_user_records}</span>
          </div>
        </div>
      )}
    </div>
  );
};
