'use client';

import React from 'react';
import { Compass } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';

interface DiscoveryHeroProps {
  activeTab: 'gallery' | 'search' | 'explorer';
  onTabChange: (tab: 'gallery' | 'search' | 'explorer') => void;
  gallerySize?: number;
}

export const DiscoveryHero: React.FC<DiscoveryHeroProps> = ({
  gallerySize = 160,
}) => {
  return (
    <PageHeader
      title="Visual Food Discovery"
      description="Browse dishes by cuisine and ingredients, or search with a photo to find visually similar dishes."
      icon={<Compass className="w-5 h-5" />}
      badges={
        <span className="badge-tag badge-cyan">
          {gallerySize} Reference Dishes
        </span>
      }
    />
  );
};

