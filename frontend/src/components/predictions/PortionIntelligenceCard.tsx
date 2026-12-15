'use client';

import React, { useState, useEffect } from 'react';
import {
  Scale,
  Ruler,
  Box,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Edit3,
  Save,
  Info,
  Flame,
  PieChart,
  HelpCircle,
} from 'lucide-react';
import type {
  PortionEstimationResponse,
  PortionItem,
  PortionProfilesResponse,
  PortionCorrectionResponse,
} from '@/types';
import { estimatePortion, correctPortion, fetchPortionProfiles } from '@/services/api';

interface PortionIntelligenceCardProps {
  imageFile: File | null;
  className?: string;
  onPortionSelected?: (item: PortionItem) => void;
}

export function PortionIntelligenceCard({
  imageFile,
  className = '',
  onPortionSelected,
}: PortionIntelligenceCardProps) {
  const [portionData, setPortionData] = useState<PortionEstimationResponse | null>(null);
  const [profiles, setProfiles] = useState<PortionProfilesResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Calibration settings
  const [referenceObjectId, setReferenceObjectId] = useState<string>('dining_plate_26cm');
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(0.25);
  const [allowGeometricHeuristics, setAllowGeometricHeuristics] = useState<boolean>(true);

  // Active / Selected Portion Item
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  // Inline user correction state per item: item_id -> string input
  const [editingWeights, setEditingWeights] = useState<Record<string, string>>({});
  const [isSavingCorrection, setIsSavingCorrection] = useState<Record<string, boolean>>({});
  const [correctionSuccess, setCorrectionSuccess] = useState<Record<string, boolean>>({});

  // Fetch reference object profiles on mount
  useEffect(() => {
    let isSubscribed = true;
    async function loadProfiles() {
      try {
        const data = await fetchPortionProfiles();
        if (isSubscribed) {
          setProfiles(data);
        }
      } catch (e) {
        console.warn('Failed to fetch portion reference profiles:', e);
      }
    }
    loadProfiles();
    return () => {
      isSubscribed = false;
    };
  }, []);

  // Run portion estimation
  const runPortionEstimation = async (
    file: File,
    refId: string,
    conf: number,
    geom: boolean
  ) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await estimatePortion(
        file,
        conf,
        refId || undefined,
        undefined,
        geom
      );
      setPortionData(data);
      if (data.portions.length > 0) {
        setSelectedItemId(data.portions[0].item_id);
      } else {
        setSelectedItemId(null);
      }
      // Initialize editing weights map
      const initialMap: Record<string, string> = {};
      data.portions.forEach((p) => {
        const val = p.confirmed_weight_g ?? p.estimated_weight_g ?? 100;
        initialMap[p.item_id] = val.toFixed(0);
      });
      setEditingWeights(initialMap);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Portion estimation failed';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (imageFile) {
      runPortionEstimation(
        imageFile,
        referenceObjectId,
        confidenceThreshold,
        allowGeometricHeuristics
      );
    } else {
      setPortionData(null);
      setSelectedItemId(null);
      setErrorMessage(null);
      setEditingWeights({});
    }
  }, [imageFile]);

  const handleApplySettings = () => {
    if (imageFile) {
      runPortionEstimation(
        imageFile,
        referenceObjectId,
        confidenceThreshold,
        allowGeometricHeuristics
      );
    }
  };

  // User weight correction handler
  const handleSaveCorrection = async (item: PortionItem) => {
    const rawVal = editingWeights[item.item_id];
    const weightNum = parseFloat(rawVal);
    if (isNaN(weightNum) || weightNum <= 0 || weightNum > 2500) {
      alert('Please enter a valid weight between 0.1g and 2500g.');
      return;
    }

    setIsSavingCorrection((prev) => ({ ...prev, [item.item_id]: true }));
    try {
      const res: PortionCorrectionResponse = await correctPortion({
        item_id: item.item_id,
        label: item.label,
        food_key: item.food_key ?? undefined,
        corrected_weight_g: weightNum,
        notes: 'User calibrated weight via Portion Intelligence',
      });

      // Update local state with the confirmed weight and recalculated nutrition
      setPortionData((prev) => {
        if (!prev) return prev;
        const updatedPortions = prev.portions.map((p) => {
          if (p.item_id === item.item_id) {
            return {
              ...p,
              is_user_confirmed: true,
              confirmed_weight_g: res.confirmed_weight_g,
              confirmation_source: res.confirmation_source,
              estimation_method: 'user_confirmed',
              nutrition_preview: res.recalculated_nutrition ?? p.nutrition_preview,
            };
          }
          return p;
        });
        return {
          ...prev,
          portions: updatedPortions,
        };
      });

      setCorrectionSuccess((prev) => ({ ...prev, [item.item_id]: true }));
      setTimeout(() => {
        setCorrectionSuccess((prev) => ({ ...prev, [item.item_id]: false }));
      }, 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save correction';
      alert(`Error updating portion: ${msg}`);
    } finally {
      setIsSavingCorrection((prev) => ({ ...prev, [item.item_id]: false }));
    }
  };

  if (!imageFile) {
    return null;
  }

  const portions = portionData?.portions || [];

  return (
    <div className={`p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] space-y-5 shadow-xs ${className}`}>
      {/* Header & Badges */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[var(--color-text-1)]">
                Portion Estimation & Volume Intelligence
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                Phase 6C
              </span>
            </div>
            <p className="text-xs text-[var(--color-text-3)] mt-0.5">
              Visual surface area, geometric 3D volume, and deterministic nutrition scaling
            </p>
          </div>
        </div>

        {portionData && (
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] text-[var(--color-text-2)] font-mono">
              {portions.length} item{portions.length !== 1 ? 's' : ''} estimated
            </span>
            <span className="px-2.5 py-1 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] text-[var(--color-text-3)] font-mono">
              {portionData.processing_time_ms.toFixed(0)} ms
            </span>
          </div>
        )}
      </div>

      {/* Control Bar: Reference Object & Settings */}
      <div className="p-3.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-border)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Reference Object Selector */}
            <div className="flex items-center gap-2">
              <label htmlFor="ref-object-select" className="text-xs font-medium text-[var(--color-text-2)] flex items-center gap-1.5">
                <Ruler className="w-3.5 h-3.5 text-amber-400" />
                Scale Reference:
              </label>
              <select
                id="ref-object-select"
                value={referenceObjectId}
                onChange={(e) => setReferenceObjectId(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-md bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-1)] focus:outline-hidden focus:border-amber-400"
              >
                <option value="dining_plate_26cm">Standard Dining Plate (26.0 cm)</option>
                <option value="side_plate_18cm">Salad / Side Plate (18.0 cm)</option>
                <option value="credit_card_8_5cm">Card / ID Scale (8.56 cm)</option>
                <option value="">No Reference Object (Perspective heuristic)</option>
              </select>
            </div>

            {/* Geometric Modeling Checkbox */}
            <label className="flex items-center gap-1.5 text-xs text-[var(--color-text-2)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allowGeometricHeuristics}
                onChange={(e) => setAllowGeometricHeuristics(e.target.checked)}
                className="rounded-sm border-[var(--color-border)] text-amber-500 focus:ring-amber-500"
              />
              3D Geometric Modeling
            </label>
          </div>

          <button
            type="button"
            onClick={handleApplySettings}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 border border-amber-500/30 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Recalculate Portions
          </button>
        </div>

        {/* Reference scale info hint */}
        {portionData?.pixels_per_cm && (
          <div className="flex items-center gap-2 text-[11px] text-[var(--color-text-3)] font-mono">
            <span>Calibrated Metric Scale:</span>
            <span className="text-amber-400 font-semibold">{portionData.pixels_per_cm.toFixed(2)} px/cm</span>
            <span className="opacity-60">| Object: {portionData.reference_object_used || 'perspective'}</span>
          </div>
        )}
      </div>

      {/* Error state */}
      {errorMessage && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Loading state */}
      {isLoading && (
        <div className="py-8 flex flex-col items-center justify-center gap-2 text-[var(--color-text-3)]">
          <RefreshCw className="w-6 h-6 animate-spin text-amber-400" />
          <span className="text-xs">Estimating surface area, 3D volume, and USDA nutrient scaling...</span>
        </div>
      )}

      {/* Portions Grid */}
      {!isLoading && portions.length > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {portions.map((portion) => {
              const isSelected = selectedItemId === portion.item_id;
              const hasConfirmed = portion.is_user_confirmed;
              const currentWeight = hasConfirmed
                ? portion.confirmed_weight_g
                : portion.estimated_weight_g;

              return (
                <div
                  key={portion.item_id}
                  onClick={() => {
                    setSelectedItemId(portion.item_id);
                    onPortionSelected?.(portion);
                  }}
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${isSelected
                    ? 'border-amber-500 bg-amber-500/5 ring-1 ring-amber-500/30'
                    : 'border-[var(--color-border)] bg-[var(--color-surface-2)] hover:border-[var(--color-border-hover)] hover:bg-[var(--color-surface-3)]'
                    }`}
                >
                  {/* Top line: Label & Badge */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-[var(--color-text-1)] capitalize">
                        {portion.label.replace(/_/g, ' ')}
                      </h4>
                      {hasConfirmed ? (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                          <CheckCircle2 className="w-2.5 h-2.5" /> Confirmed
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                          {portion.estimation_method === 'geometric_volume' ? '3D Geometric' : 'Area Based'}
                        </span>
                      )}
                    </div>
                    {portion.density_g_per_cm3 && (
                      <span className="text-[10px] font-mono text-[var(--color-text-3)]" title={`Density: ${portion.density_g_per_cm3} g/cm³`}>
                        ρ={portion.density_g_per_cm3} g/cm³
                      </span>
                    )}
                  </div>

                  {/* Quantity & Metrics Row */}
                  <div className="grid grid-cols-3 gap-2 my-3 p-2.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)]">
                    <div>
                      <span className="text-[10px] text-[var(--color-text-3)] block uppercase tracking-wider">Weight</span>
                      <span className="text-sm font-bold text-[var(--color-text-1)] font-mono">
                        {currentWeight ? `${currentWeight.toFixed(0)}g` : 'N/A'}
                      </span>
                      {portion.uncertainty && !hasConfirmed && (
                        <span className="text-[10px] text-amber-400/80 block font-mono">
                          ±{portion.uncertainty.margin_percentage.toFixed(0)}%
                        </span>
                      )}
                    </div>

                    <div>
                      <span className="text-[10px] text-[var(--color-text-3)] block uppercase tracking-wider">Est. Volume</span>
                      <span className="text-sm font-bold text-[var(--color-text-1)] font-mono">
                        {portion.estimated_volume.volume_cm3
                          ? `${portion.estimated_volume.volume_cm3.toFixed(0)} cm³`
                          : '—'}
                      </span>
                      <span className="text-[10px] text-[var(--color-text-3)] block truncate font-mono">
                        {portion.estimated_volume.geometric_model || 'none'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[var(--color-text-3)] block uppercase tracking-wider">Surface Area</span>
                      <span className="text-sm font-bold text-[var(--color-text-1)] font-mono">
                        {portion.visible_area.metric_area_cm2
                          ? `${portion.visible_area.metric_area_cm2.toFixed(1)} cm²`
                          : `${portion.visible_area.percentage_of_image.toFixed(1)}%`}
                      </span>
                      <span className="text-[10px] text-[var(--color-text-3)] block font-mono">
                        {portion.visible_area.pixel_count.toLocaleString()} px
                      </span>
                    </div>
                  </div>

                  {/* Scaled Nutrition Preview */}
                  {portion.nutrition_preview && (
                    <div className="mb-3 p-2 rounded-lg bg-emerald-500/5 border border-emerald-500/15">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5" /> Scaled Nutrition:
                        </span>
                        <span className="font-bold text-[var(--color-text-1)] font-mono">
                          {portion.nutrition_preview.calories_kcal.toFixed(0)} kcal
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1 text-[11px] font-mono text-[var(--color-text-2)]">
                        <div>P: <span className="text-[var(--color-text-1)] font-semibold">{portion.nutrition_preview.protein_g ?? '—'}g</span></div>
                        <div>C: <span className="text-[var(--color-text-1)] font-semibold">{portion.nutrition_preview.carbohydrates_g ?? '—'}g</span></div>
                        <div>F: <span className="text-[var(--color-text-1)] font-semibold">{portion.nutrition_preview.fat_g ?? '—'}g</span></div>
                      </div>
                    </div>
                  )}

                  {/* Inline Weight Calibration & Confirmation Input */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="pt-2 border-t border-[var(--color-border)] flex items-center gap-2"
                  >
                    <label htmlFor={`portion-weight-${portion.item_id}`} className="text-xs text-[var(--color-text-3)] whitespace-nowrap">Scale Weight:</label>
                    <div className="relative flex-1">
                      <input
                        id={`portion-weight-${portion.item_id}`}
                        type="number"
                        min="1"
                        max="2500"
                        step="1"
                        value={editingWeights[portion.item_id] || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditingWeights((prev) => ({ ...prev, [portion.item_id]: val }));
                        }}
                        className="w-full text-xs font-mono px-2 py-1 rounded bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-1)] focus:outline-hidden focus:border-amber-400 pr-6"
                      />
                      <span className="absolute right-2 top-1 text-xs text-[var(--color-text-3)]">g</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSaveCorrection(portion)}
                      disabled={isSavingCorrection[portion.item_id]}
                      className="px-2.5 py-1 text-xs font-medium rounded bg-amber-500 text-stone-900 hover:bg-amber-400 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {isSavingCorrection[portion.item_id] ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : correctionSuccess[portion.item_id] ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-800" />
                      ) : (
                        <Save className="w-3 h-3" />
                      )}
                      <span>{hasConfirmed ? 'Update' : 'Confirm'}</span>
                    </button>
                  </div>

                  {/* Assumptions disclosure */}
                  {portion.calibration_assumptions.length > 0 && (
                    <div className="mt-2 pt-2 text-[10px] text-[var(--color-text-3)] leading-tight space-y-0.5">
                      {portion.calibration_assumptions.map((assump, idx) => (
                        <p key={idx} className="truncate">• {assump}</p>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Zero items fallback */}
      {!isLoading && portionData && portions.length === 0 && (
        <div className="p-4 rounded-lg bg-[var(--color-surface-2)] text-center text-xs text-[var(--color-text-3)]">
          No distinct food regions detected at threshold {confidenceThreshold}. Try lowering the confidence threshold or selecting an alternate reference plate.
        </div>
      )}

      {/* Scientific & Clinical Disclaimer */}
      <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/15 flex items-start gap-2.5 text-[11px] text-[var(--color-text-3)]">
        <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong className="text-amber-300/90 font-medium">Portion & Volume Disclaimer: </strong>
          Camera-derived portion estimates are visual approximations based on 2D surface projection, geometric primitives, and typical food densities. They are not laboratory measurements. For clinical or precision dietary requirements, enter measured scale weight using the input field above.
        </div>
      </div>
    </div>
  );
}

