import React from 'react';
import { ArrowRight, CheckCircle, Cpu, Eye, Layers, ShieldCheck } from 'lucide-react';

interface PipelinePreviewProps {
  className?: string;
  threshold?: string;
}

export const PipelinePreview: React.FC<PipelinePreviewProps> = ({
  className = '',
  threshold = '40%',
}) => {
  const stages = [
    {
      id: 1,
      name: 'Image Input',
      spec: '224 \u00D7 224 RGB',
      detail: 'JPEG, PNG, WebP image matrix',
      icon: <Eye style={{ width: 18, height: 18 }} />,
    },
    {
      id: 2,
      name: 'Preprocessing',
      spec: 'Tensor [1, 3, 224, 224]',
      detail: 'Center crop & ImageNet normalization',
      icon: <Layers style={{ width: 18, height: 18 }} />,
    },
    {
      id: 3,
      name: 'ConvNeXt-Tiny',
      spec: '768-d Feature Vector',
      detail: '4 hierarchical convolutional stages',
      icon: <Cpu style={{ width: 18, height: 18 }} />,
    },
    {
      id: 4,
      name: 'Classification',
      spec: '101 Logits & Softmax',
      detail: 'Top-5 probabilities & rank ordering',
      icon: <CheckCircle style={{ width: 18, height: 18 }} />,
    },
    {
      id: 5,
      name: 'Guardrail & Calories',
      spec: `\u2265 ${threshold} Confidence`,
      detail: 'Suppression gate & serving lookup',
      icon: <ShieldCheck style={{ width: 18, height: 18 }} />,
    },
  ];

  return (
    <div
      className={`card w-full overflow-hidden ${className}`}
      style={{
        padding: 'var(--sp-5)',
        backgroundColor: 'var(--color-surface-1)',
        border: '1px solid var(--color-line)',
        borderRadius: 'var(--r-card)',
      }}
    >
      <div
        className="grid grid-cols-1 md:grid-cols-5 items-stretch"
        style={{ gap: 'var(--sp-3)' }}
      >
        {stages.map((st, i) => (
          <div
            key={st.id}
            className="flex flex-col justify-between relative"
            style={{
              padding: 'var(--sp-4)',
              backgroundColor: 'var(--color-surface-2)',
              border: '1px solid var(--color-line)',
              borderRadius: 'var(--r-ctrl)',
              minHeight: '136px',
            }}
          >
            <div>
              {/* Header with Stage Number & Icon */}
              <div className="flex items-center justify-between" style={{ marginBottom: 'var(--sp-2)' }}>
                <span
                  className="mono"
                  style={{
                    fontSize: 'var(--fs-12)',
                    fontWeight: 600,
                    color: 'var(--color-accent)',
                  }}
                >
                  0{st.id}
                </span>
                <span
                  style={{
                    color: 'var(--color-accent)',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  {st.icon}
                </span>
              </div>

              {/* Title */}
              <h4
                style={{
                  fontSize: 'var(--fs-14)',
                  fontWeight: 600,
                  color: 'var(--color-text)',
                  marginBottom: 'var(--sp-1)',
                }}
              >
                {st.name}
              </h4>

              {/* Spec */}
              <span
                className="mono block"
                style={{
                  fontSize: 'var(--fs-12)',
                  color: 'var(--color-text-2)',
                  marginBottom: 'var(--sp-2)',
                }}
              >
                {st.spec}
              </span>
            </div>

            {/* Description */}
            <p
              style={{
                fontSize: '11px',
                lineHeight: '14px',
                color: 'var(--color-text-3)',
                margin: 0,
              }}
            >
              {st.detail}
            </p>

            {/* Connecting Chevron on desktop */}
            {i < stages.length - 1 && (
              <div
                className="hidden md:flex items-center justify-center absolute"
                style={{
                  right: '-14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  zIndex: 2,
                  width: '20px',
                  height: '20px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--color-surface-1)',
                  border: '1px solid var(--color-line)',
                  color: 'var(--color-text-3)',
                }}
                aria-hidden="true"
              >
                <ArrowRight style={{ width: 10, height: 10 }} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default PipelinePreview;
