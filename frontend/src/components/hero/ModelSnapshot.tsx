import React from 'react';
import type { ModelInfoResponse } from '../../types';

export interface ModelSnapshotProps {
  modelInfo?: ModelInfoResponse | null;
}

/**
 * ModelSnapshot
 * Visually refined model specification card for FoodVision AI: Neural Intelligence Studio.
 * Seven aligned rows:
 * - Architecture
 * - Parameter count
 * - Input dimensions
 * - Supported classes
 * - Checkpoint
 * - Runtime device
 * - Confidence threshold
 *
 * Muted labels, aligned tabular values, subtle dividers, and responsive wrapping.
 */
export const ModelSnapshot: React.FC<ModelSnapshotProps> = ({ modelInfo }) => {
  const architecture = modelInfo?.architecture || 'ConvNeXt-Tiny';
  const paramCount = modelInfo?.parameter_count
    ? `${(modelInfo.parameter_count / 1_000_000).toFixed(1)}M (${modelInfo.parameter_count.toLocaleString()})`
    : '27.9M (27,897,797)';
  const inputSize = modelInfo?.input_size
    ? `${modelInfo.input_size[0]} \u00D7 ${modelInfo.input_size[1]} RGB`
    : '224 \u00D7 224 RGB';
  const classes = modelInfo?.num_classes ? `${modelInfo.num_classes} classes` : '101 classes';
  const ckptSize = modelInfo?.checkpoint_size_mb
    ? `${modelInfo.checkpoint_size_mb.toFixed(1)} MB`
    : '106.6 MB';
  const device = modelInfo?.device
    ? `Local ${modelInfo.device.toUpperCase()} (fp32)`
    : 'Local CPU (fp32)';
  const threshold = modelInfo?.low_confidence_threshold
    ? `${Math.round(modelInfo.low_confidence_threshold * 100)}% guardrail`
    : '40% guardrail';

  const rows = [
    { label: 'Architecture', value: architecture, note: 'fine-tuned' },
    { label: 'Parameter count', value: paramCount, tabular: true },
    { label: 'Input dimensions', value: inputSize, mono: true },
    { label: 'Supported classes', value: classes },
    { label: 'Checkpoint', value: `foodvision_v2.pth (${ckptSize})`, tabular: true },
    { label: 'Runtime device', value: device },
    { label: 'Confidence threshold', value: threshold },
  ];

  return (
    <div
      className="card w-full overflow-hidden"
      style={{
        padding: 0,
        backgroundColor: 'var(--color-surface-1)',
        border: '1px solid var(--color-line)',
        borderRadius: 'var(--r-card)',
        boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.25)',
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between"
        style={{
          padding: 'var(--sp-3) var(--sp-4)',
          borderBottom: '1px solid var(--color-line)',
          backgroundColor: 'var(--color-surface-2)',
        }}
      >
        <div className="flex items-center gap-2">
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: 'var(--color-accent-cyan, #42D9E8)',
              boxShadow: '0 0 8px var(--color-accent-cyan, #42D9E8)',
            }}
          />
          <span
            style={{
              fontSize: 'var(--fs-14)',
              fontWeight: 600,
              color: 'var(--color-text)',
            }}
          >
            Model Snapshot
          </span>
        </div>
        <span
          className="mono"
          style={{
            fontSize: 'var(--fs-12)',
            color: 'var(--color-text-3)',
          }}
        >
          foodvision_v2.pth
        </span>
      </div>

      {/* Seven Aligned Rows with Subtle Dividers */}
      <div>
        {rows.map((row, idx) => (
          <div
            key={row.label}
            className="flex items-center justify-between flex-wrap gap-2"
            style={{
              padding: '12px var(--sp-4)',
              borderBottom: idx < rows.length - 1 ? '1px solid var(--color-line)' : 'none',
              fontSize: 'var(--fs-14)',
              lineHeight: 'var(--lh-14)',
            }}
          >
            <span style={{ color: 'var(--color-text-2)', fontSize: 'var(--fs-14)' }}>
              {row.label}
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`${row.tabular ? 'tabular-nums' : ''} ${row.mono ? 'mono' : ''}`}
                style={{
                  fontWeight: 500,
                  color: 'var(--color-text)',
                  fontSize: row.mono ? 'var(--fs-12)' : 'var(--fs-14)',
                }}
              >
                {row.value}
              </span>
              {row.note && (
                <span
                  style={{
                    fontSize: 'var(--fs-12)',
                    color: 'var(--color-text-3)',
                  }}
                >
                  ({row.note})
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ModelSnapshot;
