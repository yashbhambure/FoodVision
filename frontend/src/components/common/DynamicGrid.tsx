'use client';

import { useEffect, useRef } from 'react';

function makeNetwork(width: number, height: number) {
  const spacing = Math.max(100, Math.sqrt(width * height / 110));
  const columns = Math.ceil(width / spacing) + 1;
  const rows = Math.ceil(height / spacing) + 1;
  const nodes = Array.from({ length: rows * columns }, (_, i) => {
    const phase = i * 2.39996;
    const x = ((i % columns) + Math.sin(phase * 3.4) * .26) * width / (columns - 1);
    const y = (Math.floor(i / columns) + Math.cos(phase * 1.7) * .26) * height / (rows - 1);
    return { x, y, originX: x, originY: y, phase };
  });

  // Connect nearby neurons once per resize. The links follow their endpoints as they move.
  const links = nodes.flatMap((from, i) => {
    const column = i % columns;
    const neighbors = [i + columns];
    if (column < columns - 1) neighbors.push(i + 1, i + columns + 1);
    if (column > 0 && i % 3 !== 0) neighbors.push(i + columns - 1);
    return neighbors.filter(j => j < nodes.length).map(j => ({ from, to: nodes[j] }));
  });
  return { nodes, links, radius: spacing * .18 };
}

export function DynamicGrid() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let network: ReturnType<typeof makeNetwork>;
    let frame = 0;
    let last = 0;
    let width = 0;
    let height = 0;

    const draw = (seconds: number) => {
      const { nodes, links, radius } = network;
      ctx.clearRect(0, 0, width, height);
      ctx.beginPath();
      for (const n of nodes) {
        n.x = n.originX + radius * Math.sin(seconds * .47 + n.phase);
        n.y = n.originY + radius * Math.cos(seconds * .36 + n.phase * 1.8);
      }
      for (const { from, to } of links) {
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
      }
      ctx.lineWidth = 1;
      ctx.globalAlpha = .26;
      ctx.stroke();

      for (const n of nodes) {
        const intensity = .5 + .5 * Math.sin(seconds * 1.3 + n.phase);
        ctx.globalAlpha = .08 + .11 * intensity;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 5 + intensity * 3, 0, 2 * Math.PI);
        ctx.fill();
        ctx.globalAlpha = .6 + .36 * intensity;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 1.8 + intensity, 0, 2 * Math.PI);
        ctx.fill();
      }

      if (motion.matches) return;
      ctx.lineWidth = 2;
      for (let i = 0; i < links.length; i += 6) {
        const { from, to } = links[i];
        const t = (seconds / (2.4 + i % 5 * .3) + i * .618) % 1;
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const tail = Math.max(0, t - .09);
        ctx.globalAlpha = Math.sin(t * Math.PI);
        ctx.beginPath();
        ctx.moveTo(from.x + dx * tail, from.y + dy * tail);
        ctx.lineTo(from.x + dx * t, from.y + dy * t);
        ctx.stroke();
      }
    };

    function animate(now: number) {
      if (now - last >= 1000 / 30 - 1) {
        draw(now / 1000);
        last = now;
      }
      frame = requestAnimationFrame(animate);
    }

    const refresh = () => {
      cancelAnimationFrame(frame);
      if (document.hidden) return;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.scale(scale, scale);
      ctx.strokeStyle = ctx.fillStyle = getComputedStyle(canvas).color;
      ctx.lineCap = 'round';
      network = makeNetwork(width, height);
      draw(motion.matches ? 0 : performance.now() / 1000);
      if (!motion.matches) frame = requestAnimationFrame(animate);
    };

    const sizeObserver = new ResizeObserver(refresh);
    sizeObserver.observe(canvas);
    const themeObserver = new MutationObserver(refresh);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    motion.addEventListener('change', refresh);
    document.addEventListener('visibilitychange', refresh);
    refresh();
    return () => {
      cancelAnimationFrame(frame);
      sizeObserver.disconnect();
      themeObserver.disconnect();
      motion.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="neural-backdrop" />;
}
