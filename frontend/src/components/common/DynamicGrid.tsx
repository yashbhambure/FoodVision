'use client';

import React, { useEffect, useState } from 'react';

/**
 * DynamicGrid
 * An atmospheric ambient grid backdrop featuring:
 * - Dual-layer GPU-accelerated parallax grid drift
 * - Luminous dot-matrix intersection nodes
 * - 3D dual perspective horizons
 * - Floating ambient nebula orbs
 * - Interactive pointer spotlight tracking
 */
export const DynamicGrid: React.FC = () => {
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let animationFrameId: number;
    const handleMouseMove = (e: MouseEvent) => {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = requestAnimationFrame(() => {
        setCursorPos({ x: e.clientX, y: e.clientY });
      });
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div className="dynamic-grid-container" aria-hidden="true">
      <div className="dynamic-grid-orb-cyan" />
      <div className="dynamic-grid-orb-purple" />
      <div className="dynamic-grid-orb-emerald" />

      <div className="dynamic-grid-layer-primary" />
      <div className="dynamic-grid-layer-secondary" />

      <div className="dynamic-grid-perspective-floor" />
      <div className="dynamic-grid-perspective-ceiling" />

      <div className="dynamic-grid-laser-sweep" />
      <div className="dynamic-grid-vertical-sweep" />

      {cursorPos && (
        <div
          className="dynamic-grid-spotlight"
          style={{
            transform: `translate3d(${cursorPos.x - 250}px, ${cursorPos.y - 250}px, 0)`,
          }}
        />
      )}

      <div className="dynamic-grid-vignette" />
    </div>
  );
};
