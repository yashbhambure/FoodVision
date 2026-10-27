'use client';

import React, { useEffect, useState } from 'react';
import { HistoryPanel } from '@/components/panels/HistoryPanel';
import { getLocalHistory, clearAllLocalHistory, type LocalHistoryRecord } from '@/services/localFeedback';
import { listTaughtDishes } from '@/services/api';
import type { TaughtDishItem } from '@/types';

export default function HistoryPage() {
  const [history, setHistory] = useState<LocalHistoryRecord[]>([]);
  const [taughtDishes, setTaughtDishes] = useState<TaughtDishItem[]>([]);

  useEffect(() => {
    setHistory(getLocalHistory());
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
        history={history}
        onHistoryChange={setHistory}
        onClearAll={handleClearAll}
        taughtDishes={taughtDishes}
      />
    </div>
  );
}
