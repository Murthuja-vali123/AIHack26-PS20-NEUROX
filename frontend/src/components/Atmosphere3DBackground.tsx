import React, { useEffect, useRef } from 'react';

interface Particle3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  isHealthyTone: boolean;
}

export const Atmosphere3DBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = () =>
      document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const mouse = { x: width / 2, y: height / 2, active: false };
    let smoothX = 0;
    let smoothY = 0;
    let tick = 0;

    const COUNT = Math.min(80, Math.max(38, Math.floor((width * height) / 20000)));
    const particles: Particle3D[] = Array.from({ length: COUNT }, (_, i) => ({
      x: (Math.random() - 0.5) * width * 1.4,
      y: (Math.random() - 0.5) * height * 1.4,
      z: Math.random() * 800 + 120,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.25 - 0.08,
      vz: -(Math.random() * 0.45 + 0.15),
      size: Math.random() * 2.2 + 1.2,
      isHealthyTone: i % 3 === 0,
    }));

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const onMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };

    const onMouseLeave = () => {
      mouse.active = false;
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mouseleave', onMouseLeave);

    let rafId = 0;
    const focalLength = 520;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      if (prefersReduced()) {
        return;
      }

      tick += 0.008;
      const targetOffsetX = mouse.active ? ((mouse.x - width / 2) / width) * 95 : 0;
      const targetOffsetY = mouse.active ? ((mouse.y - height / 2) / height) * 75 : 0;
      smoothX += (targetOffsetX - smoothX) * 0.05;
      smoothY += (targetOffsetY - smoothY) * 0.05;

      const isLight = document.documentElement.getAttribute('data-theme') === 'light';

      // Drifting 3D ambient light pools for frosted glass refraction depth
      const blobs = [
        {
          cx: width * 0.22 + Math.sin(tick) * 40 - smoothX * 0.35,
          cy: height * 0.24 + Math.cos(tick * 0.8) * 30 - smoothY * 0.35,
          r: Math.min(width, height) * 0.38,
          color: isLight ? 'rgba(29, 138, 128, 0.16)' : 'rgba(38, 166, 154, 0.16)',
        },
        {
          cx: width * 0.78 + Math.cos(tick * 0.7) * 45 - smoothX * 0.5,
          cy: height * 0.68 + Math.sin(tick * 0.9) * 35 - smoothY * 0.5,
          r: Math.min(width, height) * 0.42,
          color: isLight ? 'rgba(76, 140, 43, 0.13)' : 'rgba(163, 217, 119, 0.11)',
        },
        {
          cx: mouse.active ? mouse.x : width * 0.5,
          cy: mouse.active ? mouse.y : height * 0.5,
          r: 260,
          color: isLight ? 'rgba(29, 138, 128, 0.09)' : 'rgba(56, 189, 248, 0.08)',
        },
      ];

      for (const b of blobs) {
        const g = ctx.createRadialGradient(b.cx, b.cy, 0, b.cx, b.cy, b.r);
        g.addColorStop(0, b.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const projected: { sx: number; sy: number; scale: number; p: Particle3D }[] = [];

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.z += p.vz;

        if (p.z < 80) {
          p.z = 920;
          p.x = (Math.random() - 0.5) * width * 1.4;
          p.y = (Math.random() - 0.5) * height * 1.4;
        }
        if (p.y < -height * 0.8) p.y = height * 0.8;

        const scale = focalLength / (focalLength + p.z);
        let sx = width / 2 + (p.x - smoothX * (1 - scale)) * scale;
        let sy = height / 2 + (p.y - smoothY * (1 - scale)) * scale;

        if (mouse.active) {
          const dx = sx - mouse.x;
          const dy = sy - mouse.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < 160) {
            const push = ((160 - dist) / 160) * 20 * scale;
            sx += (dx / dist) * push;
            sy += (dy / dist) * push;
          }
        }

        projected.push({ sx, sy, scale, p });

        const alpha = Math.min(0.65, Math.max(0.12, scale * 0.7));
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(1, p.size * scale * 1.8), 0, Math.PI * 2);
        if (p.isHealthyTone) {
          ctx.fillStyle = isLight
            ? `rgba(76, 140, 43, ${alpha})`
            : `rgba(163, 217, 119, ${alpha})`;
        } else {
          ctx.fillStyle = isLight
            ? `rgba(29, 138, 128, ${alpha})`
            : `rgba(38, 166, 154, ${alpha})`;
        }
        ctx.fill();
      }

      for (let i = 0; i < projected.length; i++) {
        const a = projected[i];
        if (a.sx < 0 || a.sx > width || a.sy < 0 || a.sy > height) continue;
        for (let j = i + 1; j < projected.length; j++) {
          const b = projected[j];
          const d = Math.hypot(a.sx - b.sx, a.sy - b.sy);
          if (d < 105) {
            const lineAlpha = (1 - d / 105) * 0.14;
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.strokeStyle = isLight
              ? `rgba(29, 138, 128, ${lineAlpha})`
              : `rgba(148, 163, 184, ${lineAlpha})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseleave', onMouseLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-90"
    />
  );
};
