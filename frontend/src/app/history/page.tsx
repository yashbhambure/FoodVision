'use client';

import { useHydrated } from '@/hooks/useHydrated';
import React, { useEffect, useState } from 'react';
import { HistoryPanel } from '@/components/panels/HistoryPanel';
import { getLocalHistory, clearAllLocalHistory, type LocalHistoryRecord } from '@/services/localFeedback';
import { listTaughtDishes } from '@/services/api';
import type { TaughtDishItem } from '@/types';

export default function HistoryPage() {
  const hydrated = useHydrated();
  const [history, setHistory] = useState<LocalHistoryRecord[]>(getLocalHistory);
  const [taughtDishes, setTaughtDishes] = useState<TaughtDishItem[]>([]);

  useEffect(() => {
    listTaughtDishes()
      .then((res) => setTaughtDishes(res.dishes || []))
      .catch(() => {});
  }, []);

  const handleClearAll = () => {
    if (confirm('Clear all local prediction history?')) {
      clearAllLocalHistory();
      setHistory([]);
    }
  };

  return (
    <div>
      <HistoryPanel
        history={hydrated ? history : []}
        onHistoryChange={setHistory}
        onClearAll={handleClearAll}
        taughtDishes={taughtDishes}
      />
    </div>
  );
}
