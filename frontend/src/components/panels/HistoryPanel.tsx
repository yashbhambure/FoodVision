'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  HelpCircle,
  Search,
  Trash2,
  Utensils,
  X,
  XCircle,
} from 'lucide-react';
import { FOOD_101_CLASSES } from '@/constants/food101Classes';
import {
  computeFieldTestStats,
  deleteLocalHistoryRecord,
  exportHistoryToCsv,
  exportHistoryToJson,
  recordFeedback,
  type LocalHistoryRecord,
  type StructuredFeedbackReference,
} from '@/services/localFeedback';
import type { TaughtDishItem } from '@/types';

interface HistoryPanelProps {
  history: LocalHistoryRecord[];
  onHistoryChange: (updated: LocalHistoryRecord[]) => void;
  onClearAll: () => void;
  taughtDishes?: TaughtDishItem[];
  quotaWarning?: string | null;
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  history,
  onHistoryChange,
  onClearAll,
  taughtDishes = [],
  quotaWarning,
}) => {
  const [pickerOpenForId, setPickerOpenForId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'labelled' | 'unlabelled'>('all');

  // Accessibility: Escape key listener for picker modal
  useEffect(() => {
    if (!pickerOpenForId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPickerOpenForId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pickerOpenForId]);

  // Compute live field test stats
  const stats = useMemo(() => computeFieldTestStats(history), [history]);

  // Filtered history list
  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      if (activeFilter === 'labelled') return Boolean(item.feedback);
      if (activeFilter === 'unlabelled') return !item.feedback;
      return true;
    });
  }, [history, activeFilter]);

  // Handle Yes / Not sure feedback
  const handleSimpleDecision = (id: string, decision: 'yes' | 'not_sure') => {
    const res = recordFeedback(id, decision, null);
    if (res.success) {
      onHistoryChange(res.history);
    }
  };

  // Handle No feedback with selected reference
  const handleSelectReference = (ref: StructuredFeedbackReference) => {
    if (!pickerOpenForId) return;
    const res = recordFeedback(pickerOpenForId, 'no', ref);
    if (res.success) {
      onHistoryChange(res.history);
    }
    setPickerOpenForId(null);
    setSearchQuery('');
  };

  const handleDeleteItem = (id: string) => {
    const updated = deleteLocalHistoryRecord(id);
    onHistoryChange(updated);
  };

  // Filter dishes for picker
  const filteredClasses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return FOOD_101_CLASSES;
    return FOOD_101_CLASSES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const filteredTaught = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return taughtDishes;
    return taughtDishes.filter((d) => d.name.toLowerCase().includes(q));
  }, [taughtDishes, searchQuery]);

  // Download exports
  const handleExportCsv = () => {
    const csv = exportHistoryToCsv(history);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `foodvision_field_test_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const json = exportHistoryToJson(history);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `foodvision_field_test_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Quota Exceeded Alert */}
      {quotaWarning && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 sm:p-5 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-[var(--color-text-2)] leading-relaxed">
            <span className="font-semibold text-amber-300 font-mono block mb-0.5">
              Storage Quota Alert
            </span>
            {quotaWarning}
          </div>
        </div>
      )}

      {/* ===================================================================
          YOUR FIELD TEST: EMPIRICAL BENCHMARK COMPARISON PANEL
          =================================================================== */}
      <div className="app-panel p-5 sm:p-6 relative overflow-hidden">
        <div className="corner-bracket corner-tl" />
        <div className="corner-bracket corner-tr" />
        <div className="corner-bracket corner-bl" />
        <div className="corner-bracket corner-br" />

        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-4 mb-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="badge-tag badge-cyan">BROWSER-LOCAL</span>
              <span className="badge-tag badge-purple">FIELD TEST</span>
            </div>
            <h2 className="text-xl font-semibold text-[var(--color-text)] tracking-tight mt-1.5">
              Your Field Test
            </h2>
            <p className="text-xs text-[var(--color-text-2)] mt-0.5">
              Evaluate real-world model accuracy on your own photos with rigorous statistical confidence bounds.
            </p>
          </div>

          {/* Export Actions (>= 44px targets) */}
          <div className="flex items-center gap-2.5 self-start lg:self-auto">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={history.length === 0}
              className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono font-medium text-[var(--color-text)] hover:border-[var(--accent-cyan)] transition-all flex items-center gap-2 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              disabled={history.length === 0}
              className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono font-medium text-[var(--color-text)] hover:border-[var(--accent-purple)] transition-all flex items-center gap-2 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5 text-[var(--accent-purple)]" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        {/* Small Sample Size Warning */}
        {stats.has_insufficient_sample_warning && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 sm:p-4 mb-6 flex items-center gap-3">
            <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
            <span className="text-xs text-[var(--color-text-2)] font-mono">
              Fewer than 30 photos labelled ({stats.total_labelled}/30). Confidence intervals are wide. Label more specimens for statistical certainty.
            </span>
          </div>
        )}

        {/* Side-by-Side: Your Field Test vs Official Benchmark */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-6 items-stretch">
          {/* Left: Your Field Test */}
          <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 sm:p-6 space-y-4 flex flex-col">
            <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3.5">
              <span className="font-mono text-xs text-[var(--accent-cyan)] uppercase font-semibold">
                Your Photo Feedback
              </span>
              <span className="font-mono text-xs text-[var(--color-text-3)]">
                {stats.total_labelled} labelled ({stats.yes_count} correct / {stats.no_count} wrong / {stats.not_sure_count} unsure)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3.5 text-center">
              <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
                <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">
                  Top-1 Accuracy
                </span>
                <span className="text-2xl font-mono font-semibold text-[var(--accent-cyan)] block mt-1">
                  {stats.top1_accuracy_pct}
                </span>
                <span className="text-xs font-mono text-[var(--color-text-3)] block mt-1">
                  95% CI: [{stats.top1_wilson.low_pct}, {stats.top1_wilson.high_pct}]
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
                <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">
                  Top-5 Hit Rate
                </span>
                <span className="text-2xl font-mono font-semibold text-[var(--accent-emerald)] block mt-1">
                  {stats.top5_hit_rate_pct}
                </span>
                <span className="text-xs font-mono text-[var(--color-text-3)] block mt-1">
                  {stats.top5_hits} of {stats.top5_eligible_count} eligible photos
                </span>
              </div>
            </div>

            {/* Confidence Band Performance Breakdown */}
            <div className="space-y-2 pt-2">
              <span className="text-xs font-mono text-[var(--color-text-3)] uppercase block font-medium">
                Accuracy by Confidence Band
              </span>
              <div className="space-y-2 font-mono text-xs">
                {stats.accuracy_by_band.map((b) => (
                  <div
                    key={b.band}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)]"
                  >
                    <span className="text-[var(--color-text-2)]">{b.band}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[var(--color-text-3)] text-xs">
                        n={b.total_labelled}
                      </span>
                      <span className="font-semibold text-[var(--color-text)] w-12 text-right">
                        {b.accuracy_pct}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Out-of-Distribution Shares */}
            <div className="grid grid-cols-2 gap-3 pt-2 font-mono text-xs text-[var(--color-text-3)] mt-auto">
              <div className="p-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)]">
                <span>Not in list: </span>
                <span className="text-[var(--color-text)] font-semibold">
                  {stats.not_in_list_count} ({stats.not_in_list_share_pct})
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)]">
                <span>Not food: </span>
                <span className="text-[var(--color-text)] font-semibold">
                  {stats.not_food_count} ({stats.not_food_share_pct})
                </span>
              </div>
            </div>
          </div>

          {/* Right: Official Model Benchmark Baseline */}
          <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 sm:p-6 space-y-4 flex flex-col">
            <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3.5">
              <span className="font-mono text-xs text-[var(--accent-purple)] uppercase font-semibold">
                Official Benchmark (ETH Zürich Food-101)
              </span>
              <span className="font-mono text-xs text-[var(--color-text-3)]">
                Official Test Split · Local CPU
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3.5 text-center">
              <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
                <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">
                  Top-1 Benchmark
                </span>
                <span className="text-2xl font-mono font-semibold text-[var(--accent-purple)] block mt-1">
                  89.76%
                </span>
                <span className="text-xs font-mono text-[var(--color-text-3)] block mt-1">
                  22,665 / 25,250 correct
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
                <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">
                  Top-5 Benchmark
                </span>
                <span className="text-2xl font-mono font-semibold text-[var(--accent-emerald)] block mt-1">
                  98.18%
                </span>
                <span className="text-xs font-mono text-[var(--color-text-3)] block mt-1">
                  24,790 / 25,250 hits
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[var(--color-surface-2)] p-3.5 border border-[var(--color-line)] space-y-2.5 text-xs text-[var(--color-text-2)] font-mono">
              <div className="flex justify-between">
                <span className="text-[var(--color-text-3)]">Test Set Sample Size</span>
                <span className="text-[var(--color-text)] font-semibold">25,250 images</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-text-3)]">Macro F1 Score</span>
                <span className="text-[var(--color-text)] font-semibold">89.73%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-text-3)]">Guardrail Floor</span>
                <span className="text-amber-400 font-semibold">40% Confidence</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-text-3)]">Execution Environment</span>
                <span className="text-[var(--color-text)] font-semibold">Local CPU (fp32)</span>
              </div>
            </div>

            {/* Common Mistakes List */}
            {stats.common_mistakes.length > 0 && (
              <div className="pt-2 space-y-2 mt-auto">
                <span className="text-xs font-mono text-[var(--color-text-3)] uppercase block font-medium">
                  Most Frequent Misclassifications
                </span>
                <div className="space-y-1.5 font-mono text-xs">
                  {stats.common_mistakes.slice(0, 4).map((m) => (
                    <div
                      key={`${m.predicted}-${m.actual}`}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)]"
                    >
                      <span className="text-[var(--color-text)]">
                        {m.predicted} → {m.actual}
                      </span>
                      <span className="text-rose-400 font-semibold">{m.count}x</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ===================================================================
          HISTORY LIST & LABELLING WORKFLOW
          =================================================================== */}
      <div className="app-panel p-5 sm:p-6 relative overflow-hidden">
        <div className="corner-bracket corner-tl" />
        <div className="corner-bracket corner-tr" />
        <div className="corner-bracket corner-bl" />
        <div className="corner-bracket corner-br" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-4 mb-5">
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-semibold text-[var(--color-text)] tracking-tight">
              Prediction History
            </h3>
            <span className="text-xs font-mono text-[var(--color-text-3)]">
              {history.length} / 1,000 specimens
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Filter buttons (>= 44px targets) */}
            <div className="inline-flex rounded-xl p-1 bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono">
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className={`min-h-[44px] min-w-[60px] px-3.5 py-1.5 rounded-lg transition-all ${
                  activeFilter === 'all'
                    ? 'bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] font-semibold'
                    : 'text-[var(--color-text-2)] hover:text-[var(--color-text)]'
                }`}
              >
                All ({history.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('labelled')}
                className={`min-h-[44px] min-w-[80px] px-3.5 py-1.5 rounded-lg transition-all ${
                  activeFilter === 'labelled'
                    ? 'bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] font-semibold'
                    : 'text-[var(--color-text-2)] hover:text-[var(--color-text)]'
                }`}
              >
                Labelled ({stats.total_labelled})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('unlabelled')}
                className={`min-h-[44px] min-w-[80px] px-3.5 py-1.5 rounded-lg transition-all ${
                  activeFilter === 'unlabelled'
                    ? 'bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] font-semibold'
                    : 'text-[var(--color-text-2)] hover:text-[var(--color-text)]'
                }`}
              >
                Pending ({history.length - stats.total_labelled})
              </button>
            </div>

            {history.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="min-h-[44px] min-w-[44px] px-3.5 py-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-xs font-mono font-medium transition-all flex items-center gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            )}
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="p-8 sm:p-12 text-center text-xs text-[var(--color-text-3)] font-mono">
            {history.length === 0
              ? 'No history yet. Analyze dishes on the Analyzer page to record predictions.'
              : 'No history items match the selected filter.'}
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredHistory.map((item) => {
              const fb = item.feedback;
              return (
                <div
                  key={item.id}
                  className="p-4 sm:p-4.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] hover:border-[var(--color-line-strong)] transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  {/* Left: Thumbnail & Prediction Info */}
                  <div className="flex items-center gap-3.5">
                    {item.preview_url ? (
                      <img
                        src={item.preview_url}
                        alt={item.predicted_class}
                        className="h-14 w-14 rounded-lg object-cover border border-[var(--color-line)] shrink-0"
                      />
                    ) : (
                      <div className="h-14 w-14 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-center justify-center text-[var(--color-text-3)] shrink-0">
                        <Utensils className="h-6 w-6" />
                      </div>
                    )}

                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-base text-[var(--color-text)]">
                          {item.predicted_class}
                        </h4>
                        <span className="text-xs font-mono font-semibold text-[var(--accent-cyan)]">
                          {item.confidence_percentage}
                        </span>
                        {item.is_low_confidence && (
                          <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                            Low Conf
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-[var(--color-text-3)] font-mono mt-0.5">
                        <span>{new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        <span>·</span>
                        <span>{item.inference_time_ms.toFixed(0)} ms</span>
                        {item.matched_taught_dish_name && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-400">Custom Dish Match</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Feedback Buttons (>= 44px touch targets) & Status */}
                  <div className="flex items-center gap-2 self-end md:self-auto">
                    {/* Status badge if already labelled */}
                    {fb && (
                      <div className="mr-2 text-right">
                        {fb.decision === 'yes' && (
                          <span className="inline-flex items-center gap-1 text-xs font-mono text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Correct</span>
                          </span>
                        )}
                        {fb.decision === 'no' && (
                          <span className="inline-flex items-center gap-1 text-xs font-mono text-rose-400">
                            <XCircle className="h-3.5 w-3.5" />
                            <span>
                              {fb.reference ? fb.reference.name_snapshot : 'Incorrect'}
                            </span>
                          </span>
                        )}
                        {fb.decision === 'not_sure' && (
                          <span className="inline-flex items-center gap-1 text-xs font-mono text-amber-400">
                            <HelpCircle className="h-3.5 w-3.5" />
                            <span>Not sure</span>
                          </span>
                        )}
                      </div>
                    )}

                    {/* Yes Button (>= 44px) */}
                    <button
                      type="button"
                      onClick={() => handleSimpleDecision(item.id, 'yes')}
                      className={`min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl text-xs font-mono font-medium transition-all flex items-center gap-1.5 ${
                        fb?.decision === 'yes'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                          : 'border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-emerald-400 hover:border-emerald-500/40'
                      }`}
                      title="Yes, the prediction is correct"
                    >
                      <Check className="h-4 w-4" />
                      <span>Yes</span>
                    </button>

                    {/* No Button (>= 44px) -> opens searchable picker */}
                    <button
                      type="button"
                      onClick={() => setPickerOpenForId(item.id)}
                      className={`min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl text-xs font-mono font-medium transition-all flex items-center gap-1.5 ${
                        fb?.decision === 'no'
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/50'
                          : 'border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-rose-400 hover:border-rose-500/40'
                      }`}
                      title="No, the prediction is wrong (select correct dish)"
                    >
                      <X className="h-4 w-4" />
                      <span>No</span>
                    </button>

                    {/* Not sure Button (>= 44px) */}
                    <button
                      type="button"
                      onClick={() => handleSimpleDecision(item.id, 'not_sure')}
                      className={`min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl text-xs font-mono font-medium transition-all flex items-center gap-1.5 ${
                        fb?.decision === 'not_sure'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                          : 'border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)] hover:text-amber-400'
                      }`}
                      title="Not sure about this dish"
                    >
                      <HelpCircle className="h-4 w-4" />
                    </button>

                    {/* Delete item button (>= 44px) */}
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item.id)}
                      className="min-h-[44px] min-w-[44px] p-2 rounded-xl text-[var(--color-text-3)] hover:text-rose-400 hover:bg-rose-500/10 transition-all flex items-center justify-center ml-1"
                      title="Delete record"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ===================================================================
          SEARCHABLE DISH PICKER MODAL (FOR "NO" FEEDBACK)
          =================================================================== */}
      {pickerOpenForId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dish-picker-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPickerOpenForId(null);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] shadow-2xl p-5 sm:p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3.5">
              <div>
                <h3 id="dish-picker-modal-title" className="text-base font-semibold text-[var(--color-text)]">
                  What was the actual food?
                </h3>
                <p className="text-xs text-[var(--color-text-3)] font-mono mt-0.5">
                  Search 101 taxonomy classes, custom dishes, or specify non-food.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpenForId(null)}
                aria-label="Close actual food selector dialog"
                className="min-h-[44px] min-w-[44px] p-2 text-[var(--color-text-3)] hover:text-[var(--color-text)] flex items-center justify-center cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Search Input (>= 44px target) */}
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-text-3)]" />
              <input
                type="text"
                placeholder="Search dish name (e.g. Pizza, Macaroni and Cheese)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] placeholder-[var(--color-text-3)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)]"
              />
            </div>

            {/* Special Categories */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  handleSelectReference({
                    kind: 'not_in_list',
                    id: 'not_in_list',
                    name_snapshot: 'Not in the list',
                  })
                }
                className="min-h-[44px] p-3 rounded-xl border border-[var(--accent-purple)]/30 bg-[var(--accent-purple-dim)] hover:bg-[var(--accent-purple-dim)]/80 text-left transition-all"
              >
                <span className="text-xs font-semibold text-[var(--accent-purple)] block">
                  Not in the list
                </span>
                <span className="text-xs text-[var(--color-text-3)] block mt-0.5">
                  Offers &quot;Teach this dish&quot;
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleSelectReference({
                    kind: 'not_food',
                    id: 'not_food',
                    name_snapshot: 'Not food',
                  })
                }
                className="min-h-[44px] p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-left transition-all"
              >
                <span className="text-xs font-semibold text-rose-400 block">Not food</span>
                <span className="text-xs text-[var(--color-text-3)] block mt-0.5">
                  Out-of-distribution object
                </span>
              </button>
            </div>

            {/* Scrollable list of dishes */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-[220px]">
              {/* Custom Taught Dishes Section */}
              {filteredTaught.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-xs font-mono uppercase text-emerald-400 font-semibold block pt-1">
                    Your Custom Taught Dishes
                  </span>
                  {filteredTaught.map((dish) => (
                    <button
                      key={dish.id}
                      type="button"
                      onClick={() =>
                        handleSelectReference({
                          kind: 'taught',
                          id: dish.id,
                          name_snapshot: dish.name,
                        })
                      }
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg bg-[var(--color-surface-2)] hover:bg-[var(--color-surface-3)] text-left flex items-center justify-between text-xs text-[var(--color-text)] transition-all"
                    >
                      <span>{dish.name}</span>
                      <span className="text-xs font-mono text-emerald-400">Custom</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Food-101 Dishes Section */}
              <div className="space-y-1.5">
                <span className="text-xs font-mono uppercase text-[var(--color-text-3)] font-semibold block pt-1">
                  Food-101 Benchmark Dishes ({filteredClasses.length})
                </span>
                {filteredClasses.map((dish) => (
                  <button
                    key={dish.id}
                    type="button"
                    onClick={() =>
                      handleSelectReference({
                        kind: 'food101',
                        id: dish.id,
                        name_snapshot: dish.name,
                      })
                    }
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg bg-[var(--color-surface-2)] hover:bg-[var(--color-surface-3)] text-left flex items-center justify-between text-xs text-[var(--color-text)] transition-all"
                  >
                    <span>{dish.name}</span>
                    <span className="text-xs font-mono text-[var(--color-text-3)]">{dish.id}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* "Teach this dish" CTA banner */}
            <div className="pt-3 border-t border-[var(--color-line)] flex items-center justify-between">
              <span className="text-xs text-[var(--color-text-3)] font-mono">
                Don&apos;t see your dish?
              </span>
              <Link
                href="/dishes"
                onClick={() => setPickerOpenForId(null)}
                className="min-h-[44px] px-3 py-2 text-xs font-mono font-medium text-[var(--accent-cyan)] hover:underline flex items-center gap-1.5"
              >
                <span>Teach this dish</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
