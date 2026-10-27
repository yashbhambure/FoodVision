'use client';

import React, { useEffect, useState } from 'react';

/**
 * DynamicInfiniteGrid
 * An atmospheric, infinitely moving neural grid backdrop featuring:
 * - Dual-layer GPU-accelerated parallax grid drift (60px primary + 180px super-grid)
 * - Luminous dot-matrix intersection nodes
 * - 3D dual perspective horizons (cyber floor + cyber ceiling)
 * - Floating bioluminescent nebula orbs (cyan, ultraviolet, and emerald)
 * - Periodic sweeping neural laser scanlines (horizontal + vertical)
 * - Interactive pointer spotlight tracking
 * - High-contrast balanced radial vignette mask
 */
export const DynamicInfiniteGrid: React.FC = () => {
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
      {/* Floating ambient bioluminescent nebula orbs */}
      <div className="dynamic-grid-orb-cyan" />
      <div className="dynamic-grid-orb-purple" />
      <div className="dynamic-grid-orb-emerald" />

      {/* Layer 1: Primary moving grid with glowing intersection nodes (60px) */}
      <div className="dynamic-grid-layer-primary" />

      {/* Layer 2: Secondary super-grid with counter drift & depth parallax (180px) */}
      <div className="dynamic-grid-layer-secondary" />

      {/* Layer 3: 3D perspective cyber floor at viewport base */}
      <div className="dynamic-grid-perspective-floor" />

      {/* Layer 4: 3D perspective cyber ceiling at viewport top */}
      <div className="dynamic-grid-perspective-ceiling" />

      {/* Periodic traveling neural laser sweep beams (horizontal + vertical) */}
      <div className="dynamic-grid-laser-sweep" />
      <div className="dynamic-grid-vertical-sweep" />

      {/* Interactive Cursor Spotlight Glow */}
      {cursorPos && (
        <div
          className="dynamic-grid-cursor-spotlight"
          style={{
            transform: `translate3d(${cursorPos.x}px, ${cursorPos.y}px, 0)`,
          }}
        />
      )}

      {/* Balanced contrast radial vignette mask */}
      <div className="dynamic-grid-vignette" />
    </div>
  );
};
