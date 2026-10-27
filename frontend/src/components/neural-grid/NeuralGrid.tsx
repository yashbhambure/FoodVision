import React from 'react';
import { useTheme } from '../../context/useTheme';

interface NeuralGridProps {
  className?: string;
}

/**
 * FoodVision AI — Infinite NeuralGrid
 * Four coordinated computational grid variants designed for Deep Learning workstation aesthetics:
 * - NeuralGrid: Global atmospheric backdrop with faint drift and radial vignette.
 * - HeroNeuralGrid: Perspective computational grid with ambient indigo illumination and subtle traveling signal pulse.
 * - WorkspaceNeuralGrid: Fine, restrained low-contrast workspace grid for image analysis.
 * - PipelineNeuralGrid: Subtle traveling signal along the inference workflow.
 * - ResultsNeuralGrid: Localized computational accent behind prediction results.
 *
 * Implemented strictly with pure CSS transforms and opacities (no React state updates in animation loop).
 * Fully respects prefers-reduced-motion and the user's Motion toggle.
 */

export const NeuralGrid: React.FC<NeuralGridProps> = ({ className = '' }) => {
  const { reducedMotion } = useTheme();

  return (
    <div
      aria-hidden="true"
      className={`neural-grid-root ${reducedMotion ? 'motion-paused' : ''} ${className}`}
      style={{
        position: 'fixed',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
        zIndex: -1,
      }}
    >
      {/* Ambient Bioluminescence Glow Pools */}
      <div
        style={{
          position: 'absolute',
          top: '-10%',
          left: '15%',
          width: '50vw',
          height: '50vw',
          maxWidth: '800px',
          maxHeight: '800px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(138, 43, 226, 0.07) 0%, transparent 70%)',
          filter: 'blur(60px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '5%',
          right: '10%',
          width: '45vw',
          height: '45vw',
          maxWidth: '700px',
          maxHeight: '700px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(0, 240, 255, 0.05) 0%, transparent 70%)',
          filter: 'blur(70px)',
        }}
      />

      {/* Primary Hairline Grid Layer */}
      <div
        className="bg-grid-layer"
        style={{
          position: 'absolute',
          top: '-32px',
          left: '-32px',
          width: 'calc(100% + 64px)',
          height: 'calc(100% + 64px)',
          backgroundImage: `
            linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
            linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px)
          `,
          backgroundSize: 'var(--grid-size, 32px) var(--grid-size, 32px)',
          animation: reducedMotion ? 'none' : 'gridDrift 75s linear infinite',
        }}
      />

      {/* Atmospheric Radial Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(ellipse 75% 65% at 50% 30%, transparent 20%, var(--color-bg) 85%)',
        }}
      />

      <style>{`
        @keyframes gridDrift {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(32px, 32px, 0); }
        }
        .motion-paused .bg-grid-layer,
        .motion-paused .neural-pulse,
        .motion-paused .pipeline-pulse {
          animation: none !important;
        }
      `}</style>
    </div>
  );
};

/**
 * HeroNeuralGrid
 * Perspective computational grid with ambient indigo glow and traveling signal pulse behind hero content.
 */
export const HeroNeuralGrid: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { reducedMotion } = useTheme();

  return (
    <div
      aria-hidden="true"
      className={`hero-neural-grid ${reducedMotion ? 'motion-paused' : ''} ${className}`}
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
        zIndex: 0,
        borderRadius: 'var(--r-card)',
      }}
    >
      {/* Soft Indigo Ambient Illumination */}
      <div
        style={{
          position: 'absolute',
          top: '-10%',
          left: '20%',
          width: '60%',
          height: '70%',
          background: 'radial-gradient(ellipse at 50% 35%, rgba(146, 133, 255, 0.08) 0%, rgba(66, 217, 232, 0.03) 45%, transparent 75%)',
          pointerEvents: 'none',
        }}
      />

      {/* Fine Perspective Grid Layer */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `
            linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
            linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px)
          `,
          backgroundSize: '28px 28px',
          opacity: 0.7,
          maskImage: 'radial-gradient(ellipse 80% 70% at 50% 40%, black 20%, transparent 80%)',
          WebkitMaskImage: 'radial-gradient(ellipse 80% 70% at 50% 40%, black 20%, transparent 80%)',
        }}
      />

      {/* Subtle Traveling Signal Pulse */}
      {!reducedMotion && (
        <div
          className="neural-pulse"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '2px',
            background: 'linear-gradient(90deg, transparent 0%, rgba(146, 133, 255, 0.4) 50%, rgba(66, 217, 232, 0.6) 80%, transparent 100%)',
            opacity: 0.6,
            animation: 'heroPulseSweep 8s ease-in-out infinite',
          }}
        />
      )}

      <style>{`
        @keyframes heroPulseSweep {
          0% { transform: translateY(-20px); opacity: 0; }
          15% { opacity: 0.7; }
          85% { opacity: 0.7; }
          100% { transform: translateY(420px); opacity: 0; }
        }
      `}</style>
    </div>
  );
};

/**
 * WorkspaceNeuralGrid
 * Fine, low-contrast grid around image upload and prediction workspace.
 */
export const WorkspaceNeuralGrid: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { reducedMotion } = useTheme();

  return (
    <div
      aria-hidden="true"
      className={`workspace-neural-grid ${reducedMotion ? 'motion-paused' : ''} ${className}`}
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
        zIndex: 0,
        borderRadius: 'var(--r-card)',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `
            linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
            linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px)
          `,
          backgroundSize: '24px 24px',
          opacity: 0.45,
          maskImage: 'radial-gradient(ellipse 90% 85% at 50% 50%, black 30%, transparent 95%)',
          WebkitMaskImage: 'radial-gradient(ellipse 90% 85% at 50% 50%, black 30%, transparent 95%)',
        }}
      />
    </div>
  );
};

/**
 * PipelineNeuralGrid
 * Subtle traveling signal along the inference workflow.
 */
export const PipelineNeuralGrid: React.FC<{ activeStage?: number; className?: string }> = ({
  className = '',
}) => {
  const { reducedMotion } = useTheme();

  return (
    <div
      aria-hidden="true"
      className={`pipeline-neural-grid ${reducedMotion ? 'motion-paused' : ''} ${className}`}
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
        zIndex: 0,
        borderRadius: 'var(--r-card)',
      }}
    />
  );
};

/**
 * ResultsNeuralGrid
 * Localized, low-opacity computational accent behind prediction results.
 */
export const ResultsNeuralGrid: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { reducedMotion } = useTheme();

  return (
    <div
      aria-hidden="true"
      className={`results-neural-grid ${reducedMotion ? 'motion-paused' : ''} ${className}`}
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
        zIndex: 0,
        borderRadius: 'var(--r-card)',
      }}
    >
      {/* Subtle Ambient Accent Glow */}
      <div
        style={{
          position: 'absolute',
          top: '-20px',
          right: '-20px',
          width: '240px',
          height: '240px',
          background: 'radial-gradient(circle at 60% 40%, rgba(146, 133, 255, 0.07) 0%, rgba(66, 217, 232, 0.04) 50%, transparent 75%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `
            linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
            linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px)
          `,
          backgroundSize: '20px 20px',
          opacity: 0.35,
          maskImage: 'radial-gradient(circle at 75% 25%, black 20%, transparent 80%)',
          WebkitMaskImage: 'radial-gradient(circle at 75% 25%, black 20%, transparent 80%)',
        }}
      />
    </div>
  );
};

export default NeuralGrid;
