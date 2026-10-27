'use client';

import React, { useEffect, useState } from 'react';
import { DishesPanel } from '@/components/panels/DishesPanel';
import { listTaughtDishes } from '@/services/api';
import type { TaughtDishItem } from '@/types';

export default function DishesPage() {
  const [dishes, setDishes] = useState<TaughtDishItem[]>([]);
  const [activeSha, setActiveSha] = useState<string>('');

  useEffect(() => {
    listTaughtDishes()
      .then((data) => {
        setDishes(data.dishes || []);
        setActiveSha(data.active_checkpoint_sha256 || '');
      })
      .catch((err) => {
        console.warn('Could not load custom dishes:', err);
      });
  }, []);

  return (
    <div>
      <DishesPanel
        dishes={dishes}
        onDishesChange={setDishes}
        activeCheckpointSha={activeSha}
      />
    </div>
  );
}
