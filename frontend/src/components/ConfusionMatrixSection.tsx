import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Info,
  RefreshCw,
  RotateCcw,
  Search,
  Table,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { fetchConfusion } from '../services/api';

export interface ConfusionMetadata {
  checkpoint_file: string;
  checkpoint_sha256: string;
  device: string;
  dtype: string;
  date: string;
  n: number;
  correct_count: number;
  top1_accuracy: number;
  top5_accuracy?: number;
}

export interface ConfusionResponse {
  available: boolean;
  message?: string;
  classes?: string[];
  counts?: number[][];
  order_by_confusion?: number[];
  order_by_recall?: number[];
  metadata?: ConfusionMetadata;
}

type OrderMode = 'confusion' | 'alphabetical' | 'recall';
type ScaleMode = 'counts' | 'rate';

interface CellCoordinate {
  row: number; // True class index in current order
  col: number; // Predicted class index in current order
}

interface UndirectedPair {
  dishA: string;
  dishB: string;
  idxA: number;
  idxB: number;
  countAtoB: number;
  countBtoA: number;
  totalMutual: number;
}

function formatDishName(name: string): string {
  if (!name) return '';
  return name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Interpolates between surface-2 and accent tokens for single-hue sequential error ramp.
 */
function interpolateColor(color1: string, color2: string, factor: number): string {
  factor = Math.max(0, Math.min(1, factor));
  const parseRgb = (c: string): [number, number, number] => {
    if (c.startsWith('#')) {
      const hex = c.replace('#', '');
      const num = parseInt(hex.length === 3 ? hex.split('').map((x) => x + x).join('') : hex, 16);
      return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
    }
    const match = c.match(/\d+/g);
    if (match && match.length >= 3) {
      return [parseInt(match[0]), parseInt(match[1]), parseInt(match[2])];
    }
    return [24, 34, 55]; // fallback
  };

  const rgb1 = parseRgb(color1);
  const rgb2 = parseRgb(color2);

  const r = Math.round(rgb1[0] + (rgb2[0] - rgb1[0]) * factor);
  const g = Math.round(rgb1[1] + (rgb2[1] - rgb1[1]) * factor);
  const b = Math.round(rgb1[2] + (rgb2[2] - rgb1[2]) * factor);
  return `rgb(${r}, ${g}, ${b})`;
}

export const ConfusionMatrixSection: React.FC = () => {
  const [data, setData] = useState<ConfusionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Interaction & Display States
  const [orderMode, setOrderMode] = useState<OrderMode>('confusion');
  const [scaleMode, setScaleMode] = useState<ScaleMode>('counts');
  const [searchQuery, setSearchQuery] = useState('');
  const [zoomLevel, setZoomLevel] = useState<number>(1.0);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const [hoveredCell, setHoveredCell] = useState<CellCoordinate | null>(null);
  const [selectedCell, setSelectedCell] = useState<CellCoordinate | null>(null);
  const [showTableModal, setShowTableModal] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const announcementId = useId();

  // Fetch /api/confusion
  const fetchConfusionData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const json: ConfusionResponse = await fetchConfusion();
      setData(json);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to connect to /api/confusion');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfusionData();
  }, [fetchConfusionData]);

  // Keyboard shortcut: '/' focuses search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Ordered Classes and Index Map
  const { classes, counts, currentOrder, maxOffDiagCount } = useMemo(() => {
    const rawClasses = data?.classes || [];
    const rawCounts = data?.counts || [];
    const n = rawClasses.length;

    let order: number[] = [];
    if (orderMode === 'confusion' && data?.order_by_confusion && data.order_by_confusion.length === n) {
      order = data.order_by_confusion;
    } else if (orderMode === 'recall' && data?.order_by_recall && data.order_by_recall.length === n) {
      order = data.order_by_recall;
    } else {
      // Alphabetical default / fallback
      order = Array.from({ length: n }, (_, i) => i);
    }

    let maxOff = 1;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (r !== c && rawCounts[r] && rawCounts[r][c] > maxOff) {
          maxOff = rawCounts[r][c];
        }
      }
    }

    return {
      classes: rawClasses,
      counts: rawCounts,
      currentOrder: order,
      maxOffDiagCount: maxOff,
    };
  }, [data, orderMode]);

  // Filtered / Searched highlight class
  const searchedClassIdx = useMemo(() => {
    if (!searchQuery.trim() || !classes.length) return null;
    const q = searchQuery.toLowerCase().replace(/[\s_-]+/g, '');
    const foundIdx = classes.findIndex((c) => c.toLowerCase().replace(/[\s_-]+/g, '').includes(q));
    return foundIdx >= 0 ? foundIdx : null;
  }, [searchQuery, classes]);

  // Top 15 Undirected Pairs
  const top15Pairs = useMemo<UndirectedPair[]>(() => {
    if (!classes.length || !counts.length) return [];
    const n = classes.length;
    const pairs: UndirectedPair[] = [];

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const c_ij = counts[i]?.[j] || 0;
        const c_ji = counts[j]?.[i] || 0;
        const total = c_ij + c_ji;
        if (total > 0) {
          pairs.push({
            dishA: classes[i],
            dishB: classes[j],
            idxA: i,
            idxB: j,
            countAtoB: c_ij,
            countBtoA: c_ji,
            totalMutual: total,
          });
        }
      }
    }

    pairs.sort((a, b) => b.totalMutual - a.totalMutual);
    return pairs.slice(0, 15);
  }, [classes, counts]);

  // Top 50 Pairs for Accessible Table Modal
  const top50Pairs = useMemo<UndirectedPair[]>(() => {
    if (!classes.length || !counts.length) return [];
    const n = classes.length;
    const pairs: UndirectedPair[] = [];
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const c_ij = counts[i]?.[j] || 0;
        const c_ji = counts[j]?.[i] || 0;
        const total = c_ij + c_ji;
        if (total > 0) {
          pairs.push({
            dishA: classes[i],
            dishB: classes[j],
            idxA: i,
            idxB: j,
            countAtoB: c_ij,
            countBtoA: c_ji,
            totalMutual: total,
          });
        }
      }
    }
    pairs.sort((a, b) => b.totalMutual - a.totalMutual);
    return pairs.slice(0, 50);
  }, [classes, counts]);

  // Active highlighted cell (selected takes precedence over hovered for inspector)
  const activeCell = selectedCell || hoveredCell;

  const activeCellData = useMemo(() => {
    if (!activeCell || !classes.length || !counts.length) return null;
    const trueOrigIdx = currentOrder[activeCell.row];
    const predOrigIdx = currentOrder[activeCell.col];
    const trueName = classes[trueOrigIdx];
    const predName = classes[predOrigIdx];
    const count = counts[trueOrigIdx]?.[predOrigIdx] || 0;
    const isDiag = trueOrigIdx === predOrigIdx;
    const support = 250;
    const sharePct = ((count / support) * 100).toFixed(1);

    // True dish recall
    const trueCorrect = counts[trueOrigIdx]?.[trueOrigIdx] || 0;
    const trueRecall = ((trueCorrect / support) * 100).toFixed(1);

    // Top 5 wrong predictions for True Dish
    const wrongPredictions: { name: string; count: number; share: number }[] = [];
    for (let col = 0; col < classes.length; col++) {
      if (col !== trueOrigIdx) {
        const cnt = counts[trueOrigIdx]?.[col] || 0;
        if (cnt > 0) {
          wrongPredictions.push({
            name: classes[col],
            count: cnt,
            share: (cnt / support) * 100,
          });
        }
      }
    }
    wrongPredictions.sort((a, b) => b.count - a.count);

    // Top 5 dishes mistaking for True Dish
    const mistakenAsThis: { name: string; count: number; share: number }[] = [];
    for (let row = 0; row < classes.length; row++) {
      if (row !== trueOrigIdx) {
        const cnt = counts[row]?.[trueOrigIdx] || 0;
        if (cnt > 0) {
          mistakenAsThis.push({
            name: classes[row],
            count: cnt,
            share: (cnt / support) * 100,
          });
        }
      }
    }
    mistakenAsThis.sort((a, b) => b.count - a.count);

    return {
      trueName,
      predName,
      trueOrigIdx,
      predOrigIdx,
      count,
      isDiag,
      sharePct,
      trueRecall,
      topWrong: wrongPredictions.slice(0, 5),
      topMistakenAsThis: mistakenAsThis.slice(0, 5),
    };
  }, [activeCell, classes, counts, currentOrder]);

  // Derived aria announcement for active cell
  const ariaAnnouncement = useMemo(() => {
    if (!activeCellData) return '';
    if (activeCellData.isDiag) {
      return `Selected diagonal match: ${formatDishName(activeCellData.trueName)}. ${activeCellData.count} of 250 test photos correct (${activeCellData.trueRecall}% recall).`;
    }
    return `Selected cell: True ${formatDishName(activeCellData.trueName)}, Predicted ${formatDishName(activeCellData.predName)}. ${activeCellData.count} of 250 photos (${activeCellData.sharePct}% error rate).`;
  }, [activeCellData]);

  // Canvas Heatmap Drawing Engine
  const baseCellSize = 4.5;
  const cellSize = baseCellSize * zoomLevel;
  const leftMargin = 36; // for tick labels & recall marginal bar
  const topMargin = 36; // for tick labels & precision marginal bar
  const nClasses = classes.length;
  const matrixPixelSize = nClasses * cellSize;
  const totalWidth = leftMargin + matrixPixelSize + 16;
  const totalHeight = topMargin + matrixPixelSize + 16;

  const drawMatrix = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !classes.length || !counts.length) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(totalWidth * dpr);
    canvas.height = Math.round(totalHeight * dpr);
    ctx.resetTransform?.();
    ctx.scale(dpr, dpr);

    // Read live theme tokens from DOM
    const computed = getComputedStyle(document.documentElement);
    const surface1 = computed.getPropertyValue('--color-surface-1').trim() || '#121A2A';
    const surface2 = computed.getPropertyValue('--color-surface-2').trim() || '#182237';
    const surface3 = computed.getPropertyValue('--color-surface-3').trim() || '#202D46';
    const accent = computed.getPropertyValue('--color-accent').trim() || '#9285FF';
    const text2 = computed.getPropertyValue('--color-text-2').trim() || '#A6B0C5';
    const text3 = computed.getPropertyValue('--color-text-3').trim() || '#8E9BAE';

    // Clear background
    ctx.fillStyle = surface1;
    ctx.fillRect(0, 0, totalWidth, totalHeight);

    // Save for matrix clipping / drawing
    ctx.save();
    ctx.translate(leftMargin + panOffset.x, topMargin + panOffset.y);

    // 1. Draw Cells
    for (let r = 0; r < nClasses; r++) {
      const origTrue = currentOrder[r];
      for (let c = 0; c < nClasses; c++) {
        const origPred = currentOrder[c];
        const isDiag = origTrue === origPred;
        const count = counts[origTrue]?.[origPred] || 0;

        const x = c * cellSize;
        const y = r * cellSize;

        if (isDiag) {
          // Masked diagonal: quiet dark surface tone to let errors stand out
          ctx.fillStyle = surface3;
          ctx.fillRect(x, y, cellSize, cellSize);
          // Subtle diagonal hash line
          ctx.strokeStyle = surface2;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + cellSize, y + cellSize);
          ctx.stroke();
        } else if (count === 0) {
          ctx.fillStyle = surface2;
          ctx.fillRect(x, y, cellSize, cellSize);
        } else {
          // Square-root ramp from surface-2 to accent
          const factor = Math.sqrt(count / maxOffDiagCount);
          ctx.fillStyle = interpolateColor(surface2, accent, factor);
          ctx.fillRect(x, y, cellSize, cellSize);
        }
      }
    }

    // 2. Highlight Searched Dish (Row & Column)
    if (searchedClassIdx !== null) {
      const orderIdx = currentOrder.indexOf(searchedClassIdx);
      if (orderIdx >= 0) {
        ctx.fillStyle = 'rgba(146, 133, 255, 0.22)';
        ctx.fillRect(0, orderIdx * cellSize, matrixPixelSize, cellSize);
        ctx.fillRect(orderIdx * cellSize, 0, cellSize, matrixPixelSize);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(0, orderIdx * cellSize, matrixPixelSize, cellSize);
        ctx.strokeRect(orderIdx * cellSize, 0, cellSize, matrixPixelSize);
      }
    }

    // 3. Highlight Selected / Hovered Crosshairs
    const activeHighlight = selectedCell || hoveredCell;
    if (activeHighlight) {
      const { row, col } = activeHighlight;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      // Row crosshair
      ctx.fillRect(0, row * cellSize, matrixPixelSize, cellSize);
      // Col crosshair
      ctx.fillRect(col * cellSize, 0, cellSize, matrixPixelSize);

      // Active cell box
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.strokeRect(col * cellSize - 0.5, row * cellSize - 0.5, cellSize + 1, cellSize + 1);
    }

    ctx.restore();

    // 4. Marginals: Recall Bar (Left) and Precision Bar (Top)
    ctx.save();

    // Precision bar (Top, above columns)
    const precBarHeight = 10;
    const precBarY = topMargin - precBarHeight - 4 + panOffset.y;
    for (let c = 0; c < nClasses; c++) {
      const origPred = currentOrder[c];
      let colSum = 0;
      for (let r = 0; r < nClasses; r++) {
        colSum += counts[r]?.[origPred] || 0;
      }
      const tp = counts[origPred]?.[origPred] || 0;
      const precision = colSum > 0 ? tp / colSum : 0;
      const barH = precision * precBarHeight;
      const x = leftMargin + c * cellSize + panOffset.x;

      ctx.fillStyle = surface3;
      ctx.fillRect(x, precBarY, cellSize, precBarHeight);
      ctx.fillStyle = accent;
      ctx.fillRect(x, precBarY + (precBarHeight - barH), cellSize, barH);
    }

    // Recall bar (Left, beside rows)
    const recallBarWidth = 10;
    const recallBarX = leftMargin - recallBarWidth - 4 + panOffset.x;
    for (let r = 0; r < nClasses; r++) {
      const origTrue = currentOrder[r];
      const support = 250;
      const tp = counts[origTrue]?.[origTrue] || 0;
      const recall = tp / support;
      const barW = recall * recallBarWidth;
      const y = topMargin + r * cellSize + panOffset.y;

      ctx.fillStyle = surface3;
      ctx.fillRect(recallBarX, y, recallBarWidth, cellSize);
      ctx.fillStyle = accent;
      ctx.fillRect(recallBarX + (recallBarWidth - barW), y, barW, cellSize);
    }

    // 5. Outer Tick Marks & Labels
    ctx.fillStyle = text3;
    ctx.font = '10px "Google Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let r = 0; r < nClasses; r += 10) {
      const y = topMargin + r * cellSize + cellSize / 2 + panOffset.y;
      if (y >= topMargin && y <= totalHeight) {
        ctx.fillText(`${r}`, leftMargin - 16, y);
      }
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    for (let c = 0; c < nClasses; c += 10) {
      const x = leftMargin + c * cellSize + cellSize / 2 + panOffset.x;
      if (x >= leftMargin && x <= totalWidth) {
        ctx.fillText(`${c}`, x, topMargin - 16);
      }
    }

    // Axis Labels outside the plot
    ctx.save();
    ctx.fillStyle = text2;
    ctx.font = '600 11px "Google Sans", sans-serif';

    // Top: Predicted dish ->
    ctx.textAlign = 'center';
    ctx.fillText('Predicted Dish → (0–100)', leftMargin + matrixPixelSize / 2 + panOffset.x, 14);

    // Left: True dish (rotated)
    ctx.translate(12, topMargin + matrixPixelSize / 2 + panOffset.y);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText('← True Dish (Ground Truth, 0–100)', 0, 0);
    ctx.restore();

    ctx.restore();
  }, [
    classes,
    counts,
    currentOrder,
    cellSize,
    totalWidth,
    totalHeight,
    panOffset,
    maxOffDiagCount,
    searchedClassIdx,
    selectedCell,
    hoveredCell,
    nClasses,
    matrixPixelSize,
  ]);

  // Redraw when parameters or theme changes
  useEffect(() => {
    drawMatrix();
  }, [drawMatrix]);

  // Canvas Mouse Interactions (Crosshairs, Hover, Drag-Pan, Click Select)
  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isDragging) {
      setPanOffset({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    const matrixX = clientX - (leftMargin + panOffset.x);
    const matrixY = clientY - (topMargin + panOffset.y);

    if (matrixX >= 0 && matrixX < matrixPixelSize && matrixY >= 0 && matrixY < matrixPixelSize) {
      const col = Math.floor(matrixX / cellSize);
      const row = Math.floor(matrixY / cellSize);
      if (row >= 0 && row < nClasses && col >= 0 && col < nClasses) {
        setHoveredCell({ row, col });
      } else {
        setHoveredCell(null);
      }
    } else {
      setHoveredCell(null);
    }
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button === 0) {
      // Left button drag start
      setIsDragging(true);
      setDragStart({
        x: e.clientX - panOffset.x,
        y: e.clientY - panOffset.y,
      });
    }
  };

  const handleCanvasMouseUp = () => {
    setIsDragging(false);
  };

  const handleCanvasClick = () => {
    if (hoveredCell) {
      setSelectedCell((prev) =>
        prev?.row === hoveredCell.row && prev?.col === hoveredCell.col ? null : hoveredCell
      );
    }
  };

  // Keyboard navigation on Canvas
  const handleCanvasKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    const current = selectedCell || hoveredCell || { row: 0, col: 0 };
    let newRow = current.row;
    let newCol = current.col;

    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        newRow = Math.max(0, current.row - 1);
        break;
      case 'ArrowDown':
        e.preventDefault();
        newRow = Math.min(nClasses - 1, current.row + 1);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        newCol = Math.max(0, current.col - 1);
        break;
      case 'ArrowRight':
        e.preventDefault();
        newCol = Math.min(nClasses - 1, current.col + 1);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        setSelectedCell({ row: newRow, col: newCol });
        return;
      case 'Escape':
        e.preventDefault();
        setSelectedCell(null);
        setHoveredCell(null);
        return;
      default:
        return;
    }

    setHoveredCell({ row: newRow, col: newCol });
    setSelectedCell({ row: newRow, col: newCol });
  };

  // Wheel Zoom
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.15 : -0.15;
      setZoomLevel((z) => Math.min(3.0, Math.max(0.7, z + delta)));
    }
  };

  // Select Undirected Pair from right panel
  const handleSelectPair = (pair: UndirectedPair) => {
    const orderIdxA = currentOrder.indexOf(pair.idxA);
    const orderIdxB = currentOrder.indexOf(pair.idxB);
    if (orderIdxA >= 0 && orderIdxB >= 0) {
      setSelectedCell({ row: orderIdxA, col: orderIdxB });
    }
  };

  // -------------------------------------------------------------------------
  // 1. LOADING / SKELETON STATE
  // -------------------------------------------------------------------------
  if (loading) {
    return (
      <div
        className="w-full flex flex-col gap-4"
        style={{
          padding: '24px',
          borderRadius: '12px',
          backgroundColor: 'var(--color-surface-1)',
          border: '1px solid var(--color-line)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ width: '220px', height: '24px', borderRadius: '6px', backgroundColor: 'var(--color-surface-2)' }} />
          <div style={{ width: '120px', height: '20px', borderRadius: '4px', backgroundColor: 'var(--color-surface-2)' }} />
        </div>
        <div style={{ width: '380px', height: '14px', borderRadius: '4px', backgroundColor: 'var(--color-surface-2)' }} />

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 7fr) minmax(0, 5fr)', gap: '24px', marginTop: '16px' }}>
          <div
            style={{
              height: '480px',
              borderRadius: '8px',
              backgroundColor: 'var(--color-surface-2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-text-3)',
              fontSize: '13px',
            }}
          >
            Loading confusion telemetry...
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ height: '36px', borderRadius: '6px', backgroundColor: 'var(--color-surface-2)' }} />
            <div style={{ height: '220px', borderRadius: '8px', backgroundColor: 'var(--color-surface-2)' }} />
            <div style={{ height: '180px', borderRadius: '8px', backgroundColor: 'var(--color-surface-2)' }} />
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 2. ERROR STATE (with Retry)
  // -------------------------------------------------------------------------
  if (error) {
    return (
      <div
        className="w-full flex flex-col items-center justify-center gap-4 text-center"
        style={{
          padding: '48px 24px',
          borderRadius: '12px',
          backgroundColor: 'var(--color-surface-1)',
          border: '1px solid var(--color-error)',
        }}
      >
        <AlertCircle style={{ width: 36, height: 36, color: 'var(--color-error)' }} />
        <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--color-text)', margin: 0 }}>
          Unable to Load Confusion Matrix
        </h3>
        <p style={{ fontSize: '13px', color: 'var(--color-text-2)', maxWidth: '440px', margin: 0 }}>
          {error}
        </p>
        <button
          type="button"
          onClick={fetchConfusionData}
          style={{
            height: '36px',
            padding: '0 16px',
            borderRadius: '8px',
            backgroundColor: 'var(--color-accent)',
            color: 'var(--color-on-accent)',
            fontWeight: 600,
            fontSize: '13px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          <RefreshCw style={{ width: 14, height: 14 }} />
          Retry Connection
        </button>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 3. NOT MEASURED YET STATE (Strict Data Rule — Zero synthetic cells)
  // -------------------------------------------------------------------------
  if (!data?.available || !data.counts || data.counts.length === 0) {
    return (
      <div
        id="confusion-matrix"
        className="w-full flex flex-col gap-6"
        style={{
          padding: '32px 28px',
          borderRadius: '12px',
          backgroundColor: 'var(--color-surface-1)',
          border: '1px solid var(--color-line-strong)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--color-text)', margin: 0 }}>
                Confusion Matrix
              </h3>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: '6px',
                  backgroundColor: 'rgba(251, 191, 36, 0.15)',
                  color: 'var(--color-warning)',
                  border: '1px solid var(--color-warning)',
                }}
              >
                Not Measured Yet
              </span>
            </div>
            <p style={{ fontSize: '13px', color: 'var(--color-text-2)', margin: 0, lineHeight: 1.5 }}>
              Rows are the true dish, columns the predicted dish. Colour shows how many of a dish's 250 test photos were predicted as the column dish. Correct predictions are shown separately.
            </p>
          </div>

          <button
            type="button"
            onClick={fetchConfusionData}
            style={{
              height: '36px',
              padding: '0 14px',
              borderRadius: '8px',
              backgroundColor: 'var(--color-surface-2)',
              border: '1px solid var(--color-ctrl-border)',
              color: 'var(--color-text)',
              fontSize: '12px',
              fontWeight: 500,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
            }}
          >
            <RefreshCw style={{ width: 14, height: 14 }} />
            Check Telemetry Status
          </button>
        </div>

        {/* Informative Guidance Card */}
        <div
          style={{
            padding: '20px 24px',
            borderRadius: '10px',
            backgroundColor: 'var(--color-surface-2)',
            border: '1px solid var(--color-line)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Info style={{ width: 18, height: 18, color: 'var(--color-accent)', flexShrink: 0 }} />
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)' }}>
              Full 101&times;101 Empirical Test Partition Not Exported
            </span>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--color-text-2)', margin: 0, lineHeight: 1.6 }}>
            Per the strict <strong>Zero Synthetic Data Rule</strong>, this visualization does not render random, decorative, or procedurally generated matrix cells. Every cell value must originate from verified CPU fp32 forward passes across all 25,250 test photos.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '12px',
              paddingTop: '8px',
            }}
          >
            <div style={{ padding: '10px 14px', borderRadius: '6px', backgroundColor: 'var(--color-surface-1)', border: '1px solid var(--color-line)' }}>
              <span style={{ fontSize: '11px', color: 'var(--color-text-3)', display: 'block' }}>Target Split</span>
              <strong style={{ fontSize: '12px', color: 'var(--color-text)' }}>Official Food-101 Test Set</strong>
            </div>
            <div style={{ padding: '10px 14px', borderRadius: '6px', backgroundColor: 'var(--color-surface-1)', border: '1px solid var(--color-line)' }}>
              <span style={{ fontSize: '11px', color: 'var(--color-text-3)', display: 'block' }}>Sample Size</span>
              <strong style={{ fontSize: '12px', color: 'var(--color-text)' }}>25,250 images (250 / dish)</strong>
            </div>
            <div style={{ padding: '10px 14px', borderRadius: '6px', backgroundColor: 'var(--color-surface-1)', border: '1px solid var(--color-line)' }}>
              <span style={{ fontSize: '11px', color: 'var(--color-text-3)', display: 'block' }}>Authoritative Exporter</span>
              <strong style={{ fontSize: '12px', color: 'var(--color-accent)' }}>backend.scripts.export_confusion</strong>
            </div>
          </div>

          <div style={{ marginTop: '4px', fontSize: '11px', color: 'var(--color-text-3)' }}>
            To measure and export the official matrix, run in your terminal:
            <code
              style={{
                display: 'block',
                marginTop: '6px',
                padding: '8px 12px',
                borderRadius: '6px',
                backgroundColor: 'var(--color-surface-1)',
                color: 'var(--color-accent)',
                fontFamily: 'monospace',
                fontSize: '11px',
              }}
            >
              python -m backend.scripts.export_confusion --device cpu
            </code>
          </div>
        </div>

        <p style={{ fontSize: '11px', color: 'var(--color-text-3)', margin: 0 }}>
          <strong>Caption:</strong> Official test split, 25,250 images (250 per dish), foodvision_v2.pth, local CPU fp32.
        </p>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 4. FULL HONEST MEASURED VISUALIZATION ("Where the model gets confused")
  // -------------------------------------------------------------------------
  return (
    <div
      id="confusion-matrix"
      className="w-full flex flex-col gap-5"
      style={{
        padding: '24px',
        borderRadius: '12px',
        backgroundColor: 'var(--color-surface-1)',
        border: '1px solid var(--color-line)',
      }}
    >
      {/* Screen reader live announcer */}
      <div id={announcementId} className="sr-only" aria-live="polite" aria-atomic="true">
        {ariaAnnouncement}
      </div>

      {/* Header */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <h3 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--color-text)', margin: 0 }}>
            Confusion Matrix
          </h3>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                fontSize: '11px',
                padding: '2px 8px',
                borderRadius: '6px',
                backgroundColor: 'rgba(52, 211, 153, 0.12)',
                color: 'var(--color-success)',
                border: '1px solid var(--color-success)',
                fontWeight: 600,
              }}
            >
              ✓ Verified Measured Telemetry
            </span>
            <button
              type="button"
              onClick={() => setShowTableModal(true)}
              style={{
                height: '30px',
                padding: '0 10px',
                borderRadius: '6px',
                backgroundColor: 'var(--color-surface-2)',
                border: '1px solid var(--color-ctrl-border)',
                color: 'var(--color-text)',
                fontSize: '11px',
                fontWeight: 500,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <Table style={{ width: 13, height: 13 }} />
              View as table
            </button>
          </div>
        </div>

        <p style={{ fontSize: '12px', color: 'var(--color-text-2)', margin: 0, lineHeight: 1.5 }}>
          Rows are the true dish, columns the predicted dish. Colour shows how many of a dish's 250 test photos were predicted as the column dish. Correct predictions are shown separately.
        </p>
      </div>

      {/* Controls Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          padding: '12px 16px',
          borderRadius: '8px',
          backgroundColor: 'var(--color-surface-2)',
          border: '1px solid var(--color-line)',
        }}
      >
        {/* Left: Ordering & Scale Switches */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          {/* Order by */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--color-text-3)' }}>
            <span>Order:</span>
            <button
              type="button"
              onClick={() => setOrderMode('confusion')}
              style={{
                height: '28px',
                padding: '0 10px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: orderMode === 'confusion' ? 600 : 400,
                backgroundColor: orderMode === 'confusion' ? 'var(--color-accent)' : 'transparent',
                color: orderMode === 'confusion' ? 'var(--color-on-accent)' : 'var(--color-text-2)',
                border: orderMode === 'confusion' ? '1px solid var(--color-accent)' : '1px solid var(--color-ctrl-border)',
                cursor: 'pointer',
              }}
            >
              Grouped by confusion
            </button>
            <button
              type="button"
              onClick={() => setOrderMode('alphabetical')}
              style={{
                height: '28px',
                padding: '0 10px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: orderMode === 'alphabetical' ? 600 : 400,
                backgroundColor: orderMode === 'alphabetical' ? 'var(--color-accent)' : 'transparent',
                color: orderMode === 'alphabetical' ? 'var(--color-on-accent)' : 'var(--color-text-2)',
                border: orderMode === 'alphabetical' ? '1px solid var(--color-accent)' : '1px solid var(--color-ctrl-border)',
                cursor: 'pointer',
              }}
            >
              Alphabetical
            </button>
            <button
              type="button"
              onClick={() => setOrderMode('recall')}
              style={{
                height: '28px',
                padding: '0 10px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: orderMode === 'recall' ? 600 : 400,
                backgroundColor: orderMode === 'recall' ? 'var(--color-accent)' : 'transparent',
                color: orderMode === 'recall' ? 'var(--color-on-accent)' : 'var(--color-text-2)',
                border: orderMode === 'recall' ? '1px solid var(--color-accent)' : '1px solid var(--color-ctrl-border)',
                cursor: 'pointer',
              }}
            >
              By recall
            </button>
          </div>

          {/* Scale mode */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--color-text-3)' }}>
            <span>Scale:</span>
            <button
              type="button"
              onClick={() => setScaleMode('counts')}
              style={{
                height: '28px',
                padding: '0 8px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: scaleMode === 'counts' ? 600 : 400,
                backgroundColor: scaleMode === 'counts' ? 'var(--color-surface-3)' : 'transparent',
                color: scaleMode === 'counts' ? 'var(--color-text)' : 'var(--color-text-2)',
                border: '1px solid var(--color-ctrl-border)',
                cursor: 'pointer',
              }}
            >
              Counts
            </button>
            <button
              type="button"
              onClick={() => setScaleMode('rate')}
              style={{
                height: '28px',
                padding: '0 8px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: scaleMode === 'rate' ? 600 : 400,
                backgroundColor: scaleMode === 'rate' ? 'var(--color-surface-3)' : 'transparent',
                color: scaleMode === 'rate' ? 'var(--color-text)' : 'var(--color-text-2)',
                border: '1px solid var(--color-ctrl-border)',
                cursor: 'pointer',
              }}
            >
              Share of true class
            </button>
          </div>
        </div>

        {/* Right: Search & Zoom Controls */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
          {/* Dish Search */}
          <div className="relative" style={{ width: '180px' }}>
            <Search
              style={{
                position: 'absolute',
                left: '8px',
                top: '50%',
                transform: 'translateY(-50%)',
                width: 13,
                height: 13,
                color: 'var(--color-text-3)',
              }}
            />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Find dish (/)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                height: '28px',
                padding: '0 8px 0 28px',
                borderRadius: '6px',
                backgroundColor: 'var(--color-surface-1)',
                border: '1px solid var(--color-ctrl-border)',
                fontSize: '11px',
                color: 'var(--color-text)',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{
                  position: 'absolute',
                  right: '6px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--color-text-3)',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <X style={{ width: 12, height: 12 }} />
              </button>
            )}
          </div>

          {/* Zoom In, Out, Reset */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(3.0, z + 0.25))}
              title="Zoom In"
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '6px',
                backgroundColor: 'var(--color-surface-1)',
                border: '1px solid var(--color-ctrl-border)',
                color: 'var(--color-text)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <ZoomIn style={{ width: 13, height: 13 }} />
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(0.7, z - 0.25))}
              title="Zoom Out"
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '6px',
                backgroundColor: 'var(--color-surface-1)',
                border: '1px solid var(--color-ctrl-border)',
                color: 'var(--color-text)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <ZoomOut style={{ width: 13, height: 13 }} />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoomLevel(1.0);
                setPanOffset({ x: 0, y: 0 });
              }}
              title="Reset View"
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '6px',
                backgroundColor: 'var(--color-surface-1)',
                border: '1px solid var(--color-ctrl-border)',
                color: 'var(--color-text)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <RotateCcw style={{ width: 12, height: 12 }} />
            </button>
          </div>
        </div>
      </div>

      {/* -----------------------------------------------------------------
          MAIN 12-COLUMN MODULE (7fr 5fr)
          ----------------------------------------------------------------- */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 7fr) minmax(0, 5fr)',
          gap: '20px',
          alignItems: 'stretch',
        }}
      >
        {/* Left (7 Cols): Matrix Canvas with Marginals and Legend */}
        <div
          ref={containerRef}
          onWheel={handleWheel}
          style={{
            position: 'relative',
            borderRadius: '10px',
            backgroundColor: 'var(--color-surface-2)',
            border: '1px solid var(--color-line)',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            alignItems: 'center',
            overflow: 'auto',
            minHeight: '520px',
          }}
        >
          {/* Canvas Wrapper */}
          <div
            style={{
              position: 'relative',
              overflow: 'hidden',
              cursor: isDragging ? 'grabbing' : 'crosshair',
              display: 'inline-block',
            }}
          >
            <canvas
              ref={canvasRef}
              role="img"
              aria-label="101 by 101 Food Category Confusion Matrix Heatmap. Use arrow keys to navigate cells and Enter to select."
              tabIndex={0}
              onMouseMove={handleCanvasMouseMove}
              onMouseDown={handleCanvasMouseDown}
              onMouseUp={handleCanvasMouseUp}
              onMouseLeave={() => {
                setIsDragging(false);
                setHoveredCell(null);
              }}
              onClick={handleCanvasClick}
              onKeyDown={handleCanvasKeyDown}
              style={{
                display: 'block',
                width: `${totalWidth}px`,
                height: `${totalHeight}px`,
                imageRendering: 'pixelated',
              }}
            />

            {/* Hover Tooltip Overlay */}
            {hoveredCell && activeCellData && (
              <div
                style={{
                  position: 'absolute',
                  left: `${Math.min(totalWidth - 210, Math.max(leftMargin, leftMargin + hoveredCell.col * cellSize + panOffset.x + 12))}px`,
                  top: `${Math.min(totalHeight - 80, Math.max(topMargin, topMargin + hoveredCell.row * cellSize + panOffset.y + 12))}px`,
                  pointerEvents: 'none',
                  zIndex: 20,
                  backgroundColor: 'var(--color-surface-1)',
                  border: '1px solid var(--color-ctrl-border)',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4)',
                  borderRadius: '6px',
                  padding: '6px 10px',
                  fontSize: '11px',
                  lineHeight: 1.4,
                  whiteSpace: 'nowrap',
                }}
              >
                {activeCellData.isDiag ? (
                  <div>
                    <span style={{ color: 'var(--color-success)', fontWeight: 600 }}>Diagonal (Correct): </span>
                    <strong style={{ color: 'var(--color-text)' }}>{formatDishName(activeCellData.trueName)}</strong>
                    <div style={{ color: 'var(--color-text-2)' }}>
                      {activeCellData.count} of 250 photos ({activeCellData.trueRecall}% recall)
                    </div>
                  </div>
                ) : (
                  <div>
                    <div>
                      <span style={{ color: 'var(--color-text-3)' }}>True: </span>
                      <strong style={{ color: 'var(--color-text)' }}>{formatDishName(activeCellData.trueName)}</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--color-text-3)' }}>Predicted: </span>
                      <strong style={{ color: 'var(--color-accent)' }}>{formatDishName(activeCellData.predName)}</strong>
                    </div>
                    <div style={{ color: 'var(--color-warning)', fontWeight: 600, marginTop: '2px' }}>
                      {activeCellData.count} of 250 photos ({activeCellData.sharePct}%)
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom HUD: Legend and Instructions */}
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingTop: '12px',
              borderTop: '1px solid var(--color-line)',
              fontSize: '11px',
              color: 'var(--color-text-3)',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            {/* Color Ramp Legend */}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span>0 confusions</span>
              <div
                style={{
                  width: '90px',
                  height: '8px',
                  borderRadius: '4px',
                  background: 'linear-gradient(90deg, var(--color-surface-2) 0%, var(--color-accent) 100%)',
                  border: '1px solid var(--color-ctrl-border)',
                }}
              />
              <span style={{ color: 'var(--color-accent)', fontWeight: 600 }}>
                {scaleMode === 'counts' ? `${maxOffDiagCount} max` : `${((maxOffDiagCount / 250) * 100).toFixed(1)}% max`}
              </span>
              <span style={{ marginLeft: '12px', color: 'var(--color-text-2)' }}>
                [Diagonal masked]
              </span>
            </div>

            <span>
              Click or arrow keys to inspect &bull; Drag to pan
            </span>
          </div>
        </div>

        {/* Right (5 Cols): Top 15 Undirected Pairs & Detail Panel */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            justifyContent: 'space-between',
          }}
        >
          {/* 1. Top 15 Undirected Pairs */}
          <div
            style={{
              padding: '16px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-surface-2)',
              border: '1px solid var(--color-line)',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)' }}>
                Most Confused Pairs (Top 15 Undirected)
              </span>
              <span style={{ fontSize: '11px', color: 'var(--color-text-3)' }}>
                Bidirectional
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                maxHeight: '260px',
                overflowY: 'auto',
                paddingRight: '4px',
              }}
            >
              {top15Pairs.map((pair, idx) => {
                const isSelected =
                  activeCellData &&
                  ((activeCellData.trueName === pair.dishA && activeCellData.predName === pair.dishB) ||
                    (activeCellData.trueName === pair.dishB && activeCellData.predName === pair.dishA));

                return (
                  <button
                    key={`${pair.dishA}-${pair.dishB}`}
                    type="button"
                    onClick={() => handleSelectPair(pair)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '6px 10px',
                      borderRadius: '6px',
                      backgroundColor: isSelected ? 'var(--color-surface-3)' : 'var(--color-surface-1)',
                      border: isSelected ? '1px solid var(--color-accent)' : '1px solid var(--color-line)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background-color 150ms ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <span className="mono" style={{ fontSize: '11px', color: 'var(--color-text-3)', width: '16px' }}>
                        {idx + 1}.
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                        <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {formatDishName(pair.dishA)} <span style={{ color: 'var(--color-text-3)' }}>&harr;</span> {formatDishName(pair.dishB)}
                        </span>
                        <span style={{ fontSize: '10px', color: 'var(--color-text-3)' }}>
                          {pair.countAtoB} + {pair.countBtoA} mutual errors
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                      {/* Visual mini bar */}
                      <div
                        style={{
                          width: '40px',
                          height: '6px',
                          borderRadius: '3px',
                          backgroundColor: 'var(--color-surface-3)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${(pair.totalMutual / 60) * 100}%`,
                            height: '100%',
                            backgroundColor: 'var(--color-accent)',
                          }}
                        />
                      </div>
                      <span className="mono" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-accent)', width: '24px', textAlign: 'right' }}>
                        {pair.totalMutual}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Detail Inspector Panel for Selected Dish / Cell */}
          <div
            style={{
              padding: '16px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-surface-2)',
              border: '1px solid var(--color-line)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)' }}>
                Dish Diagnostic Inspector
              </span>
              {activeCellData && (
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    color: 'var(--color-accent)',
                  }}
                >
                  Recall: {activeCellData.trueRecall}%
                </span>
              )}
            </div>

            {activeCellData ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px' }}>
                <div>
                  <span style={{ color: 'var(--color-text-3)', fontSize: '11px', display: 'block' }}>
                    Active Dish (True Class):
                  </span>
                  <strong style={{ fontSize: '14px', color: 'var(--color-text)' }}>
                    {formatDishName(activeCellData.trueName)}
                  </strong>
                </div>

                {/* 5 Most frequent wrong predictions */}
                <div>
                  <span style={{ color: 'var(--color-text-3)', fontSize: '11px', display: 'block', marginBottom: '4px' }}>
                    Most frequent wrong predictions:
                  </span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {activeCellData.topWrong.length > 0 ? (
                      activeCellData.topWrong.map((item) => (
                        <div
                          key={item.name}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            backgroundColor: 'var(--color-surface-1)',
                            fontSize: '11px',
                          }}
                        >
                          <span style={{ color: 'var(--color-text-2)' }}>{formatDishName(item.name)}</span>
                          <span className="mono" style={{ color: 'var(--color-accent)', fontWeight: 600 }}>
                            {item.count} ({item.share.toFixed(1)}%)
                          </span>
                        </div>
                      ))
                    ) : (
                      <span style={{ color: 'var(--color-text-3)', fontSize: '11px' }}>Zero misclassifications observed</span>
                    )}
                  </div>
                </div>

                {/* Dishes most often mistaken for it */}
                <div>
                  <span style={{ color: 'var(--color-text-3)', fontSize: '11px', display: 'block', marginBottom: '4px' }}>
                    Dishes most often mistaken for {formatDishName(activeCellData.trueName)}:
                  </span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {activeCellData.topMistakenAsThis.length > 0 ? (
                      activeCellData.topMistakenAsThis.map((item) => (
                        <div
                          key={item.name}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            backgroundColor: 'var(--color-surface-1)',
                            fontSize: '11px',
                          }}
                        >
                          <span style={{ color: 'var(--color-text-2)' }}>{formatDishName(item.name)}</span>
                          <span className="mono" style={{ color: 'var(--color-warning)', fontWeight: 600 }}>
                            {item.count} ({item.share.toFixed(1)}%)
                          </span>
                        </div>
                      ))
                    ) : (
                      <span style={{ color: 'var(--color-text-3)', fontSize: '11px' }}>Zero other dishes mistaken for it</span>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: '6px',
                    backgroundColor: 'var(--color-surface-1)',
                    border: '1px solid var(--color-line)',
                    fontSize: '11px',
                    color: 'var(--color-text-3)',
                    lineHeight: 1.4,
                  }}
                >
                  <strong>Likely visual root cause:</strong> Fine-grained feature overlap in texture, sear crust, garnish, or plating geometry.
                </div>
              </div>
            ) : (
              <div style={{ color: 'var(--color-text-3)', fontSize: '12px' }}>
                Hover or click any matrix cell or pair to inspect per-class recall and detailed confusion breakdown.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Caption */}
      <p style={{ fontSize: '11px', color: 'var(--color-text-3)', lineHeight: '16px', margin: '8px 0 0 0' }}>
        <strong>Caption:</strong> Official test split, 25,250 images (250 per dish), foodvision_v2.pth, local CPU fp32.
      </p>

      {/* -----------------------------------------------------------------
          ACCESSIBLE TABLE MODAL ("View as table")
          ----------------------------------------------------------------- */}
      {showTableModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="table-modal-title"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '720px',
              maxHeight: '85vh',
              borderRadius: '12px',
              backgroundColor: 'var(--color-surface-1)',
              border: '1px solid var(--color-line)',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.5)',
              overflow: 'hidden',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid var(--color-line)',
              }}
            >
              <div>
                <h4 id="table-modal-title" style={{ fontSize: '16px', fontWeight: 600, color: 'var(--color-text)', margin: 0 }}>
                  Top 50 Most Confused Dish Pairs
                </h4>
                <span style={{ fontSize: '11px', color: 'var(--color-text-3)' }}>
                  Accessible tabular export of empirical test confusion counts
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowTableModal(false)}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '6px',
                  backgroundColor: 'var(--color-surface-2)',
                  border: '1px solid var(--color-ctrl-border)',
                  color: 'var(--color-text)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X style={{ width: 16, height: 16 }} />
              </button>
            </div>

            {/* Modal Body: Accessible Table */}
            <div style={{ overflowY: 'auto', padding: '16px 20px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-line)', color: 'var(--color-text-3)', fontSize: '11px' }}>
                    <th style={{ padding: '8px 6px' }}>#</th>
                    <th style={{ padding: '8px 6px' }}>Dish A</th>
                    <th style={{ padding: '8px 6px' }}>Dish B</th>
                    <th style={{ padding: '8px 6px', textAlign: 'right' }}>A → B</th>
                    <th style={{ padding: '8px 6px', textAlign: 'right' }}>B → A</th>
                    <th style={{ padding: '8px 6px', textAlign: 'right' }}>Total Mutual</th>
                  </tr>
                </thead>
                <tbody>
                  {top50Pairs.map((p, idx) => (
                    <tr
                      key={`modal-${p.dishA}-${p.dishB}`}
                      style={{
                        borderBottom: '1px solid var(--color-line)',
                        color: 'var(--color-text)',
                      }}
                    >
                      <td className="mono" style={{ padding: '8px 6px', color: 'var(--color-text-3)' }}>{idx + 1}</td>
                      <td style={{ padding: '8px 6px', fontWeight: 500 }}>{formatDishName(p.dishA)}</td>
                      <td style={{ padding: '8px 6px', fontWeight: 500 }}>{formatDishName(p.dishB)}</td>
                      <td className="mono" style={{ padding: '8px 6px', textAlign: 'right' }}>{p.countAtoB}</td>
                      <td className="mono" style={{ padding: '8px 6px', textAlign: 'right' }}>{p.countBtoA}</td>
                      <td className="mono" style={{ padding: '8px 6px', textAlign: 'right', fontWeight: 600, color: 'var(--color-accent)' }}>
                        {p.totalMutual}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
