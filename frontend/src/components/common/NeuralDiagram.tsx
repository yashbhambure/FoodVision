import React from 'react';

// Schematic only. Node counts illustrate the flow of features, not layer widths.
const layers = [4, 6, 5, 3].map((count, layer) =>
  Array.from({ length: count }, (_, i) => ({
    x: 10 + layer * 52,
    y: 45 + (i - (count - 1) / 2) * 14,
  })),
);

export function NeuralDiagram() {
  return (
    <svg viewBox="0 0 176 90" aria-hidden="true" className="neural-diagram" fill="none">
      <g stroke="currentColor" strokeWidth=".75" opacity=".28">
        {layers.slice(1).map((layer, i) => layer.map((to, j) =>
          layers[i].map((from, k) => (
            <line key={`${i}-${j}-${k}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
          ))
        ))}
      </g>
      <path d="M10 38 62 10 114 45 166 31 M10 66 62 52 114 73 166 45" stroke="currentColor" strokeWidth="1.25" />
      {layers.map((layer, i) => layer.map(({ x,y }) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="3.2" fill={i === 2 ? 'var(--accent-purple)' : 'currentColor'} />
      )))}
    </svg>
  );
}
