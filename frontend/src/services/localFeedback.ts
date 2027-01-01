/**
 * frontend/src/services/localFeedback.ts
 * Strictly browser-local storage for prediction history and field-test feedback.
 *
 * Requirements:
 * - Stores up to 1,000 items (no silent cap of 50).
 * - Detects QuotaExceededError and notifies caller/user.
 * - Structured feedback references: { kind: 'food101' | 'taught' | 'not_in_list' | 'not_food', id, name_snapshot }
 * - Feedback decision: 'yes' | 'no' | 'not_sure'
 * - Schema versioning (v2) with automatic migration from v1/legacy items.
 * - Pure statistics functions: Top-1 accuracy with 95% Wilson interval, Top-5 hit rate,
 *   accuracy by confidence band, common mistakes, share of 'Not in the list' and 'Not food'.
 * - CSV and JSON export without image blobs.
 * - Zero server storage, privacy-preserving.
 */

import type { CalorieInfo, PredictionItem } from '../types';

export const FEEDBACK_SCHEMA_VERSION = 2;
export const MAX_HISTORY_CAP = 1000;

// Keep only small browser-local previews. The full file and EXIF metadata
// never enter the history store or its exports.
export async function makeHistoryThumbnail(file: File): Promise<string | null> {
  try {
    const image = await createImageBitmap(file);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 64;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      const side = Math.min(image.width, image.height);
      ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 64, 64);
      return canvas.toDataURL('image/jpeg', 0.66);
    } finally {
      image.close();
    }
  } catch {
    return null;
  }
}

export const HISTORY_STORAGE_KEY = 'foodvision_prediction_history_v2';

export type FeedbackDecision = 'yes' | 'no' | 'not_sure';
export type FeedbackTargetKind = 'food101' | 'taught' | 'not_in_list' | 'not_food';

export interface StructuredFeedbackReference {
  kind: FeedbackTargetKind;
  id: string;
  name_snapshot: string;
}

export interface FeedbackRecord {
  decision: FeedbackDecision;
  reference?: StructuredFeedbackReference | null;
  timestamp: number;
}

export interface LocalHistoryRecord {
  schema_version: number;
  id: string;
  timestamp: number;
  preview_url?: string | null;
  predicted_class: string;
  raw_class: string;
  confidence: number;
  confidence_percentage: string;
  calories?: number | null;
  serving?: string | null;
  calorie_info?: CalorieInfo | null;
  top_predictions: PredictionItem[];
  inference_mode: string;
  inference_time_ms: number;
  is_low_confidence: boolean;
  reliability_str?: string | null;
  unfamiliar_warning?: string | null;
  matched_taught_dish_name?: string | null;
  candidate_guess?: string | null;
  feedback?: FeedbackRecord | null;
}

export interface WilsonInterval {
  low: number;
  high: number;
  low_pct: string;
  high_pct: string;
  centre: number;
}

export interface ConfidenceBandStats {
  band: string;
  min_conf: number;
  max_conf: number;
  total_labelled: number;
  correct_count: number;
  accuracy: number;
  accuracy_pct: string;
}

export interface CommonMistake {
  predicted: string;
  actual: string;
  count: number;
}

export interface FieldTestStats {
  total_history_count: number;
  total_labelled: number;
  yes_count: number;
  no_count: number;
  not_sure_count: number;
  top1_accuracy: number;
  top1_accuracy_pct: string;
  top1_wilson: WilsonInterval;
  top5_eligible_count: number;
  top5_hits: number;
  top5_hit_rate: number;
  top5_hit_rate_pct: string;
  accuracy_by_band: ConfidenceBandStats[];
  common_mistakes: CommonMistake[];
  not_in_list_count: number;
  not_in_list_share: number;
  not_in_list_share_pct: string;
  not_food_count: number;
  not_food_share: number;
  not_food_share_pct: string;
  has_insufficient_sample_warning: boolean;
}

/**
 * Calculates 95% Wilson score interval for binomial proportions.
 */
export function computeWilsonScoreInterval(
  successes: number,
  total: number,
  z: number = 1.959963984540054
): WilsonInterval {
  if (total <= 0) {
    return {
      low: 0,
      high: 0,
      low_pct: '0.0%',
      high_pct: '0.0%',
      centre: 0,
    };
  }
  const p = Math.max(0, Math.min(1, successes / total));
  const z2 = z * z;
  const denom = 1 + z2 / total;
  const centre = (p + z2 / (2 * total)) / denom;
  const spread = (z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total)) / denom;

  let low = Math.max(0, centre - spread);
  let high = Math.min(1, centre + spread);
  if (successes <= 0) low = 0;
  if (successes >= total) high = 1;

  return {
    low,
    high,
    low_pct: `${(low * 100).toFixed(1)}%`,
    high_pct: `${(high * 100).toFixed(1)}%`,
    centre,
  };
}

/**
 * Migrates a raw history item (potentially from legacy schema v1 or untyped) to Schema v2.
 */
export function migrateHistoryRecord(raw: unknown): LocalHistoryRecord {
  const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  // Check feedback migration
  let migratedFeedback: FeedbackRecord | null = null;
  if (item.feedback && typeof item.feedback === 'object') {
    const fb = item.feedback as Record<string, unknown>;
    const decision: FeedbackDecision =
      fb.decision === 'yes' || fb.decision === 'no' || fb.decision === 'not_sure'
        ? fb.decision
        : 'yes';
    let ref: StructuredFeedbackReference | null = null;
    if (fb.reference && typeof fb.reference === 'object') {
      const r = fb.reference as Record<string, unknown>;
      const kind: FeedbackTargetKind =
        r.kind === 'food101' || r.kind === 'taught' || r.kind === 'not_in_list' || r.kind === 'not_food'
          ? r.kind
          : 'food101';
      ref = {
        kind,
        id: String(r.id || ''),
        name_snapshot: String(r.name_snapshot || ''),
      };
    }
    migratedFeedback = {
      decision,
      reference: ref,
      timestamp: typeof fb.timestamp === 'number' ? fb.timestamp : Number(item.timestamp || Date.now()),
    };
  } else if (typeof item.feedback === 'string') {
    // Legacy format ('agree' | 'disagree')
    if (item.feedback === 'agree') {
      migratedFeedback = {
        decision: 'yes',
        reference: null,
        timestamp: Number(item.timestamp || Date.now()),
      };
    } else if (item.feedback === 'disagree') {
      migratedFeedback = {
        decision: 'no',
        reference: null,
        timestamp: Number(item.timestamp || Date.now()),
      };
    }
  }

  // Ensure top_predictions is an array
  const topPreds = Array.isArray(item.top_predictions)
    ? (item.top_predictions as PredictionItem[])
    : [];

  const conf = typeof item.confidence === 'number' ? item.confidence : 0;
  const confPct = typeof item.confidence_percentage === 'string'
    ? item.confidence_percentage
    : `${(conf * 100).toFixed(1)}%`;

  return {
    schema_version: FEEDBACK_SCHEMA_VERSION,
    id: String(item.id || `hist_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`),
    timestamp: typeof item.timestamp === 'number' ? item.timestamp : Date.now(),
    preview_url: typeof item.preview_url === 'string' && item.preview_url.startsWith('data:image/jpeg;base64,')
      ? item.preview_url : null,
    predicted_class: String(item.predicted_class || 'unknown'),
    raw_class: String(item.raw_class || item.predicted_class || 'unknown'),
    confidence: conf,
    confidence_percentage: confPct,
    calories: typeof item.calories === 'number' ? item.calories : null,
    serving: typeof item.serving === 'string' ? item.serving : null,
    calorie_info: (item.calorie_info as CalorieInfo) || null,
    top_predictions: topPreds,
    inference_mode: String(item.inference_mode || 'standard'),
    inference_time_ms: typeof item.inference_time_ms === 'number' ? item.inference_time_ms : 0,
    is_low_confidence: Boolean(item.is_low_confidence),
    reliability_str: typeof item.reliability_str === 'string' ? item.reliability_str : null,
    unfamiliar_warning: typeof item.unfamiliar_warning === 'string' ? item.unfamiliar_warning : null,
    matched_taught_dish_name:
      typeof item.matched_taught_dish_name === 'string' ? item.matched_taught_dish_name : null,
    candidate_guess: typeof item.candidate_guess === 'string' ? item.candidate_guess : null,
    feedback: migratedFeedback,
  };
}

/**
 * Load all history items from localStorage with schema migration.
 */
export function getLocalHistory(): LocalHistoryRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(migrateHistoryRecord);
  } catch (err) {
    console.warn('[LocalFeedback] Failed to parse local history:', err);
    return [];
  }
}

export interface SaveHistoryResult {
  success: boolean;
  history: LocalHistoryRecord[];
  quotaExceeded: boolean;
  error?: string;
}

/**
 * Saves or updates a history record in localStorage.
 * Detects storage quota errors (QuotaExceededError) and communicates to caller.
 */
export function saveLocalHistoryRecord(record: LocalHistoryRecord): SaveHistoryResult {
  if (typeof window === 'undefined') {
    return { success: false, history: [], quotaExceeded: false };
  }
  try {
    const existing = getLocalHistory();
    // Cap at MAX_HISTORY_CAP (1,000 items)
    const filtered = existing.filter((item) => item.id !== record.id);
    const updated = [record, ...filtered].slice(0, MAX_HISTORY_CAP);

    // Reserve space for feedback. Evict old previews before dropping any records.
    let remaining = 1_000_000;
    for (const entry of updated) {
      if (!entry.preview_url) continue;
      if (entry.preview_url.length > remaining) entry.preview_url = null;
      else remaining -= entry.preview_url.length;
    }
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
    } catch (error) {
      if (!(error instanceof DOMException) || !['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED'].includes(error.name)) throw error;
      for (const entry of updated) entry.preview_url = null;
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
    }
    return {
      success: true,
      history: updated,
      quotaExceeded: false,
    };
  } catch (err: unknown) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22 ||
        err.code === 1014);

    return {
      success: false,
      history: getLocalHistory(),
      quotaExceeded: isQuota,
      error: isQuota
        ? 'Browser storage quota exceeded. Please export your history or delete older photos.'
        : String(err),
    };
  }
}

/**
 * Records structured feedback on a specific history item.
 */
export function recordFeedback(
  historyId: string,
  decision: FeedbackDecision,
  reference?: StructuredFeedbackReference | null
): SaveHistoryResult {
  const history = getLocalHistory();
  const target = history.find((h) => h.id === historyId);
  if (!target) {
    return {
      success: false,
      history,
      quotaExceeded: false,
      error: `History item ${historyId} not found.`,
    };
  }

  const updatedRecord: LocalHistoryRecord = {
    ...target,
    feedback: {
      decision,
      reference: reference || null,
      timestamp: Date.now(),
    },
  };

  return saveLocalHistoryRecord(updatedRecord);
}

/**
 * Delete a specific history item by ID.
 */
export function deleteLocalHistoryRecord(id: string): LocalHistoryRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const existing = getLocalHistory();
    const updated = existing.filter((item) => item.id !== id);
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

/**
 * Clear all local history.
 */
export function clearAllLocalHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
  } catch {}
}

/**
 * Computes verified field-test statistics from local history records.
 * Follows strict mathematical specifications.
 */
export function computeFieldTestStats(records: LocalHistoryRecord[]): FieldTestStats {
  const total_history_count = records.length;

  let yes_count = 0;
  let no_count = 0;
  let not_sure_count = 0;

  let top5_eligible = 0;
  let top5_hits = 0;

  let not_in_list_count = 0;
  let not_food_count = 0;

  const mistakesMap: Record<string, number> = {};

  // Confidence bands: [<0.40, 0.40-0.70, 0.70-0.90, >=0.90]
  const bands: ConfidenceBandStats[] = [
    { band: '< 40% (Low Guardrail)', min_conf: 0.0, max_conf: 0.4, total_labelled: 0, correct_count: 0, accuracy: 0, accuracy_pct: '0.0%' },
    { band: '40% - 69% (Moderate)', min_conf: 0.4, max_conf: 0.7, total_labelled: 0, correct_count: 0, accuracy: 0, accuracy_pct: '0.0%' },
    { band: '70% - 89% (High)', min_conf: 0.7, max_conf: 0.9, total_labelled: 0, correct_count: 0, accuracy: 0, accuracy_pct: '0.0%' },
    { band: '≥ 90% (Very High)', min_conf: 0.9, max_conf: 1.01, total_labelled: 0, correct_count: 0, accuracy: 0, accuracy_pct: '0.0%' },
  ];

  for (const item of records) {
    if (!item.feedback) continue;
    const { decision, reference } = item.feedback;

    if (decision === 'yes') {
      yes_count++;
      top5_hits++;
      top5_eligible++;

      // Assign to band
      for (const b of bands) {
        if (item.confidence >= b.min_conf && item.confidence < b.max_conf) {
          b.total_labelled++;
          b.correct_count++;
          break;
        }
      }
    } else if (decision === 'no') {
      no_count++;

      // Check reference
      if (reference) {
        if (reference.kind === 'not_in_list') {
          not_in_list_count++;
        } else if (reference.kind === 'not_food') {
          not_food_count++;
        } else if (reference.kind === 'food101' || reference.kind === 'taught') {
          // Check if reference dish is in stored top_predictions
          top5_eligible++;
          const inTop5 = (item.top_predictions || []).some(
            (p) =>
              p.class_name.toLowerCase() === reference.name_snapshot.toLowerCase() ||
              p.raw_class.toLowerCase() === reference.id.toLowerCase()
          );
          if (inTop5) {
            top5_hits++;
          }

          // Register mistake
          const key = `${item.predicted_class} → ${reference.name_snapshot}`;
          mistakesMap[key] = (mistakesMap[key] || 0) + 1;
        }
      }

      // Assign to band
      for (const b of bands) {
        if (item.confidence >= b.min_conf && item.confidence < b.max_conf) {
          b.total_labelled++;
          break;
        }
      }
    } else if (decision === 'not_sure') {
      not_sure_count++;
    }
  }

  // Labelled photos evaluating accuracy are yes + no
  const total_labelled = yes_count + no_count;
  const top1_acc = total_labelled > 0 ? yes_count / total_labelled : 0;
  const top1_wilson = computeWilsonScoreInterval(yes_count, total_labelled);

  const top5_hit_rate = top5_eligible > 0 ? top5_hits / top5_eligible : 0;

  // Format bands
  for (const b of bands) {
    b.accuracy = b.total_labelled > 0 ? b.correct_count / b.total_labelled : 0;
    b.accuracy_pct = b.total_labelled > 0 ? `${(b.accuracy * 100).toFixed(1)}%` : 'N/A';
  }

  // Sort mistakes by count desc
  const common_mistakes: CommonMistake[] = Object.entries(mistakesMap)
    .map(([pair, count]) => {
      const [predicted, actual] = pair.split(' → ');
      return { predicted, actual, count };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const not_in_list_share = no_count > 0 ? not_in_list_count / no_count : 0;
  const not_food_share = no_count > 0 ? not_food_count / no_count : 0;

  return {
    total_history_count,
    total_labelled,
    yes_count,
    no_count,
    not_sure_count,
    top1_accuracy: top1_acc,
    top1_accuracy_pct: total_labelled > 0 ? `${(top1_acc * 100).toFixed(1)}%` : 'N/A',
    top1_wilson,
    top5_eligible_count: top5_eligible,
    top5_hits,
    top5_hit_rate,
    top5_hit_rate_pct: top5_eligible > 0 ? `${(top5_hit_rate * 100).toFixed(1)}%` : 'N/A',
    accuracy_by_band: bands,
    common_mistakes,
    not_in_list_count,
    not_in_list_share,
    not_in_list_share_pct: `${(not_in_list_share * 100).toFixed(1)}%`,
    not_food_count,
    not_food_share,
    not_food_share_pct: `${(not_food_share * 100).toFixed(1)}%`,
    has_insufficient_sample_warning: total_labelled < 30,
  };
}

/**
 * Exports history records to structured CSV (no image binary blobs).
 */
export function exportHistoryToCsv(records: LocalHistoryRecord[]): string {
  const headers = [
    'id',
    'timestamp',
    'iso_date',
    'predicted_class',
    'confidence',
    'is_low_confidence',
    'feedback_decision',
    'actual_class_kind',
    'actual_class_id',
    'actual_class_name',
    'inference_time_ms',
  ];

  const escapeCsv = (val: string | number | null | undefined): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = records.map((r) => {
    const isoDate = new Date(r.timestamp).toISOString();
    const fb = r.feedback;
    return [
      escapeCsv(r.id),
      escapeCsv(r.timestamp),
      escapeCsv(isoDate),
      escapeCsv(r.predicted_class),
      escapeCsv(r.confidence.toFixed(4)),
      escapeCsv(r.is_low_confidence ? 'true' : 'false'),
      escapeCsv(fb ? fb.decision : ''),
      escapeCsv(fb && fb.reference ? fb.reference.kind : ''),
      escapeCsv(fb && fb.reference ? fb.reference.id : ''),
      escapeCsv(fb && fb.reference ? fb.reference.name_snapshot : ''),
      escapeCsv(r.inference_time_ms),
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

/**
 * Exports history records to clean structured JSON (no image binary blobs).
 */
export function exportHistoryToJson(records: LocalHistoryRecord[]): string {
  const stripped = records.map((r) => ({
    schema_version: r.schema_version,
    id: r.id,
    timestamp: r.timestamp,
    iso_date: new Date(r.timestamp).toISOString(),
    predicted_class: r.predicted_class,
    raw_class: r.raw_class,
    confidence: r.confidence,
    confidence_percentage: r.confidence_percentage,
    is_low_confidence: r.is_low_confidence,
    calories: r.calories,
    top_predictions: r.top_predictions.map((p) => ({
      rank: p.rank,
      class_name: p.class_name,
      confidence: p.confidence,
    })),
    feedback: r.feedback
      ? {
          decision: r.feedback.decision,
          reference: r.feedback.reference || null,
          timestamp: r.feedback.timestamp,
        }
      : null,
    inference_time_ms: r.inference_time_ms,
    inference_mode: r.inference_mode,
  }));

  return JSON.stringify(
    {
      export_schema_version: FEEDBACK_SCHEMA_VERSION,
      exported_at: new Date().toISOString(),
      record_count: stripped.length,
      records: stripped,
    },
    null,
    2
  );
}
