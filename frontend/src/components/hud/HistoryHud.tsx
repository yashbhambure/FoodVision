'use client';

import React from 'react';
import {
  History,
  Trash2,
  Download,
  Flame,
  ShieldAlert,
} from 'lucide-react';
import type { HistoryItem } from '@/types';

interface HistoryHudProps {
  history: HistoryItem[];
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryHud: React.FC<HistoryHudProps> = ({
  history,
  onDeleteItem,
  onClearAll,
}) => {
  const handleExportJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(history, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `foodvision_history_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="flex flex-col gap-6">
      {/* History Header */}
      <div className="hud-panel p-6 relative overflow-hidden">
        <div className="hud-corner-bracket hud-corner-tl" />
        <div className="hud-corner-bracket hud-corner-tr" />
        <div className="hud-corner-bracket hud-corner-bl" />
        <div className="hud-corner-bracket hud-corner-br" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="hud-tag hud-tag-cyan">SESSION TELEMETRY LOG</span>
              <span className="hud-tag hud-tag-purple">{history.length} ITEMS SAVED</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
              Inference Session Telemetry History
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-2)] max-w-xl">
              Chronological log of classified culinary specimens, confidence scores, standard portion calorie lookups, and inference latencies.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <>
                <button
                  onClick={handleExportJson}
                  className="flex items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] hover:border-[var(--hud-cyan)] transition-colors"
                >
                  <Download className="h-3.5 w-3.5 text-[var(--hud-cyan)]" />
                  <span>EXPORT JSON</span>
                </button>
                <button
                  onClick={onClearAll}
                  className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/20 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>CLEAR ALL</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* History List */}
      {history.length === 0 ? (
        <div className="hud-panel p-12 flex flex-col items-center justify-center text-center min-h-[380px] relative overflow-hidden">
          <div className="hud-corner-bracket hud-corner-tl" />
          <div className="hud-corner-bracket hud-corner-tr" />
          <div className="hud-corner-bracket hud-corner-bl" />
          <div className="hud-corner-bracket hud-corner-br" />
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--color-surface-2)] text-[var(--color-text-3)] mb-3 border border-[var(--color-line)] shadow-[0_0_20px_rgba(146,133,255,0.15)]">
            <History className="h-8 w-8 text-[var(--hud-purple)]" />
          </div>
          <h4 className="text-base font-semibold text-[var(--color-text)] font-mono">
            NO SPECIMEN LOGS RECORDED YET
          </h4>
          <p className="mt-1 text-xs text-[var(--color-text-3)] max-w-sm">
            Scan culinary specimens or select sample presets from the Analyzer tab to build an automated diagnostic session log.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {history.map((item) => {
            const confPct = Math.round(item.confidence * 1000) / 10;
            const isLow = item.confidence < 0.40;

            return (
              <div
                key={item.id}
                className="hud-panel p-4 flex flex-col justify-between gap-3 relative group"
              >
                <div className="flex items-start gap-3">
                  {item.preview_url ? (
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[var(--color-line)] bg-black/40">
                      <img
                        src={item.preview_url}
                        alt={item.predicted_class}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface-2)] text-2xl">
                      🍽️
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <h4 className="font-bold text-sm text-[var(--color-text)] truncate capitalize">
                        {item.predicted_class}
                      </h4>
                      <button
                        onClick={() => onDeleteItem(item.id)}
                        className="opacity-0 group-hover:opacity-100 text-[var(--color-text-3)] hover:text-rose-400 p-1 transition-all"
                        title="Delete log"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-1 flex items-center gap-2 text-xs font-mono">
                      <span
                        className={`font-bold ${
                          isLow ? 'text-rose-400' : confPct > 80 ? 'text-[var(--hud-emerald)]' : 'text-amber-400'
                        }`}
                      >
                        {confPct}% CONF
                      </span>
                      <span className="text-[var(--color-line-strong)]">•</span>
                      <span className="text-[var(--color-text-3)] truncate">
                        {item.inference_time_ms}ms
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-1.5 text-[11px] font-mono text-[var(--color-text-3)]">
                      {isLow ? (
                        <span className="text-rose-400 flex items-center gap-1">
                          <ShieldAlert className="h-3 w-3" /> Calories Guarded
                        </span>
                      ) : item.calorie_info ? (
                        <span className="text-amber-400 flex items-center gap-1 font-bold">
                          <Flame className="h-3 w-3" /> {item.calorie_info.calories} kcal
                        </span>
                      ) : (
                        <span>N/A</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--color-line)] pt-2 text-[10px] font-mono text-[var(--color-text-3)]">
                  <span>{new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                  <span className="uppercase">{item.inference_mode}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
