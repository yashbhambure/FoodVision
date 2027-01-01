'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeftRight } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SubstitutionDashboard } from '@/components/substitution/SubstitutionDashboard';

function SubstitutionsContent() {
  const searchParams = useSearchParams();
  const foodParam = searchParams.get('food');

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Food substitutions"
        description="Compare alternatives by calories, protein, and the dietary requirements you choose."
        icon={<ArrowLeftRight className="w-5 h-5" />}
        badges={
          <span className="badge-tag badge-cyan">
            USDA Reference Data
          </span>
        }
      />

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
