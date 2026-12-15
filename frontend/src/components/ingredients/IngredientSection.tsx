'use client';

import React from 'react';
import { IngredientIntelligenceV3Card } from './IngredientIntelligenceV3Card';

interface IngredientSectionProps {
  imageFile?: File | null;
  previewUrl?: string | null;
  dishHint?: string;
  className?: string;
}

export const IngredientSection: React.FC<IngredientSectionProps> = ({
  imageFile,
  previewUrl,
  dishHint,
  className = '',
}) => {
  if (!imageFile) {
    return null;
  }

  return (
    <section aria-labelledby="ingredient-intelligence-title" className={`w-full space-y-4 ${className}`}>
      {/* Primary Phase 6D Ingredient Intelligence & Recipe Understanding Suite */}
      <IngredientIntelligenceV3Card
        imageFile={imageFile}
        previewUrl={previewUrl ?? null}
        dishHint={dishHint}
      />
    </section>
  );
};
