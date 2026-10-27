'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit2,
  FileUp,
  Loader2,
  Plus,
  Trash2,
  Upload,
  Utensils,
  X,
} from 'lucide-react';
import {
  addExamplesToDish,
  deleteDish,
  exportDishes,
  importDishes,
  patchDish,
  teachDish,
} from '@/services/api';
import type { PatchDishRequest, TaughtDishItem } from '@/types';

interface DishesPanelProps {
  dishes: TaughtDishItem[];
  onDishesChange: (dishes: TaughtDishItem[]) => void;
  activeCheckpointSha?: string;
}

export const DishesPanel: React.FC<DishesPanelProps> = ({
  dishes,
  onDishesChange,
  activeCheckpointSha: _activeCheckpointSha,
}) => {
  const [dishName, setDishName] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [estimatedKcal, setEstimatedKcal] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Edit modal state
  const [editingDish, setEditingDish] = useState<TaughtDishItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editKcal, setEditKcal] = useState('');

  // Add examples state
  const [addingToDish, setAddingToDish] = useState<TaughtDishItem | null>(null);
  const [extraFiles, setExtraFiles] = useState<File[]>([]);

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    // Limit to 30 files total
    const combined = [...selectedFiles, ...files].slice(0, 30);
    setSelectedFiles(combined);
  };

  const handleTeachSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dishName.trim()) {
      setStatusMessage({ type: 'error', text: 'Please enter a valid dish name.' });
      return;
    }
    if (selectedFiles.length === 0) {
      setStatusMessage({ type: 'error', text: 'Please upload at least 1 photo of this dish.' });
      return;
    }

    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      const kcalVal = estimatedKcal.trim() ? parseFloat(estimatedKcal) : undefined;
      const res = await teachDish(dishName.trim(), selectedFiles, kcalVal);
      if (res.success && res.dish) {
        onDishesChange([res.dish, ...dishes]);
        setDishName('');
        setSelectedFiles([]);
        setEstimatedKcal('');
        setStatusMessage({
          type: 'success',
          text: `Successfully taught "${res.dish.name}" with ${res.dish.example_count} reference photos.`,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to teach dish.';
      setStatusMessage({ type: 'error', text: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDish(id);
      onDishesChange(dishes.filter((d) => d.id !== id));
      setStatusMessage({ type: 'success', text: 'Dish successfully removed.' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete dish.';
      setStatusMessage({ type: 'error', text: msg });
    }
  };

  const handleSaveEdit = async () => {
    if (!editingDish) return;
    try {
      const payload: PatchDishRequest = {};
      if (editName.trim() && editName.trim() !== editingDish.name) {
        payload.name = editName.trim();
      }
      if (editKcal.trim()) {
        payload.estimated_calories = parseFloat(editKcal);
      }
      const res = await patchDish(editingDish.id, payload);
      if (res.success && res.dish) {
        onDishesChange(dishes.map((d) => (d.id === editingDish.id ? res.dish : d)));
        setEditingDish(null);
        setStatusMessage({ type: 'success', text: `Updated "${res.dish.name}".` });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update dish.';
      setStatusMessage({ type: 'error', text: msg });
    }
  };

  const handleAddExamplesSubmit = async () => {
    if (!addingToDish || extraFiles.length === 0) return;
    setIsSubmitting(true);
    try {
      const res = await addExamplesToDish(addingToDish.id, extraFiles);
      if (res.success && res.dish) {
        onDishesChange(dishes.map((d) => (d.id === addingToDish.id ? res.dish : d)));
        setAddingToDish(null);
        setExtraFiles([]);
        setStatusMessage({
          type: 'success',
          text: `Added ${extraFiles.length} photos to "${res.dish.name}". Total: ${res.dish.example_count}.`,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to add photos.';
      setStatusMessage({ type: 'error', text: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExport = async () => {
    try {
      const data = await exportDishes();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `foodvision_dishes_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to export dishes.';
      setStatusMessage({ type: 'error', text: msg });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await importDishes(parsed);
      if (res.success) {
        setStatusMessage({
          type: 'success',
          text: `Successfully imported ${res.imported_count} dishes.`,
        });
        // Reload list
        window.location.reload();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to import dishes.';
      setStatusMessage({ type: 'error', text: msg });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Export/Import Controls */}
      <div className="cyber-panel p-6 relative overflow-hidden">
        <div className="cyber-corner-bracket cyber-corner-tl" />
        <div className="cyber-corner-bracket cyber-corner-tr" />
        <div className="cyber-corner-bracket cyber-corner-bl" />
        <div className="cyber-corner-bracket cyber-corner-br" />

        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-4 mb-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="cyber-tag cyber-tag-cyan">FEW-SHOT PROTOTYPES</span>
              <span className="cyber-tag cyber-tag-purple">MAX 20 DISHES</span>
            </div>
            <h1 className="text-2xl font-bold text-[var(--color-text)] tracking-tight mt-1.5">
              My Dishes
            </h1>
            <p className="text-xs text-[var(--color-text-2)] mt-0.5">
              Teach FoodVision custom or regional dishes by uploading reference photos.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start lg:self-auto">
            <button
              type="button"
              onClick={handleExport}
              disabled={dishes.length === 0}
              className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono font-medium text-[var(--color-text)] hover:border-[var(--cyber-cyan)] transition-all flex items-center gap-2 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5 text-[var(--cyber-cyan)]" />
              <span>Export JSON</span>
            </button>

            <label className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono font-medium text-[var(--color-text)] hover:border-[var(--cyber-purple)] transition-all flex items-center gap-2 cursor-pointer">
              <FileUp className="h-3.5 w-3.5 text-[var(--cyber-purple)]" />
              <span>Import JSON</span>
              <input
                type="file"
                accept=".json"
                onChange={handleImportFile}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Status Message */}
        {statusMessage && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-mono mb-5 flex items-center gap-2.5 ${
              statusMessage.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* ===================================================================
            TEACHING FORM
            =================================================================== */}
        <form onSubmit={handleTeachSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1.5">
                Dish Name
              </label>
              <input
                type="text"
                placeholder="e.g. Grandma's Secret Lasagna"
                value={dishName}
                onChange={(e) => setDishName(e.target.value)}
                maxLength={64}
                required
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] placeholder-[var(--color-text-3)] font-mono focus:outline-hidden focus:border-[var(--cyber-cyan)]"
              />
            </div>

            <div>
              <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1.5">
                Optional Energy Estimate (kcal)
              </label>
              <input
                type="number"
                placeholder="e.g. 450"
                value={estimatedKcal}
                onChange={(e) => setEstimatedKcal(e.target.value)}
                min={0}
                max={5000}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] placeholder-[var(--color-text-3)] font-mono focus:outline-hidden focus:border-[var(--cyber-cyan)]"
              />
              <span className="text-[10px] text-[var(--color-text-3)] font-mono mt-1 block">
                Labelled &quot;your estimate&quot; in results.
              </span>
            </div>
          </div>

          {/* Photo File Uploader */}
          <div>
            <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1.5">
              Reference Photos (1 to 30 images, max 10 MB each)
            </label>
            <div className="rounded-xl border border-dashed border-[var(--color-line-strong)] bg-[var(--color-surface-2)]/50 p-5 text-center">
              <Upload className="mx-auto h-7 w-7 text-[var(--cyber-cyan)] mb-2" />
              <p className="text-xs text-[var(--color-text-2)] font-mono">
                Drag and drop food photos here, or click to browse
              </p>
              <label className="mt-3 inline-flex min-h-[44px] min-w-[44px] items-center gap-2 px-4 py-2 rounded-xl bg-[var(--cyber-cyan-dim)] text-[var(--cyber-cyan)] border border-[var(--cyber-cyan)]/40 text-xs font-mono font-medium hover:bg-[var(--cyber-cyan-dim)]/80 cursor-pointer">
                <span>Select Photos ({selectedFiles.length} chosen)</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFilesSelected}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Honest Photo Recommendations & Measured Match Rates */}
          <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-4 space-y-2 text-xs font-mono">
            <span className="text-[10px] font-bold text-[var(--cyber-cyan)] uppercase block">
              Honest Photo Recommendations & Expected Match Rates
            </span>
            <p className="text-[var(--color-text-2)] leading-relaxed">
              For reliable recognition, upload 5 to 10 diverse photos (varying angles, lighting, plating).
              Measured match rate reaches 35.2% at 5 photos and 38.2% at 10 photos, while 1 photo yields only 4.5%.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-center">
              <div className="p-2 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-line)]">
                <span className="text-[10px] text-[var(--color-text-3)] block">1 Photo</span>
                <span className="font-bold text-amber-400 block mt-0.5">4.5% Match</span>
                <span className="text-[9px] text-[var(--color-text-3)] block mt-0.5">Experimental</span>
              </div>
              <div className="p-2 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-line)]">
                <span className="text-[10px] text-[var(--color-text-3)] block">3 Photos</span>
                <span className="font-bold text-indigo-400 block mt-0.5">19.4% Match</span>
                <span className="text-[9px] text-[var(--color-text-3)] block mt-0.5">Basic</span>
              </div>
              <div className="p-2 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-line)]">
                <span className="text-[10px] text-[var(--color-text-3)] block">5 Photos</span>
                <span className="font-bold text-[var(--cyber-cyan)] block mt-0.5">35.2% Match</span>
                <span className="text-[9px] text-emerald-400 block mt-0.5">Recommended</span>
              </div>
              <div className="p-2 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-line)]">
                <span className="text-[10px] text-[var(--color-text-3)] block">10 Photos</span>
                <span className="font-bold text-[var(--cyber-emerald)] block mt-0.5">38.2% Match</span>
                <span className="text-[9px] text-emerald-400 block mt-0.5">Optimal</span>
              </div>
            </div>
          </div>

          {/* Match Rule Behavior & Privacy Note */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
            <div className="p-3.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)]">
              <span className="font-bold text-[var(--color-text)] block mb-1">
                Displayed Match Rule Behavior
              </span>
              <p className="text-[var(--color-text-3)] leading-relaxed">
                A custom dish matches when cosine similarity s_T ≥ tau(k) AND margin (s_T - s_K) &gt; 0.10. Both candidate guesses are displayed on a match.
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)]">
              <span className="font-bold text-emerald-400 block mb-1">
                Privacy Guarantee
              </span>
              <p className="text-[var(--color-text-3)] leading-relaxed">
                Images are processed locally to compute 768-dimensional visual vectors and discarded immediately. Your photos are never stored on disk or server.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || dishes.length >= 20 || !dishName.trim() || selectedFiles.length === 0}
            className="min-h-[44px] min-w-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[var(--cyber-cyan)] to-[var(--cyber-purple)] text-black font-mono font-bold text-xs hover:opacity-95 transition-all flex items-center justify-center gap-2 disabled:opacity-40"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Computing Visual Prototype Vectors...</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                <span>Teach This Dish ({selectedFiles.length} photos)</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* ===================================================================
          TAUGHT DISHES PROTOTYPE LIST
          =================================================================== */}
      <div className="cyber-panel p-6 relative overflow-hidden">
        <div className="cyber-corner-bracket cyber-corner-tl" />
        <div className="cyber-corner-bracket cyber-corner-tr" />
        <div className="cyber-corner-bracket cyber-corner-bl" />
        <div className="cyber-corner-bracket cyber-corner-br" />

        <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-4 mb-4">
          <div>
            <h3 className="text-lg font-bold text-[var(--color-text)] tracking-tight">
              Taught Dish Prototypes ({dishes.length} / 20)
            </h3>
            <p className="text-xs text-[var(--color-text-3)] font-mono">
              Vector centroids updated incrementally via running sum of normalized embeddings.
            </p>
          </div>
        </div>

        {dishes.length === 0 ? (
          <div className="p-12 text-center text-xs text-[var(--color-text-3)] font-mono">
            No custom dishes taught yet. Fill out the form above to add your first dish.
          </div>
        ) : (
          <div className="space-y-4">
            {dishes.map((dish) => (
              <div
                key={dish.id}
                className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] hover:border-[var(--color-line-strong)] transition-all space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                      <Utensils className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-base text-[var(--color-text)]">
                        {dish.name}
                      </h4>
                      <div className="flex items-center gap-2 text-xs text-[var(--color-text-3)] font-mono">
                        <span>{dish.example_count} reference photos</span>
                        {dish.estimated_calories && (
                          <>
                            <span>·</span>
                            <span>{dish.estimated_calories} kcal (your estimate)</span>
                          </>
                        )}
                        <span>·</span>
                        <span className={dish.is_active ? 'text-emerald-400' : 'text-amber-400'}>
                          {dish.status_message}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons (>= 44px touch targets) */}
                  <div className="flex items-center gap-1.5 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setAddingToDish(dish);
                        setExtraFiles([]);
                      }}
                      className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono font-medium text-[var(--color-text-2)] hover:text-[var(--cyber-cyan)] flex items-center gap-1.5"
                      title="Add more photos to update prototype"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Photos</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingDish(dish);
                        setEditName(dish.name);
                        setEditKcal(dish.estimated_calories ? String(dish.estimated_calories) : '');
                      }}
                      className="min-h-[44px] min-w-[44px] p-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)] hover:text-[var(--color-text)] flex items-center justify-center"
                      title="Edit dish name or energy estimate"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(dish.id)}
                      className="min-h-[44px] min-w-[44px] p-2 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 flex items-center justify-center"
                      title="Delete dish"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Look-alike Warning & Risk Note */}
                {dish.nearest_known_dishes && dish.nearest_known_dishes.length > 0 && (
                  <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] space-y-1.5 text-xs font-mono">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-[var(--color-text-3)] uppercase">
                        Nearest Known Dishes (Look-Alike Analysis)
                      </span>
                      {dish.risk_note && (
                        <span className="text-[10px] text-amber-400 font-semibold">
                          {dish.risk_note}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {dish.nearest_known_dishes.map((item) => (
                        <span
                          key={item.class_name}
                          className="px-2 py-1 rounded-md bg-[var(--color-surface-1)] border border-[var(--color-line)] text-[11px] text-[var(--color-text-2)]"
                        >
                          {item.class_name}: {(item.similarity * 100).toFixed(1)}% sim
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* EDIT MODAL */}
      {editingDish && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--cyber-card-border)] bg-[var(--color-surface-1)] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3">
              <h3 className="text-base font-bold text-[var(--color-text)]">
                Edit Dish
              </h3>
              <button
                type="button"
                onClick={() => setEditingDish(null)}
                className="min-h-[44px] min-w-[44px] p-2 text-[var(--color-text-3)] hover:text-[var(--color-text)] flex items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 font-mono text-xs">
              <div>
                <label className="text-[10px] text-[var(--color-text-3)] uppercase block mb-1">
                  Dish Name
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={64}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text)]"
                />
              </div>

              <div>
                <label className="text-[10px] text-[var(--color-text-3)] uppercase block mb-1">
                  Estimated Energy (kcal)
                </label>
                <input
                  type="number"
                  value={editKcal}
                  onChange={(e) => setEditKcal(e.target.value)}
                  min={0}
                  max={5000}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-line)]">
              <button
                type="button"
                onClick={() => setEditingDish(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono text-[var(--color-text-3)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--cyber-cyan)] text-black font-mono font-bold text-xs"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD EXAMPLES MODAL */}
      {addingToDish && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--cyber-card-border)] bg-[var(--color-surface-1)] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3">
              <div>
                <h3 className="text-base font-bold text-[var(--color-text)]">
                  Add Photos to &quot;{addingToDish.name}&quot;
                </h3>
                <p className="text-xs text-[var(--color-text-3)] font-mono">
                  Current examples: {addingToDish.example_count} / 30 max
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddingToDish(null)}
                className="min-h-[44px] min-w-[44px] p-2 text-[var(--color-text-3)] hover:text-[var(--color-text)] flex items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl border border-dashed border-[var(--color-line-strong)] bg-[var(--color-surface-2)]/50 p-5 text-center">
              <Upload className="mx-auto h-7 w-7 text-[var(--cyber-cyan)] mb-2" />
              <label className="inline-flex min-h-[44px] min-w-[44px] items-center gap-2 px-4 py-2 rounded-xl bg-[var(--cyber-cyan-dim)] text-[var(--cyber-cyan)] border border-[var(--cyber-cyan)]/40 text-xs font-mono font-medium hover:bg-[var(--cyber-cyan-dim)]/80 cursor-pointer">
                <span>Select Photos ({extraFiles.length} chosen)</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    if (e.target.files) {
                      setExtraFiles(Array.from(e.target.files));
                    }
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-line)]">
              <button
                type="button"
                onClick={() => setAddingToDish(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono text-[var(--color-text-3)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddExamplesSubmit}
                disabled={isSubmitting || extraFiles.length === 0}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--cyber-cyan)] text-black font-mono font-bold text-xs disabled:opacity-40"
              >
                {isSubmitting ? 'Computing...' : 'Update Prototype'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
