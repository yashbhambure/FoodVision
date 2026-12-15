'use client';

import React, { useState } from 'react';
import {
  X,
  Download,
  FileJson,
  FileSpreadsheet,
  CheckSquare,
  Square,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import type { ExportFormat, CsvExportSection } from '@/types/nutrition';

interface ExportOptionsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onExportJson: (options: {
    include_profile: boolean;
    include_meal_logs: boolean;
    include_saved_plans: boolean;
    include_analytics: boolean;
  }) => Promise<void>;
  onExportCsv: (section: CsvExportSection) => Promise<void>;
  isExporting?: boolean;
}

export const ExportOptionsDialog: React.FC<ExportOptionsDialogProps> = ({
  isOpen,
  onClose,
  onExportJson,
  onExportCsv,
  isExporting = false,
}) => {
  const [format, setFormat] = useState<ExportFormat>('json');
  const [csvSection, setCsvSection] = useState<CsvExportSection>('meal_logs');

  // JSON sections
  const [includeProfile, setIncludeProfile] = useState(true);
  const [includeMealLogs, setIncludeMealLogs] = useState(true);
  const [includeSavedPlans, setIncludeSavedPlans] = useState(true);
  const [includeAnalytics, setIncludeAnalytics] = useState(true);

  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDownload = async () => {
    setError(null);
    try {
      if (format === 'json') {
        if (!includeProfile && !includeMealLogs && !includeSavedPlans && !includeAnalytics) {
          setError('Please select at least one data section to include in the JSON export.');
          return;
        }
        await onExportJson({
          include_profile: includeProfile,
          include_meal_logs: includeMealLogs,
          include_saved_plans: includeSavedPlans,
          include_analytics: includeAnalytics,
        });
      } else {
        await onExportCsv(csvSection);
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Export failed. Please try again.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-options-title"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-[var(--color-line-strong)] bg-[var(--color-surface-1)] p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--color-line)] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Download className="h-5 w-5" />
            </div>
            <div>
              <h2 id="export-options-title" className="text-lg font-semibold text-[var(--color-text)]">
                Custom Data Export
              </h2>
              <p className="text-xs text-[var(--color-text-3)] font-mono">
                Select format and specific datasets to download.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            className="p-1.5 rounded-lg text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
            aria-label="Close export options"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs flex items-center gap-2 font-mono">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Format Selector */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-[var(--color-text-2)] uppercase tracking-wider font-mono">
            Export Format
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setFormat('json')}
              className={`p-3.5 rounded-xl border text-left transition-all flex items-center gap-3 ${
                format === 'json'
                  ? 'border-cyan-400 bg-cyan-500/10 text-[var(--color-text)]'
                  : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
              }`}
            >
              <FileJson className={`h-5 w-5 ${format === 'json' ? 'text-cyan-400' : 'text-[var(--color-text-3)]'}`} />
              <div>
                <div className="text-xs font-semibold">JSON Snapshot</div>
                <div className="text-[10px] text-[var(--color-text-3)] font-mono">Structured / Complete</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFormat('csv')}
              className={`p-3.5 rounded-xl border text-left transition-all flex items-center gap-3 ${
                format === 'csv'
                  ? 'border-cyan-400 bg-cyan-500/10 text-[var(--color-text)]'
                  : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
              }`}
            >
              <FileSpreadsheet className={`h-5 w-5 ${format === 'csv' ? 'text-cyan-400' : 'text-[var(--color-text-3)]'}`} />
              <div>
                <div className="text-xs font-semibold">CSV Spreadsheet</div>
                <div className="text-[10px] text-[var(--color-text-3)] font-mono">Excel / Sheets Table</div>
              </div>
            </button>
          </div>
        </div>

        {/* Section Options based on format */}
        {format === 'json' ? (
          <div className="space-y-2.5 rounded-xl bg-[var(--color-surface-2)] p-4 border border-[var(--color-line)]">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--color-line)]">
              <span className="text-xs font-semibold text-[var(--color-text)]">Include Data Sections</span>
              <span className="text-[10px] font-mono text-[var(--color-text-3)]">Multi-section snapshot</span>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[var(--color-text)] hover:text-cyan-300 transition-colors">
              <input
                type="checkbox"
                checked={includeProfile}
                onChange={(e) => setIncludeProfile(e.target.checked)}
                className="sr-only"
              />
              {includeProfile ? (
                <CheckSquare className="h-4 w-4 text-cyan-400 shrink-0" />
              ) : (
                <Square className="h-4 w-4 text-[var(--color-text-3)] shrink-0" />
              )}
              <span>Nutrition Profile, Targets & Dietary Constraints</span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[var(--color-text)] hover:text-cyan-300 transition-colors">
              <input
                type="checkbox"
                checked={includeMealLogs}
                onChange={(e) => setIncludeMealLogs(e.target.checked)}
                className="sr-only"
              />
              {includeMealLogs ? (
                <CheckSquare className="h-4 w-4 text-cyan-400 shrink-0" />
              ) : (
                <Square className="h-4 w-4 text-[var(--color-text-3)] shrink-0" />
              )}
              <span>Meal History & Consumed Nutrition Logs</span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[var(--color-text)] hover:text-cyan-300 transition-colors">
              <input
                type="checkbox"
                checked={includeSavedPlans}
                onChange={(e) => setIncludeSavedPlans(e.target.checked)}
                className="sr-only"
              />
              {includeSavedPlans ? (
                <CheckSquare className="h-4 w-4 text-cyan-400 shrink-0" />
              ) : (
                <Square className="h-4 w-4 text-[var(--color-text-3)] shrink-0" />
              )}
              <span>Saved Meal Plans & Planned Recipes</span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[var(--color-text)] hover:text-cyan-300 transition-colors">
              <input
                type="checkbox"
                checked={includeAnalytics}
                onChange={(e) => setIncludeAnalytics(e.target.checked)}
                className="sr-only"
              />
              {includeAnalytics ? (
                <CheckSquare className="h-4 w-4 text-cyan-400 shrink-0" />
              ) : (
                <Square className="h-4 w-4 text-[var(--color-text-3)] shrink-0" />
              )}
              <span>Progress Analytics & 7-Day Trend Summaries</span>
            </label>
          </div>
        ) : (
          <div className="space-y-2.5 rounded-xl bg-[var(--color-surface-2)] p-4 border border-[var(--color-line)]">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--color-line)]">
              <span className="text-xs font-semibold text-[var(--color-text)]">Select CSV Dataset</span>
              <span className="text-[10px] font-mono text-[var(--color-text-3)]">1 table per CSV file</span>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[var(--color-text)] hover:text-cyan-300 transition-colors">
              <input
                type="radio"
                name="csv-section"
                value="meal_logs"
                checked={csvSection === 'meal_logs'}
                onChange={() => setCsvSection('meal_logs')}
                className="accent-cyan-400"
              />
              <div>
                <div className="font-semibold">Consumed Meal History (meal_logs.csv)</div>
                <div className="text-[10px] text-[var(--color-text-3)] font-mono">
                  Full log entries with portion weights, calories, macros & micros
                </div>
              </div>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[var(--color-text)] hover:text-cyan-300 transition-colors">
              <input
                type="radio"
                name="csv-section"
                value="saved_plans"
                checked={csvSection === 'saved_plans'}
                onChange={() => setCsvSection('saved_plans')}
                className="accent-cyan-400"
              />
              <div>
                <div className="font-semibold">Saved Meal Plans (saved_plans.csv)</div>
                <div className="text-[10px] text-[var(--color-text-3)] font-mono">
                  Plan configurations, planned meal slots & recipes
                </div>
              </div>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[var(--color-text)] hover:text-cyan-300 transition-colors">
              <input
                type="radio"
                name="csv-section"
                value="profile"
                checked={csvSection === 'profile'}
                onChange={() => setCsvSection('profile')}
                className="accent-cyan-400"
              />
              <div>
                <div className="font-semibold">Nutrition Profile & Targets (nutrition_profile.csv)</div>
                <div className="text-[10px] text-[var(--color-text-3)] font-mono">
                  Physical parameters, daily macro targets & dietary restrictions
                </div>
              </div>
            </label>
          </div>
        )}

        {/* Null vs Zero explanation note */}
        <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[11px] text-[var(--color-text-3)] font-mono leading-relaxed">
          <span className="font-semibold text-[var(--color-text-2)]">Export Transparency:</span> All exports distinguish measured zero (<code className="text-cyan-300">0.0</code>) from missing / unassayed nutrients (<code className="text-cyan-300">null</code> / blank). Exported files are generated dynamically from your local SQLite database without cloud transmission.
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            className="px-4 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-semibold text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:border-[var(--color-line-strong)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={isExporting}
            className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>Download {format.toUpperCase()}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

