'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  RotateCcw,
  Trash2,
  Lock,
  Database,
  CheckCircle2,
  AlertCircle,
  FileText,
  ArrowLeft,
} from 'lucide-react';
import Link from 'next/link';
import { DataInventoryCard } from './DataInventoryCard';
import { ExportDataCard } from './ExportDataCard';
import { ResetNutritionProfileDialog } from './ResetNutritionProfileDialog';
import { DeleteAllUserDataDialog } from './DeleteAllUserDataDialog';
import {
  fetchPrivacyInventory,
  resetNutritionProfile,
  deleteAllUserData,
  exportNutritionDataJson,
} from '@/services/nutritionApi';
import type { PrivacyInventoryResponse } from '@/types/nutrition';

export const PrivacySettingsView: React.FC = () => {
  const [inventory, setInventory] = useState<PrivacyInventoryResponse | null>(null);
  const [isLoadingInventory, setIsLoadingInventory] = useState(true);
  const [inventoryError, setInventoryError] = useState<string | null>(null);

  // Dialog states
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const [isPurgeDialogOpen, setIsPurgeDialogOpen] = useState(false);
  const [isPurging, setIsPurging] = useState(false);

  const [feedbackMessage, setFeedbackMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadInventory = useCallback(async () => {
    setIsLoadingInventory(true);
    setInventoryError(null);
    try {
      const data = await fetchPrivacyInventory();
      setInventory(data);
    } catch (err: unknown) {
      setInventoryError(err instanceof Error ? err.message : 'Failed to load storage inventory.');
    } finally {
      setIsLoadingInventory(false);
    }
  }, []);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const handleResetProfileConfirm = async () => {
    setIsResetting(true);
    setFeedbackMessage(null);
    try {
      const res = await resetNutritionProfile();
      setFeedbackMessage({
        type: 'success',
        text: res.message || 'Nutrition profile reset successfully to baseline targets. Consumed meal logs and saved plans remain intact.',
      });
      await loadInventory();
    } catch (err: unknown) {
      setFeedbackMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to reset profile.',
      });
      throw err;
    } finally {
      setIsResetting(false);
    }
  };

  const handleDeleteAllUserDataConfirm = async (phrase: string) => {
    setIsPurging(true);
    setFeedbackMessage(null);
    try {
      const res = await deleteAllUserData(phrase);
      setFeedbackMessage({
        type: 'success',
        text: `All user data permanently deleted. Purged ${res.meal_logs_deleted} meal logs and ${res.saved_plans_deleted} saved plans.`,
      });
      await loadInventory();
    } catch (err: unknown) {
      setFeedbackMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete user data.',
      });
      throw err;
    } finally {
      setIsPurging(false);
    }
  };

  const handleExportBeforeDelete = async () => {
    try {
      const data = await exportNutritionDataJson();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `foodvision-pre-deletion-backup-${timestamp}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch {
      setFeedbackMessage({
        type: 'error',
        text: 'Pre-deletion export failed. Please verify server connection.',
      });
    }
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-12">
      {/* Navigation Breadcrumb */}
      <div className="flex items-center gap-2 text-xs font-mono text-[var(--color-text-3)]">
        <Link
          href="/settings"
          className="hover:text-cyan-400 transition-colors flex items-center gap-1.5"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>System Settings</span>
        </Link>
        <span>/</span>
        <span className="text-[var(--color-text)]">Privacy & Data Management</span>
      </div>

      {/* Main Header */}
      <div className="app-panel p-5 sm:p-6 relative overflow-hidden">
        <div className="corner-bracket corner-tl" />
        <div className="corner-bracket corner-tr" />
        <div className="corner-bracket corner-bl" />
        <div className="corner-bracket corner-br" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="badge-tag badge-cyan">LOCAL DATA GOVERNANCE</span>
              <span className="badge-tag badge-purple">RFC 4180 / JSON EXPORT</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-text)]">
              Privacy, Data Portability & Deletion
            </h1>
            <p className="mt-1 text-xs text-[var(--color-text-2)] max-w-xl">
              Inspect your stored nutrition data inventory, export full snapshots or tabular spreadsheets, reset profile configurations, or permanently purge personal records.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent-cyan)] bg-cyan-500/10 border border-cyan-500/20 px-3.5 py-2 rounded-xl self-start sm:self-auto">
            <Lock className="h-4 w-4" />
            <span>LOCAL-FIRST SQLITE</span>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackMessage && (
        <div
          className={`p-4 rounded-xl border text-xs font-mono flex items-center gap-2.5 animate-in fade-in duration-200 ${
            feedbackMessage.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
          }`}
        >
          {feedbackMessage.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedbackMessage.text}</span>
        </div>
      )}

      {/* Section 1: Storage Inventory */}
      <DataInventoryCard
        inventory={inventory}
        isLoading={isLoadingInventory}
        error={inventoryError}
        onRefresh={loadInventory}
      />

      {/* Section 2: Data Export */}
      <ExportDataCard />

      {/* Section 3: Deletion & Reset Management */}
      <div className="app-panel p-5 sm:p-6 space-y-5">
        <div className="border-b border-[var(--color-line)] pb-3">
          <h3 className="text-base font-semibold text-[var(--color-text)]">
            Data Deletion & Profile Reset
          </h3>
          <p className="text-xs text-[var(--color-text-3)] font-mono">
            Granular controls to reset settings or permanently remove personal data.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Profile Reset Card */}
          <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] hover:border-amber-500/30 transition-colors flex flex-col justify-between space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
                  <RotateCcw className="h-4 w-4 text-amber-400" />
                  Reset Profile Settings
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  PRESERVES LOGS
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-3)] leading-relaxed">
                Restores daily calorie & macro targets, physical metrics, preferred categories, and dietary restrictions to default settings. Consumed meal logs and saved meal plans are completely preserved.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsResetDialogOpen(true)}
              className="min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl bg-amber-500/15 border border-amber-500/30 hover:bg-amber-500/25 text-amber-300 text-xs font-semibold transition-all cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset Profile to Defaults...</span>
            </button>
          </div>

          {/* Full Purge Card */}
          <div className="p-4 rounded-xl border border-rose-500/30 bg-[var(--color-surface-1)] hover:border-rose-500/50 transition-colors flex flex-col justify-between space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-rose-400">
                  <Trash2 className="h-4 w-4" />
                  Permanently Delete All Data
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-400 border border-rose-500/30">
                  IRREVERSIBLE
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-3)] leading-relaxed">
                Permanently deletes every meal history entry, saved meal plan, personalized target, and dietary constraint from your local SQLite database in an ACID-verified transaction.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsPurgeDialogOpen(true)}
              className="min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl bg-rose-500/15 border border-rose-500/30 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold transition-all cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete All Personal Data...</span>
            </button>
          </div>
        </div>
      </div>

      {/* Section 4: Architecture & Privacy Principles */}
      <div className="app-panel p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[var(--color-text)]">
          <ShieldCheck className="h-4 w-4 text-[var(--accent-emerald)]" />
          <span>FOODVISION AI PRIVACY & DATA TRANSPARENCY ARCHITECTURE</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
          <div className="rounded-xl bg-[var(--color-surface-1)] p-3.5 border border-[var(--color-line)] space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--color-text)]">
              <Database className="h-3.5 w-3.5 text-cyan-400" />
              <span>100% Local SQLite</span>
            </div>
            <p className="text-[11px] text-[var(--color-text-3)] leading-relaxed font-mono">
              All meal logs, recipes, and preferences are stored locally in your SQLite database. No external databases, no cloud synchronization.
            </p>
          </div>

          <div className="rounded-xl bg-[var(--color-surface-1)] p-3.5 border border-[var(--color-line)] space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--color-text)]">
              <Lock className="h-3.5 w-3.5 text-emerald-400" />
              <span>Zero Cloud Tracking</span>
            </div>
            <p className="text-[11px] text-[var(--color-text-3)] leading-relaxed font-mono">
              FoodVision AI contains zero advertising trackers, third-party analytics scripts, or telemetry beacons. Your dietary data never leaves your machine.
            </p>
          </div>

          <div className="rounded-xl bg-[var(--color-surface-1)] p-3.5 border border-[var(--color-line)] space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--color-text)]">
              <FileText className="h-3.5 w-3.5 text-purple-400" />
              <span>Informational Use Only</span>
            </div>
            <p className="text-[11px] text-[var(--color-text-3)] leading-relaxed font-mono">
              All calculated targets, analytics, and meal insights are for informational reference only and do not constitute clinical or medical advice.
            </p>
          </div>
        </div>
      </div>

      {/* Reset Profile Modal */}
      <ResetNutritionProfileDialog
        isOpen={isResetDialogOpen}
        onClose={() => setIsResetDialogOpen(false)}
        onConfirm={handleResetProfileConfirm}
        isResetting={isResetting}
      />

      {/* Purge All Data Modal */}
      <DeleteAllUserDataDialog
        isOpen={isPurgeDialogOpen}
        onClose={() => setIsPurgeDialogOpen(false)}
        onConfirm={handleDeleteAllUserDataConfirm}
        onExportBeforeDelete={handleExportBeforeDelete}
        isDeleting={isPurging}
      />
    </div>
  );
};
