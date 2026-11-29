"use client";

import { motion } from "framer-motion";
import type { CharacterId } from "@/types/characters";

type Palette = { sky: string; deep: string; rim: string; glow: string; eye: string };

const palettes: Record<CharacterId, Palette> = {
  aurelion: { sky: "#3a2a10", deep: "#07060a", rim: "#e8c784", glow: "#d9b46a", eye: "#ffe9b8" },
  vexar: { sky: "#1a2233", deep: "#05070c", rim: "#9fb0c9", glow: "#55b8ff", eye: "#e34d5b" },
  elian: { sky: "#3a2a1a", deep: "#0a0806", rim: "#f0c99a", glow: "#e7b76a", eye: "#fff1d8" },
  chronos: { sky: "#0a2230", deep: "#03070c", rim: "#6be8ff", glow: "#55b8ff", eye: "#6be8ff" },
  terra: { sky: "#12301f", deep: "#040907", rim: "#9fd0a6", glow: "#6be8ff", eye: "#d9b46a" },
  future: { sky: "#1a2740", deep: "#070b14", rim: "#f4f5f8", glow: "#6be8ff", eye: "#ffffff" },
  narrator: { sky: "#141a2b", deep: "#050509", rim: "#d9b46a", glow: "#d9b46a", eye: "#f4f5f8" },
  forest: { sky: "#0f2415", deep: "#040805", rim: "#8fbf86", glow: "#d9b46a", eye: "#e6d9a8" },
  ocean: { sky: "#06243a", deep: "#02070d", rim: "#6be8ff", glow: "#1d4e89", eye: "#bff4ff" },
  atmosphere: { sky: "#1a2a4a", deep: "#070b14", rim: "#d5e6ff", glow: "#55b8ff", eye: "#ffffff" },
  extinct: { sky: "#201a14", deep: "#060504", rim: "#c8b8a2", glow: "#8d8378", eye: "#efe4d2" },
};

type PortraitProps = {
  id: CharacterId;
  speaking?: boolean;
  size?: "small" | "default" | "large";
  animate?: boolean;
  className?: string;
};

function Insignia({ id, palette: p }: { id: CharacterId; palette: Palette }) {
  switch (id) {
    case "aurelion":
      return (
        <g stroke={p.rim} strokeWidth="1.1" fill="none" opacity="0.9">
          {[-28, -18, -8, 0, 8, 18, 28].map((dx) => (
            <line key={dx} x1={60 + dx * 0.55} y1="46" x2={60 + dx} y2="8" opacity={1 - Math.abs(dx) / 40} />
          ))}
          <path d="M34 50 L60 38 L86 50" />
        </g>
      );
    case "vexar":
      return (
        <g>
          <path d="M30 70 L60 22 L90 70 L84 92 L36 92 Z" fill={p.deep} stroke={p.rim} strokeWidth="1" opacity="0.95" />
          <line x1="48" y1="78" x2="72" y2="78" stroke={p.eye} strokeWidth="1" opacity="0.7" />
        </g>
      );
    case "elian":
      return (
        <g>
          <circle cx="60" cy="56" r="40" fill="none" stroke={p.rim} strokeWidth="0.8" opacity="0.5" />
          <circle cx="60" cy="56" r="52" fill="none" stroke={p.rim} strokeWidth="0.5" opacity="0.25" />
        </g>
      );
    case "chronos":
      return (
        <g stroke={p.rim} strokeWidth="0.9" fill="none" opacity="0.9">
          <polygon points="60,30 84,46 80,78 40,78 36,46" />
          <path d="M44 60 H76 M60 30 V78 M48 46 L72 66 M72 46 L48 66" opacity="0.5" />
          <circle cx="60" cy="60" r="4" fill={p.eye} stroke="none" />
        </g>
      );
    case "terra":
      return (
        <g fill="none" stroke={p.rim} strokeWidth="0.9">
          <ellipse cx="60" cy="58" rx="46" ry="14" opacity="0.6" transform="rotate(-18 60 58)" />
          <path d="M60 96 C 40 86, 42 68, 60 60 C 78 68, 80 86, 60 96 Z" fill={p.sky} opacity="0.8" />
        </g>
      );
    case "future":
      return (
        <g>
          <line x1="10" y1="112" x2="110" y2="112" stroke={p.rim} strokeWidth="0.8" opacity="0.6" />
          <circle cx="60" cy="28" r="3" fill={p.eye} />
          <circle cx="60" cy="28" r="9" fill="none" stroke={p.rim} strokeWidth="0.6" opacity="0.6" />
        </g>
      );
    case "forest":
      return (
        <g fill={p.sky} stroke={p.rim} strokeWidth="0.8" opacity="0.85">
          <path d="M60 14 L84 56 H36 Z" />
          <path d="M60 34 L90 84 H30 Z" opacity="0.8" />
        </g>
      );
    case "ocean":
      return (
        <g fill="none" stroke={p.rim} strokeWidth="1" opacity="0.8">
          <path d="M14 104 c 10 -8 20 -8 30 0 s 20 8 30 0 s 20 -8 32 0" />
          <path d="M14 116 c 10 -8 20 -8 30 0 s 20 8 30 0 s 20 -8 32 0" opacity="0.5" />
        </g>
      );
    case "atmosphere":
      return (
        <g fill="none" stroke={p.rim} strokeWidth="0.7">
          <circle cx="60" cy="60" r="30" opacity="0.7" />
          <circle cx="60" cy="60" r="42" opacity="0.45" />
          <circle cx="60" cy="60" r="54" opacity="0.25" />
        </g>
      );
    case "extinct":
      return (
        <g fill="none" stroke={p.rim} strokeWidth="1" strokeDasharray="3 4" opacity="0.8">
          <ellipse cx="60" cy="56" rx="22" ry="28" />
          <path d="M28 120 C 32 96, 88 96, 92 120" />
        </g>
      );
    default:
      return null;
  }
}

export function CharacterPortrait({ id, speaking = false, size = "default", animate = true, className }: PortraitProps) {
  const p = palettes[id] ?? palettes.narrator;
  const uid = `p-${id}`;
  const hooded = id === "vexar";
  const faceless = id === "extinct" || id === "atmosphere" || id === "narrator";
  const classes = ["portrait", size !== "default" ? size : "", speaking ? "speaking" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <motion.div
      className={classes}
      aria-hidden="true"
      initial={animate ? { opacity: 0, scale: 0.94, y: 8 } : false}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
    >
      <svg viewBox="0 0 120 160" role="img">
        <defs>
          <radialGradient id={`${uid}-sky`} cx="50%" cy="30%" r="75%">
            <stop offset="0%" stopColor={p.sky} />
            <stop offset="100%" stopColor={p.deep} />
          </radialGradient>
          <radialGradient id={`${uid}-halo`} cx="50%" cy="45%" r="50%">
            <stop offset="0%" stopColor={p.glow} stopOpacity="0.55" />
            <stop offset="100%" stopColor={p.glow} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#141827" />
            <stop offset="100%" stopColor="#04050a" />
          </linearGradient>
          <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={p.rim} stopOpacity="0.1" />
            <stop offset="50%" stopColor={p.rim} stopOpacity="0.9" />
            <stop offset="100%" stopColor={p.rim} stopOpacity="0.1" />
          </linearGradient>
          <filter id={`${uid}-blur`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.4" />
          </filter>
        </defs>
        <rect width="120" height="160" fill={`url(#${uid}-sky)`} />
        {[14, 36, 92, 104, 22, 100].map((x, index) => (
          <circle key={x} cx={x} cy={[18, 128, 24, 140, 70, 96][index]} r="0.9" fill={p.rim} opacity="0.5" />
        ))}
        <circle cx="60" cy="62" r="52" fill={`url(#${uid}-halo)`} />
        <Insignia id={id} palette={p} />
        {/* shoulders */}
        <path
          d="M14 160 C 18 118, 40 104, 60 104 C 80 104, 102 118, 106 160 Z"
          fill={`url(#${uid}-body)`}
          stroke={`url(#${uid}-rim)`}
          strokeWidth="1"
        />
        {/* head */}
        {!hooded && (
          <ellipse cx="60" cy="64" rx="20" ry="26" fill={`url(#${uid}-body)`} stroke={`url(#${uid}-rim)`} strokeWidth="1" />
        )}
        {hooded && <ellipse cx="60" cy="70" rx="15" ry="19" fill="#04050a" />}
        {/* eyes */}
        {!faceless && (
          <g>
            <circle cx="52" cy="66" r="3.2" fill={p.eye} opacity="0.55" filter={`url(#${uid}-blur)`} />
            <circle cx="68" cy="66" r="3.2" fill={p.eye} opacity="0.55" filter={`url(#${uid}-blur)`} />
            <circle cx="52" cy="66" r="1.3" fill={p.eye} />
            <circle cx="68" cy="66" r="1.3" fill={p.eye} />
          </g>
        )}
        {/* collar line */}
        <path d="M30 150 H90" stroke={p.rim} strokeWidth="1.2" opacity="0.7" />
      </svg>
      {speaking && (
        <span className="speaking-bars">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
    </motion.div>
  );
}
