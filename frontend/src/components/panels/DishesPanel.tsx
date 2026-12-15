'use client';

import React, { useState, useEffect } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChefHat,
  Download,
  Edit2,
  FileUp,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Utensils,
  X,
} from 'lucide-react';
import {
  addExamplesToDish,
  deleteDish,
  exportDishes,
  getDishThumbnailUrl,
  importDishes,
  patchDish,
  teachDish,
} from '@/services/api';
import { DishDetailModal } from '@/components/dishes/DishDetailModal';
import { RecipeEditorModal } from '@/components/dishes/RecipeEditorModal';
import { validateMultipleImageFiles } from '@/utils/imageValidation';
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

  // Recipe modals state
  const [viewingRecipeDish, setViewingRecipeDish] = useState<TaughtDishItem | null>(null);
  const [editingRecipeDish, setEditingRecipeDish] = useState<TaughtDishItem | null>(null);

  // Deep-link check: e.g. /dishes?viewRecipe=dish_id from PredictionPanel
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const targetId = params.get('viewRecipe') || params.get('dishId');
    if (targetId && dishes.length > 0) {
      const found = dishes.find((d) => d.id === targetId);
      if (found) {
        setViewingRecipeDish(found);
      }
    }
  }, [dishes]);

  // Edit modal state
  const [editingDish, setEditingDish] = useState<TaughtDishItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editKcal, setEditKcal] = useState('');

  // Add examples state
  const [addingToDish, setAddingToDish] = useState<TaughtDishItem | null>(null);
  const [extraFiles, setExtraFiles] = useState<File[]>([]);

  const [isDragOverMain, setIsDragOverMain] = useState(false);
  const [isDragOverModal, setIsDragOverModal] = useState(false);

  // Accessibility: Escape key listener for modals
  useEffect(() => {
    if (!editingDish && !addingToDish) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingDish) setEditingDish(null);
        if (addingToDish) setAddingToDish(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingDish, addingToDish]);

  const processIncomingFiles = async (rawFiles: File[]) => {
    if (rawFiles.length === 0) return;
    const { validFiles, errors } = await validateMultipleImageFiles(rawFiles);
    if (errors.length > 0) {
      setStatusMessage({
        type: 'error',
        text: errors.join(' | '),
      });
    }
    if (validFiles.length > 0) {
      const combined = [...selectedFiles, ...validFiles].slice(0, 30);
      setSelectedFiles(combined);
      if (errors.length === 0) {
        setStatusMessage(null);
      }
    }
  };

  const processModalIncomingFiles = async (rawFiles: File[]) => {
    if (rawFiles.length === 0) return;
    const { validFiles, errors } = await validateMultipleImageFiles(rawFiles);
    if (errors.length > 0) {
      setStatusMessage({
        type: 'error',
        text: errors.join(' | '),
      });
    }
    if (validFiles.length > 0) {
      setExtraFiles((prev) => [...prev, ...validFiles].slice(0, 30));
    }
  };

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    processIncomingFiles(files);
    e.target.value = '';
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
        window.location.reload();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to import dishes.';
      setStatusMessage({ type: 'error', text: msg });
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Header & Export/Import Controls Panel */}
      <div className="app-panel p-5 sm:p-6 relative overflow-hidden">
        <div className="corner-bracket corner-tl" />
        <div className="corner-bracket corner-tr" />
        <div className="corner-bracket corner-bl" />
        <div className="corner-bracket corner-br" />

        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-4 mb-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="badge-tag badge-cyan">FEW-SHOT PROTOTYPES</span>
              <span className="badge-tag badge-purple">MAX 20 DISHES</span>
            </div>
            <h1 className="text-2xl font-semibold text-[var(--color-text)] tracking-tight mt-1.5">
              My Dishes
            </h1>
            <p className="text-xs text-[var(--color-text-2)] mt-0.5">
              Teach FoodVision custom or regional dishes by uploading reference photos.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start lg:self-auto">
            <button
              type="button"
              onClick={handleExport}
              disabled={dishes.length === 0}
              className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono font-medium text-[var(--color-text)] hover:border-[var(--accent-cyan)] transition-all flex items-center gap-2 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
              <span>Export JSON</span>
            </button>

            <label className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono font-medium text-[var(--color-text)] hover:border-[var(--accent-purple)] transition-all flex items-center gap-2 cursor-pointer">
              <FileUp className="h-3.5 w-3.5 text-[var(--accent-purple)]" />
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
            className={`p-3.5 sm:p-4 rounded-xl border text-xs font-mono mb-6 flex items-center gap-2.5 ${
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
        <form onSubmit={handleTeachSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            <div>
              <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1.5 font-medium">
                Dish Name
              </label>
              <input
                type="text"
                placeholder="e.g. Grandma's Secret Lasagna"
                value={dishName}
                onChange={(e) => setDishName(e.target.value)}
                maxLength={64}
                required
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] placeholder-[var(--color-text-3)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)]"
              />
            </div>

            <div>
              <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1.5 font-medium">
                Optional Energy Estimate (kcal)
              </label>
              <input
                type="number"
                placeholder="e.g. 450"
                value={estimatedKcal}
                onChange={(e) => setEstimatedKcal(e.target.value)}
                min={0}
                max={5000}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] placeholder-[var(--color-text-3)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)]"
              />
              <span className="text-xs text-[var(--color-text-3)] font-mono mt-1 block">
                Labelled &quot;your estimate&quot; in results.
              </span>
            </div>
          </div>

          {/* Photo File Uploader */}
          <div>
            <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-2 font-medium">
              Reference Photos (1 to 30 images, max 10 MB each)
            </label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOverMain(true);
              }}
              onDragLeave={() => setIsDragOverMain(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragOverMain(false);
                if (e.dataTransfer.files) {
                  processIncomingFiles(Array.from(e.dataTransfer.files));
                }
              }}
              className={`rounded-2xl border border-dashed transition-all p-5 sm:p-6 text-center ${
                isDragOverMain
                  ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-dim)]/20 shadow-[0_0_20px_rgba(0,240,255,0.2)]'
                  : 'border-[var(--color-line-strong)] bg-[var(--color-surface-2)]'
              }`}
            >
              <Upload className="mx-auto h-7 w-7 text-[var(--accent-cyan)] mb-2.5" />
              <p className="text-xs text-[var(--color-text-2)] font-mono">
                Drag and drop food photos here, or click to browse
              </p>
              <label className="mt-3.5 inline-flex min-h-[44px] min-w-[44px] items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/40 text-xs font-mono font-semibold hover:bg-[var(--accent-cyan-dim)]/80 cursor-pointer">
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
          <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-4 sm:p-5 space-y-3 text-xs font-mono">
            <span className="text-xs font-semibold text-[var(--accent-cyan)] uppercase block tracking-wide">
              Honest Photo Recommendations & Expected Match Rates
            </span>
            <p className="text-[var(--color-text-2)] leading-relaxed">
              For reliable recognition, upload 5 to 10 diverse photos (varying angles, lighting, plating).
              In the leave-one-class-out benchmark (30 held-out classes, val_ref support, test queries),
              measured match rate reaches 17.9% at 5 photos and 24.4% at 10 photos (1 photo yields 5.2%, 3 photos yield 12.0%).
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-center">
              <div className="p-3 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)]">
                <span className="text-xs text-[var(--color-text-3)] block">1 Photo</span>
                <span className="font-semibold text-amber-400 block mt-1">5.2% Match</span>
                <span className="text-[10px] text-[var(--color-text-3)] block mt-0.5">Experimental</span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)]">
                <span className="text-xs text-[var(--color-text-3)] block">3 Photos</span>
                <span className="font-semibold text-indigo-400 block mt-1">12.0% Match</span>
                <span className="text-[10px] text-[var(--color-text-3)] block mt-0.5">Basic</span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)]">
                <span className="text-xs text-[var(--color-text-3)] block">5 Photos</span>
                <span className="font-semibold text-[var(--accent-cyan)] block mt-1">17.9% Match</span>
                <span className="text-[10px] text-emerald-400 block mt-0.5">Recommended</span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)]">
                <span className="text-xs text-[var(--color-text-3)] block">10 Photos</span>
                <span className="font-semibold text-[var(--accent-emerald)] block mt-1">24.4% Match</span>
                <span className="text-[10px] text-emerald-400 block mt-0.5">Optimal</span>
              </div>
            </div>
          </div>

          {/* Match Rule Behavior, Weight Integrity & Privacy Note */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
            <div className="p-4 sm:p-4.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] space-y-1.5">
              <span className="font-semibold text-[var(--color-text)] block">
                Displayed Match Rule
              </span>
              <p className="text-[var(--color-text-3)] leading-relaxed">
                A custom dish matches when cosine similarity s_T ≥ tau(k) AND margin (s_T - s_K) &gt; 0.10. Both candidate guesses are displayed on a match.
              </p>
            </div>

            <div className="p-4 sm:p-4.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] space-y-1.5">
              <span className="font-semibold text-[var(--accent-purple)] block">
                Index Modification Notice
              </span>
              <p className="text-[var(--color-text-3)] leading-relaxed">
                Teaching modifies the nearest-neighbor vector index, not model weights. Checkpoint parameters remain locked and unchanged.
              </p>
            </div>

            <div className="p-4 sm:p-4.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] space-y-1.5">
              <span className="font-semibold text-emerald-400 block">
                Privacy Guarantee
              </span>
              <p className="text-[var(--color-text-3)] leading-relaxed">
                Images are processed locally to compute 768-dimensional visual vectors and discarded immediately. Your photos are never stored on disk.
              </p>
            </div>
          </div>

          {/* Pair-Specific Look-Alike Risk Disclosure */}
          <div className="p-4 sm:p-4.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono space-y-1.5">
            <span className="font-semibold text-amber-400 block">
              Look-Alike Risk Disclosure (Pair-Specific Calibration)
            </span>
            <p className="text-[var(--color-text-3)] leading-relaxed">
              Look-alike safety is pair-specific: at k = 1 only grilled_salmon ↔ pork_chop, breakfast_burrito ↔ chicken_quesadilla, and sashimi ↔ sushi have a Wilson upper bound at or below 1.0% (fried_calamari ↔ onion_rings at 1.13% and chocolate_mousse ↔ tiramisu at 1.27% do not). At k = 5, steak ↔ filet_mignon exhibits 257/5,000 hijacks (5.14%, 95% Wilson CI [4.56%, 5.79%]). No universal ≤1% hijack rate is claimed.
            </p>
          </div>

          {/* Dedicated Action Row */}
          <div className="pt-5 border-t border-[var(--color-line)] mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs font-mono text-[var(--color-text-3)]">
              {selectedFiles.length > 0
                ? `${selectedFiles.length} photo${selectedFiles.length > 1 ? 's' : ''} ready to process`
                : 'Upload photos to enable teaching'}
            </div>
            <button
              type="submit"
              disabled={isSubmitting || dishes.length >= 20 || !dishName.trim() || selectedFiles.length === 0}
              className="w-full sm:w-auto min-h-[44px] min-w-[44px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-[var(--accent-cyan)] to-[var(--accent-purple)] text-black font-mono font-semibold text-xs hover:opacity-95 transition-all flex items-center justify-center gap-2 disabled:opacity-40 shadow-md"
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
          </div>
        </form>
      </div>

      {/* ===================================================================
          TAUGHT DISHES PROTOTYPE LIST
          =================================================================== */}
      <div className="app-panel p-5 sm:p-6 relative overflow-hidden">
        <div className="corner-bracket corner-tl" />
        <div className="corner-bracket corner-tr" />
        <div className="corner-bracket corner-bl" />
        <div className="corner-bracket corner-br" />

        <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-4 mb-5">
          <div>
            <h3 className="text-lg font-semibold text-[var(--color-text)] tracking-tight">
              Taught Dish Prototypes ({dishes.length} / 20)
            </h3>
            <p className="text-xs text-[var(--color-text-3)] font-mono mt-0.5">
              Vector centroids updated incrementally via running sum of normalized embeddings.
            </p>
          </div>
        </div>

        {dishes.length === 0 ? (
          <div className="p-8 sm:p-12 text-center text-xs text-[var(--color-text-3)] font-mono">
            No custom dishes taught yet. Fill out the form above to add your first dish.
          </div>
        ) : (
          <div className="space-y-4">
            {dishes.map((dish) => (
              <div
                key={dish.id}
                className="p-4 sm:p-5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] hover:border-[var(--color-line-strong)] transition-all space-y-3.5"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    {/* Visual Thumbnail */}
                    <div className="w-14 h-14 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] flex items-center justify-center shrink-0 overflow-hidden relative">
                      {dish.has_thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={getDishThumbnailUrl(dish.id)}
                          alt={dish.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Utensils className="h-6 w-6 text-[var(--accent-cyan)]" />
                      )}
                    </div>

                    <div>
                      {/* Tags & Badges */}
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        {dish.has_recipe ? (
                          <span className="badge-tag badge-cyan flex items-center gap-1">
                            <BookOpen className="h-3 w-3" />
                            RECIPE SAVED ({dish.ingredient_count || 0} INGREDIENTS)
                          </span>
                        ) : (
                          <span className="badge-tag border border-dashed border-[var(--color-line)] text-[var(--color-text-3)]">
                            NO RECIPE SAVED
                          </span>
                        )}
                        {dish.cuisine && (
                          <span className="badge-tag badge-purple">{dish.cuisine}</span>
                        )}
                        {dish.servings && (
                          <span className="badge-tag border border-[var(--color-line)] text-[var(--color-text-2)]">
                            {dish.servings} {dish.servings === 1 ? 'portion' : 'portions'}
                          </span>
                        )}
                      </div>

                      <h4 className="font-semibold text-base text-[var(--color-text)]">
                        {dish.name}
                      </h4>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-3)] font-mono mt-0.5">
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
                  <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
                    <button
                      type="button"
                      onClick={() => setViewingRecipeDish(dish)}
                      className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl bg-[var(--accent-cyan-dim)] text-xs font-mono font-semibold text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/40 hover:bg-[var(--accent-cyan-dim)]/80 flex items-center gap-1.5 transition-all"
                      title="View structured ingredients, instructions, and nutritional analysis"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>View Recipe</span>
                    </button>

                    {dish.has_recipe ? (
                      <button
                        type="button"
                        onClick={() => setEditingRecipeDish(dish)}
                        className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono font-medium text-[var(--color-text-2)] hover:text-[var(--accent-purple)] hover:border-[var(--accent-purple)]/40 flex items-center gap-1.5 transition-all"
                        title="Edit structured recipe"
                      >
                        <ChefHat className="h-3.5 w-3.5 text-[var(--accent-purple)]" />
                        <span className="hidden sm:inline">Edit Recipe</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingRecipeDish(dish)}
                        className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl border border-[var(--accent-purple)]/40 bg-[var(--accent-purple-dim)]/20 text-xs font-mono font-medium text-[var(--accent-purple)] hover:bg-[var(--accent-purple-dim)]/40 flex items-center gap-1.5 transition-all"
                        title="Generate or write structured recipe"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[var(--accent-purple)]" />
                        <span>AI-Assisted Recipe</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setAddingToDish(dish);
                        setExtraFiles([]);
                      }}
                      className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono font-medium text-[var(--color-text-2)] hover:text-[var(--accent-cyan)] flex items-center gap-1.5 transition-all"
                      title="Add more photos to update prototype"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Add Photos</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingDish(dish);
                        setEditName(dish.name);
                        setEditKcal(dish.estimated_calories ? String(dish.estimated_calories) : '');
                      }}
                      className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)] hover:text-[var(--color-text)] flex items-center justify-center transition-all"
                      title="Edit dish name or energy estimate"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(dish.id)}
                      className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 flex items-center justify-center transition-all"
                      title="Delete dish"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Look-alike Warning & Risk Note */}
                {dish.nearest_known_dishes && dish.nearest_known_dishes.length > 0 && (
                  <div className="p-3.5 sm:p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] space-y-2 text-xs font-mono">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[var(--color-text-3)] uppercase font-medium">
                        Nearest Known Dishes (Look-Alike Analysis)
                      </span>
                      {dish.risk_note && (
                        <span className="text-xs text-amber-400 font-semibold">
                          {dish.risk_note}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {dish.nearest_known_dishes.map((item) => (
                        <span
                          key={item.class_name}
                          className="px-2.5 py-1 rounded-md bg-[var(--color-surface-1)] border border-[var(--color-line)] text-xs text-[var(--color-text-2)]"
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
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-dish-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingDish(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] shadow-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3.5">
              <h3 id="edit-dish-modal-title" className="text-base font-semibold text-[var(--color-text)]">
                Edit Dish
              </h3>
              <button
                type="button"
                onClick={() => setEditingDish(null)}
                aria-label="Close edit dialog"
                className="min-h-[44px] min-w-[44px] p-2 text-[var(--color-text-3)] hover:text-[var(--color-text)] flex items-center justify-center cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 font-mono text-xs">
              <div>
                <label className="text-xs text-[var(--color-text-3)] uppercase block mb-1.5 font-medium">
                  Dish Name
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={64}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text)] focus:outline-hidden focus:border-[var(--accent-cyan)]"
                />
              </div>

              <div>
                <label className="text-xs text-[var(--color-text-3)] uppercase block mb-1.5 font-medium">
                  Estimated Energy (kcal)
                </label>
                <input
                  type="number"
                  value={editKcal}
                  onChange={(e) => setEditKcal(e.target.value)}
                  min={0}
                  max={5000}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text)] focus:outline-hidden focus:border-[var(--accent-cyan)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[var(--color-line)]">
              <button
                type="button"
                onClick={() => setEditingDish(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono text-[var(--color-text-3)] hover:text-[var(--color-text)] transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--accent-cyan)] text-black font-mono font-semibold text-xs shadow-md hover:bg-[var(--accent-cyan)]/90 transition-all"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD EXAMPLES MODAL */}
      {addingToDish && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-examples-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddingToDish(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] shadow-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3.5">
              <div>
                <h3 id="add-examples-modal-title" className="text-base font-semibold text-[var(--color-text)]">
                  Add Photos to &quot;{addingToDish.name}&quot;
                </h3>
                <p className="text-xs text-[var(--color-text-3)] font-mono mt-0.5">
                  Current examples: {addingToDish.example_count} / 30 max
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddingToDish(null)}
                aria-label="Close add photos dialog"
                className="min-h-[44px] min-w-[44px] p-2 text-[var(--color-text-3)] hover:text-[var(--color-text)] flex items-center justify-center cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOverModal(true);
              }}
              onDragLeave={() => setIsDragOverModal(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragOverModal(false);
                if (e.dataTransfer.files) {
                  processModalIncomingFiles(Array.from(e.dataTransfer.files));
                }
              }}
              className={`rounded-2xl border border-dashed transition-all p-5 sm:p-6 text-center ${
                isDragOverModal
                  ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-dim)]/20 shadow-[0_0_20px_rgba(0,240,255,0.2)]'
                  : 'border-[var(--color-line-strong)] bg-[var(--color-surface-2)]'
              }`}
            >
              <Upload className="mx-auto h-7 w-7 text-[var(--accent-cyan)] mb-2.5" />
              <label className="inline-flex min-h-[44px] min-w-[44px] items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/40 text-xs font-mono font-semibold hover:bg-[var(--accent-cyan-dim)]/80 cursor-pointer">
                <span>Select Photos ({extraFiles.length} chosen)</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    if (e.target.files) {
                      processModalIncomingFiles(Array.from(e.target.files));
                      e.target.value = '';
                    }
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[var(--color-line)]">
              <button
                type="button"
                onClick={() => setAddingToDish(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono text-[var(--color-text-3)] hover:text-[var(--color-text)] transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddExamplesSubmit}
                disabled={isSubmitting || extraFiles.length === 0}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--accent-cyan)] text-black font-mono font-semibold text-xs shadow-md hover:bg-[var(--accent-cyan)]/90 disabled:opacity-40 transition-all"
              >
                {isSubmitting ? 'Computing...' : 'Update Prototype'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DISH RECIPE DETAIL MODAL */}
      {viewingRecipeDish && (
        <DishDetailModal
          dish={viewingRecipeDish}
          isOpen={Boolean(viewingRecipeDish)}
          onClose={() => setViewingRecipeDish(null)}
          onEditRecipe={() => {
            const target = viewingRecipeDish;
            setViewingRecipeDish(null);
            setEditingRecipeDish(target);
          }}
        />
      )}

      {/* RECIPE EDITOR MODAL */}
      {editingRecipeDish && (
        <RecipeEditorModal
          dish={editingRecipeDish}
          isOpen={Boolean(editingRecipeDish)}
          onClose={() => setEditingRecipeDish(null)}
          onSaved={(updatedDish) => {
            onDishesChange(dishes.map((d) => (d.id === updatedDish.id ? updatedDish : d)));
            setStatusMessage({
              type: 'success',
              text: `Recipe for "${updatedDish.name}" saved successfully (${updatedDish.ingredient_count || 0} ingredients, ${updatedDish.step_count || 0} steps).`,
            });
          }}
        />
      )}
    </div>
  );
};
