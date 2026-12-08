import React, { useEffect, useRef } from 'react';

interface AirOrb3DProps {
  aqi: number;
  color: string;
  size?: number;
}

/**
 * Interactive 3D spherical atmospheric visualizer.
 * Responds to mouse hover tilt and click-drag rotation.
 */
export const AirOrb3D: React.FC<AirOrb3DProps> = ({ aqi, color, size = 112 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const interactionRef = useRef({
    rotY: 0,
    rotX: 0.25,
    velY: 0.008,
    dragging: false,
    lastX: 0,
    lastY: 0,
    hovering: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    // Fibonacci sphere points for even 3D distribution
    const N = 84;
    const points: { x: number; y: number; z: number }[] = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = goldenAngle * i;
      points.push({
        x: Math.cos(theta) * r,
        y,
        z: Math.sin(theta) * r,
      });
    }

    // Orbiting air-current ring points
    const ringCount = 24;
    const ringPts = Array.from({ length: ringCount }, (_, i) => {
      const a = (i / ringCount) * Math.PI * 2;
      return { x: Math.cos(a) * 1.24, y: Math.sin(a) * 0.2, z: Math.sin(a) * 1.24 };
    });

    let rafId = 0;

    const draw = () => {
      const reduced =
        document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      ctx.clearRect(0, 0, size, size);

      const state = interactionRef.current;
      if (!state.dragging && !reduced) {
        const speedBoost = state.hovering ? 0.022 : 0.008;
        state.velY += (speedBoost - state.velY) * 0.08;
        state.rotY += state.velY;
      }

      const cx = size / 2;
      const cy = size / 2;
      const radius = size * 0.34;

      // Ambient 3D core glow
      const grad = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.3, 4, cx, cy, radius * 1.15);
      grad.addColorStop(0, `${color}44`);
      grad.addColorStop(0.7, `${color}18`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.15, 0, Math.PI * 2);
      ctx.fill();

      const cosY = Math.cos(state.rotY);
      const sinY = Math.sin(state.rotY);
      const cosX = Math.cos(state.rotX);
      const sinX = Math.sin(state.rotX);

      const project = (pt: { x: number; y: number; z: number }) => {
        const x1 = pt.x * cosY - pt.z * sinY;
        const z1 = pt.z * cosY + pt.x * sinY;
        const y2 = pt.y * cosX - z1 * sinX;
        const z2 = z1 * cosX + pt.y * sinX;
        const perspective = 2.6 / (2.6 - z2);
        return {
          sx: cx + x1 * radius * perspective,
          sy: cy + y2 * radius * perspective,
          z: z2,
          scale: perspective,
        };
      };

      // Draw sphere nodes back-to-front
      const projSphere = points.map(project).sort((a, b) => a.z - b.z);
      for (const p of projSphere) {
        const alpha = Math.max(0.18, Math.min(0.95, (p.z + 1.1) / 2.1));
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, Math.max(1.1, 2.0 * p.scale), 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha;
        ctx.fill();
      }

      // Draw orbiting airflow ring
      const projRing = ringPts.map(project);
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      projRing.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      });
      ctx.closePath();
      ctx.stroke();

      ctx.globalAlpha = 1;
      if (!reduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [color, size, aqi]);

  return (
    <div
      className="relative flex items-center justify-center select-none cursor-grab active:cursor-grabbing"
      style={{ width: size, height: size }}
      title="Drag or hover to rotate the 3D air-quality globe"
      aria-hidden="true"
      onMouseEnter={() => {
        interactionRef.current.hovering = true;
      }}
      onMouseLeave={() => {
        interactionRef.current.hovering = false;
        interactionRef.current.dragging = false;
      }}
      onMouseDown={(e) => {
        interactionRef.current.dragging = true;
        interactionRef.current.lastX = e.clientX;
        interactionRef.current.lastY = e.clientY;
      }}
      onMouseMove={(e) => {
        const st = interactionRef.current;
        if (st.dragging) {
          const dx = e.clientX - st.lastX;
          const dy = e.clientY - st.lastY;
          st.rotY += dx * 0.015;
          st.rotX = Math.max(-1.1, Math.min(1.1, st.rotX + dy * 0.015));
          st.lastX = e.clientX;
          st.lastY = e.clientY;
        } else if (st.hovering) {
          const rect = e.currentTarget.getBoundingClientRect();
          const ny = (e.clientY - rect.top) / rect.height - 0.5;
          st.rotX += (ny * 0.6 - st.rotX) * 0.12;
        }
      }}
      onMouseUp={() => {
        interactionRef.current.dragging = false;
      }}
    >
      <canvas ref={canvasRef} style={{ width: size, height: size }} />
    </div>
  );
};
