"use client";
/* eslint-disable @next/next/no-img-element -- this tiny decorative orb intentionally uses raw texture maps */

import type { CSSProperties } from "react";
import type { Levers } from "@/engine/timeline-engine";

type OrbProps = {
  pressure: number;
  energy: number;
  forest: number;
  pollution: number;
  conservation: number;
  label?: string;
};

/**
 * A textured Earth disc for the Time chamber cards.
 * Uses the same public maps as the 3D Earth. Filters restating the four levers
 * are illustration only — not a climate model.
 */
export function FutureEarthOrb({ pressure, energy, forest, pollution, conservation, label }: OrbProps) {
  const p = clamp(pressure / 100);
  const e = clamp(energy / 100);
  const f = clamp(forest / 100);
  const pol = clamp(pollution / 100);
  const c = clamp(conservation / 100);

  const bright = 1.05 - p * 0.35 + e * 0.08;
  const sat = 0.7 + f * 0.5 + c * 0.15 - p * 0.25;
  const contrast = 1.05 + c * 0.08 - p * 0.1;
  const sepia = p * 0.4 + (1 - pol) * 0.2;
  const hue = -12 + f * 22 - p * 18;
  const rotate = (1 - e) * 10 - 3;

  const style = {
    "--orb-glow": p > 0.55 ? `rgba(227, 77, 91, ${0.14 + p * 0.28})` : `rgba(85, 184, 255, ${0.4 - p * 0.2})`,
    "--orb-haze": p > 0.55 ? `rgba(227, 77, 91, ${0.1 + p * 0.22})` : `rgba(107, 232, 255, ${0.3 - p * 0.12})`,
    "--haze-opacity": String(0.06 + (1 - pol) * 0.38 + p * 0.14),
    "--forest-opacity": String(0.04 + f * 0.32 + c * 0.1),
    "--scar-opacity": String((1 - f) * 0.24 + (1 - c) * 0.14 + p * 0.12),
    "--lights-opacity": String(0.12 + e * 0.5 * (1 - p * 0.3)),
    "--shade-opacity": String(0.15 + p * 0.35),
  } as CSSProperties;

  const mapFilter = `brightness(${bright}) saturate(${sat}) contrast(${contrast}) sepia(${sepia}) hue-rotate(${hue}deg)`;
  // translate must live in the same transform as rotate/scale or the map leaves the disc.
  const mapTransform = `translate(-50%, -50%) rotate(${rotate}deg) scale(1.08)`;

  return (
    <div
      className="future-orb textured"
      style={style}
      role="img"
      aria-label={
        label ??
        `Illustrative Earth. Pressure ${Math.round(pressure)}. Energy ${Math.round(energy)}, forest ${Math.round(forest)}, pollution control ${Math.round(pollution)}, conservation ${Math.round(conservation)}.`
      }
    >
      {/* img from /public — CSS background url() was not resolving under Turbopack */}
      <img
        className="orb-map"
        src="/textures/earth-color.jpg"
        alt=""
        draggable={false}
        style={{ filter: mapFilter, transform: mapTransform }}
      />
      <img
        className="orb-lights"
        src="/textures/earth-lights.png"
        alt=""
        draggable={false}
        style={{ transform: mapTransform, opacity: `var(--lights-opacity)` }}
      />
      <div className="orb-forest" aria-hidden="true" />
      <div className="orb-scar" aria-hidden="true" />
      <div className="orb-haze" aria-hidden="true" />
      <div className="orb-shade" aria-hidden="true" />
      <div className="orb-specular" aria-hidden="true" />
    </div>
  );
}

export function leversToOrb(scene: { pressure: number } & Levers) {
  return {
    pressure: scene.pressure,
    energy: scene.energy,
    forest: scene.forest,
    pollution: scene.pollution,
    conservation: scene.conservation,
  };
}

function clamp(value: number) {
  return Math.min(1, Math.max(0, value));
}
