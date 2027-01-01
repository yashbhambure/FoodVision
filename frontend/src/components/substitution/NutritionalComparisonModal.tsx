'use client';

import { scheduleRequest } from '@/services/scheduleRequest';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { compareSubstitutions } from '@/services/api';
import type {
  SubstitutionCandidate,
  SubstitutionCompareResponse,
} from '@/types/substitution';
import { ComparisonErrorState } from './ComparisonErrorState';
import { ComparisonHeader } from './ComparisonHeader';
import { ComparisonLoadingState } from './ComparisonLoadingState';
import { ComparisonSummary } from './ComparisonSummary';
import { NutrientComparisonTable } from './NutrientComparisonTable';
import { ServingComparisonSelector } from './ServingComparisonSelector';

interface NutritionalComparisonModalProps {
  isOpen: boolean;
  baseFoodKey: string;
  baseFoodName: string;
  candidate: SubstitutionCandidate | null;
  onClose: () => void;
}

export const NutritionalComparisonModal: React.FC<NutritionalComparisonModalProps> = ({
  isOpen,
  baseFoodKey,
  baseFoodName,
  candidate,
  onClose,
}) => {
  const [servingSize, setServingSize] = useState<
    'small' | 'medium' | 'large' | 'custom' | null
  >('medium');
  const [customWeightG, setCustomWeightG] = useState<number>(150);

  const [compareData, setCompareData] = useState<SubstitutionCompareResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Focus restoration & container refs
  const prevActiveElementRef = useRef<HTMLElement | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  // Request sequencing guard against race conditions
  const requestSeqRef = useRef<number>(0);

  // Core API comparison fetcher
  const executeCompare = useCallback(
    async (
      serving: 'small' | 'medium' | 'large' | 'custom' | null,
      customG: number
    ) => {
      if (!candidate || !baseFoodKey) return;

      const seq = ++requestSeqRef.current;
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const response = await compareSubstitutions({
          base_food_key: baseFoodKey,
          candidate_food_keys: [candidate.food_key],
          serving_size: serving || undefined,
          custom_weight_g: serving === 'custom' ? customG : undefined,
        });

        // Prevent stale responses from overwriting current request
        if (seq !== requestSeqRef.current) return;

        setCompareData(response);
      } catch (err: unknown) {
        if (seq !== requestSeqRef.current) return;

        const msg = err instanceof Error ? err.message : String(err);
        setErrorMessage(msg || 'Failed to compare nutritional values.');
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
        }
      }
    },
    [baseFoodKey, candidate]
  );

  // Trigger comparison when modal opens or candidate changes
  useEffect(() => scheduleRequest(() => {
    if (isOpen && candidate) {
      executeCompare(servingSize, customWeightG);
    } else {
      setCompareData(null);
      setErrorMessage(null);
    }
  }), [isOpen, candidate, executeCompare, servingSize, customWeightG]);

  // Manage focus restoration, body scroll lock, focus trapping, and Escape key
  useEffect(() => {
    if (!isOpen) return;

    prevActiveElementRef.current = document.activeElement as HTMLElement | null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Set focus to the modal container
    setTimeout(() => {
      modalRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
      prevActiveElementRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen || !candidate) {
    return null;
  }

  // Selected comparison item from response
  const comparisonItem = compareData?.comparisons?.[0] || null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="comparison-modal-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="max-w-4xl w-full app-panel p-3.5 sm:p-6 my-auto relative space-y-6 max-h-[94vh] overflow-y-auto shadow-2xl focus:outline-hidden"
      >
        {/* Corner Cyber Brackets */}
        <div className="corner-bracket corner-tl" />
        <div className="corner-bracket corner-tr" />
        <div className="corner-bracket corner-bl" />
        <div className="corner-bracket corner-br" />

        {/* 1. Modal Header */}
        <div id="comparison-modal-title">
          <ComparisonHeader
            baseName={compareData?.base_display_name || baseFoodName}
            baseCategory={compareData?.base_food_category}
            candidateName={comparisonItem?.display_name || candidate.display_name}
            candidateCategory={comparisonItem?.food_category || candidate.food_category}
            baseWeightG={
              compareData?.base_serving_weight_g ??
              comparisonItem?.nutritional_comparison.base_serving_weight_g
            }
            candidateWeightG={
              comparisonItem?.nutritional_comparison.candidate_serving_weight_g
            }
            mode={
              comparisonItem?.nutritional_comparison.mode ||
              (servingSize === null ? 'per_100g' : 'per_serving')
            }
            onClose={onClose}
          />
        </div>

        {/* 2. Serving Comparison Selector */}
        <ServingComparisonSelector
          servingSize={servingSize}
          customWeightG={customWeightG}
          onSelectMode={(newSize, newWeight) => {
            setServingSize(newSize);
            setCustomWeightG(newWeight);
            executeCompare(newSize, newWeight);
          }}
          isLoading={isLoading}
        />

        {/* 3. Loading State */}
        {isLoading && (
          <ComparisonLoadingState
            baseName={baseFoodName}
            candidateName={candidate.display_name}
          />
        )}

        {/* 4. Error State */}
        {!isLoading && errorMessage && (
          <ComparisonErrorState
            error={errorMessage}
            onRetry={() => executeCompare(servingSize, customWeightG)}
            onClose={onClose}
          />
        )}

        {/* 5. Success Content */}
        {!isLoading && !errorMessage && comparisonItem && (
          <div className="space-y-6">
            {/* Executive Comparison Summary */}
            <ComparisonSummary
              dominantTradeOff={comparisonItem.dominant_trade_off}
              keyTradeOffs={comparisonItem.nutritional_comparison.key_trade_offs}
              deltas={comparisonItem.nutritional_comparison.deltas}
              baseFoodName={compareData?.base_display_name || baseFoodName}
              candidateName={comparisonItem.display_name}
              disclaimer={compareData?.disclaimer}
            />

            {/* Detailed Nutrient Deltas Table */}
            <div className="space-y-2">
              <span className="text-xs font-mono font-semibold text-[var(--color-text)] block uppercase tracking-wider">
                Nutrient-by-Nutrient Assay Comparison Table
              </span>
              <NutrientComparisonTable
                baseName={compareData?.base_display_name || baseFoodName}
                candidateName={comparisonItem.display_name}
                deltas={comparisonItem.nutritional_comparison.deltas}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

