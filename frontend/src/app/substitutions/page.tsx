'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeftRight } from 'lucide-react';
import { SubstitutionDashboard } from '@/components/substitution/SubstitutionDashboard';

function SubstitutionsContent() {
  const searchParams = useSearchParams();
  const foodParam = searchParams.get('food');

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--color-text)]">
              Food Substitutions &amp; Nutritional Intelligence
            </h1>
            <span className="badge-tag badge-cyan font-mono text-xs">
              PHASE 3 CERTIFIED
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[var(--color-text-2)] mt-1 max-w-2xl">
            Discover data-driven food alternatives based on verified USDA FoodData Central nutritional assays, dietary restriction filters, macro similarity, and personalized wellness goals.
          </p>
        </div>
      </div>

      {/* Main Substitution Dashboard Container */}
      <SubstitutionDashboard
        initialFoodKey={foodParam}
        embedded={false}
      />
    </div>
  );
}

export default function SubstitutionsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs font-mono text-[var(--color-text-3)] flex flex-col items-center justify-center gap-3">
          <ArrowLeftRight className="h-6 w-6 animate-pulse text-[var(--accent-cyan)]" />
          <span>Loading Food Substitution Engine...</span>
        </div>
      }
    >
      <SubstitutionsContent />
    </Suspense>
  );
}
