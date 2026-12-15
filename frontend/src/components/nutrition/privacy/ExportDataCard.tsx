'use client';

import React, { useState } from 'react';
import {
  Download,
  FileJson,
  FileSpreadsheet,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Loader2,
  HardDriveDownload,
} from 'lucide-react';
import { ExportOptionsDialog } from './ExportOptionsDialog';
import {
  exportNutritionDataBlob,
  exportNutritionDataJson,
} from '@/services/nutritionApi';
import type { CsvExportSection } from '@/types/nutrition';

export const ExportDataCard: React.FC = () => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const triggerBrowserDownload = (blob: Blob, filename: string) => {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  const handleQuickJsonExport = async () => {
    setLoadingAction('quick-json');
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const data = await exportNutritionDataJson({
        include_profile: true,
        include_meal_logs: true,
        include_saved_plans: true,
        include_analytics: true,
      });
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      triggerBrowserDownload(blob, `foodvision-nutrition-export-${timestamp}.json`);
      setSuccessMessage('Full JSON snapshot downloaded successfully.');
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'JSON export failed.');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleQuickCsvExport = async (section: CsvExportSection = 'meal_logs') => {
    setLoadingAction(`csv-${section}`);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const { blob, filename } = await exportNutritionDataBlob({
        format: 'csv',
        section,
      });
      const timestamp = new Date().toISOString().slice(0, 10);
      triggerBrowserDownload(blob, filename || `foodvision-${section}-${timestamp}.csv`);
      setSuccessMessage(`CSV dataset (${section}.csv) downloaded successfully.`);
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'CSV export failed.');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleCustomJsonExport = async (options: {
    include_profile: boolean;
    include_meal_logs: boolean;
    include_saved_plans: boolean;
    include_analytics: boolean;
  }) => {
    setLoadingAction('custom-json');
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const data = await exportNutritionDataJson(options);
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      triggerBrowserDownload(blob, `foodvision-nutrition-export-${timestamp}.json`);
      setSuccessMessage('Custom JSON snapshot downloaded successfully.');
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Custom export failed.');
      throw err;
    } finally {
      setLoadingAction(null);
    }
  };

  const handleCustomCsvExport = async (section: CsvExportSection) => {
    await handleQuickCsvExport(section);
  };

  return (
    <div className="app-panel p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-line)] pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <HardDriveDownload className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[var(--color-text)]">
              Data Export & Portability
            </h3>
            <p className="text-xs text-[var(--color-text-3)] font-mono">
              Export your complete personal data in open, standard formats at any time.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsDialogOpen(true)}
          className="min-h-[44px] flex items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--color-text)] hover:border-cyan-400 hover:text-cyan-300 transition-colors self-start sm:self-auto cursor-pointer"
        >
          <Sliders className="h-4 w-4" />
          <span>Advanced Export Options</span>
        </button>
      </div>

      {successMessage && (
        <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-xs flex items-center gap-2 font-mono">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs flex items-center gap-2 font-mono">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Quick Export Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Quick JSON */}
        <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] hover:border-cyan-500/40 transition-colors flex flex-col justify-between space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
                <FileJson className="h-4 w-4 text-cyan-400" />
                Full JSON Snapshot
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                RECOMMENDED
              </span>
            </div>
            <p className="text-xs text-[var(--color-text-3)] leading-relaxed">
              Complete archive containing user profile, dietary constraints, full meal history, saved meal plans, and recent 7-day progress analytics in a single structured JSON file.
            </p>
          </div>

          <button
            type="button"
            onClick={handleQuickJsonExport}
            disabled={loadingAction !== null}
            className="min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 hover:bg-cyan-500/25 text-cyan-300 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
          >
            {loadingAction === 'quick-json' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Exporting JSON...</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>Download All Data (JSON)</span>
              </>
            )}
          </button>
        </div>

        {/* Quick CSV */}
        <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] hover:border-emerald-500/40 transition-colors flex flex-col justify-between space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
                <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
                Meal History (CSV)
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                RFC 4180
              </span>
            </div>
            <p className="text-xs text-[var(--color-text-3)] leading-relaxed">
              Tabular spreadsheet of every logged meal entry with date, category, consumed portion (g), calories, and full macro/micro breakdown. Ready for Excel or Google Sheets.
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleQuickCsvExport('meal_logs')}
            disabled={loadingAction !== null}
            className="min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
          >
            {loadingAction === 'csv-meal_logs' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Exporting CSV...</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>Download Meal Logs (CSV)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Format Guarantees & Transparency */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs font-mono">
        <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
          <span className="text-[10px] text-[var(--color-text-3)] block mb-1">LOCAL EXPORT</span>
          <span className="text-[var(--color-text-2)]">Direct from SQLite; no network transit or telemetry.</span>
        </div>
        <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
          <span className="text-[10px] text-[var(--color-text-3)] block mb-1">NULL / ZERO SEPARATION</span>
          <span className="text-[var(--color-text-2)]">Measured zeros (<code className="text-cyan-300">0.0</code>) separated from missing (<code className="text-cyan-300">null</code>).</span>
        </div>
        <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
          <span className="text-[10px] text-[var(--color-text-3)] block mb-1">DATA OWNERSHIP</span>
          <span className="text-[var(--color-text-2)]">100% user-owned and exportable at any time.</span>
        </div>
      </div>

      <ExportOptionsDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onExportJson={handleCustomJsonExport}
        onExportCsv={handleCustomCsvExport}
        isExporting={loadingAction?.startsWith('custom-') || false}
      />
    </div>
  );
};
