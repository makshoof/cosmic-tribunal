"use client";

import { useEffect, useRef } from "react";

type StarfieldProps = {
  paused: boolean;
  /** Stars per 100,000 square CSS pixels. */
  density?: number;
  /** "approach" moves stars outward from the centre, like a slow camera push. */
  motion?: "drift" | "approach" | "still";
  twinkle?: boolean;
  tint?: string;
  speed?: number;
  className?: string;
};

type Star = { x: number; y: number; z: number; phase: number };

export function Starfield({
  paused,
  density = 9,
  motion = "drift",
  twinkle = true,
  tint = "244,245,248",
  speed = 1,
  className,
}: StarfieldProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    let stars: Star[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let time = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    const seed = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(((width * height) / 100_000) * density);
      stars = Array.from({ length: count }, () => ({
        x: Math.random(),
        y: Math.random(),
        z: 0.15 + Math.random() * 0.85,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    const draw = () => {
      context.clearRect(0, 0, width, height);
      time += 0.016;
      for (const star of stars) {
        if (!paused) {
          if (motion === "drift") {
            star.y += 0.00009 * star.z * speed;
            if (star.y > 1) star.y = 0;
          } else if (motion === "approach") {
            const dx = star.x - 0.5;
            const dy = star.y - 0.5;
            star.x += dx * 0.0009 * star.z * speed;
            star.y += dy * 0.0009 * star.z * speed;
            if (star.x < 0 || star.x > 1 || star.y < 0 || star.y > 1) {
              star.x = 0.35 + Math.random() * 0.3;
              star.y = 0.35 + Math.random() * 0.3;
            }
          }
        }
        const flicker = twinkle && !paused ? 0.75 + 0.25 * Math.sin(time * (0.6 + star.z) + star.phase) : 1;
        const alpha = (0.2 + star.z * 0.7) * flicker;
        const size = star.z > 0.82 ? 1.8 : star.z > 0.55 ? 1.2 : 0.8;
        context.fillStyle = `rgba(${tint},${alpha.toFixed(3)})`;
        context.beginPath();
        context.arc(star.x * width, star.y * height, size, 0, Math.PI * 2);
        context.fill();
        if (star.z > 0.9) {
          context.fillStyle = `rgba(${tint},${(alpha * 0.12).toFixed(3)})`;
          context.beginPath();
          context.arc(star.x * width, star.y * height, size * 4, 0, Math.PI * 2);
          context.fill();
        }
      }
      frame = window.requestAnimationFrame(draw);
    };

    seed();
    frame = window.requestAnimationFrame(draw);
    const observer = new ResizeObserver(seed);
    observer.observe(canvas);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [density, motion, paused, speed, tint, twinkle]);

  return <canvas ref={ref} className={className ? `starfield ${className}` : "starfield"} aria-hidden="true" />;
}
