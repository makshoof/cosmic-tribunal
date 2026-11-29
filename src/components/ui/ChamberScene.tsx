"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { Starfield } from "@/components/cinematic/Starfield";
import { useTribunal } from "@/components/providers/TribunalProvider";

export type Environment = "court" | "memory" | "argument" | "time" | "chronos" | "jury" | "verdict" | "about";

const tints: Record<Environment, string> = {
  court: "232,214,170",
  memory: "170,214,255",
  argument: "240,200,200",
  time: "200,190,255",
  chronos: "170,240,255",
  jury: "232,214,170",
  verdict: "244,245,248",
  about: "244,245,248",
};

type ChamberSceneProps = {
  env: Environment;
  kicker: string;
  title: string;
  lede?: ReactNode;
  /** A full-bleed 3D or visual stage rendered behind the title. */
  stage?: ReactNode;
  stageNote?: string;
  actions?: ReactNode;
  children: ReactNode;
  dataAttributes?: Record<string, string | undefined>;
};

/**
 * Every chamber is a different room in the same building. The backdrop sets the
 * environment, the hero introduces the room, and the body holds the record.
 */
export function ChamberScene({ env, kicker, title, lede, stage, stageNote, actions, children, dataAttributes }: ChamberSceneProps) {
  const { state } = useTribunal();
  const reduced = state.settings.reducedMotion;
  const attributes = Object.fromEntries(Object.entries(dataAttributes ?? {}).map(([key, value]) => [`data-${key}`, value]));
  const motionProps = reduced
    ? {}
    : {
        initial: { opacity: 0, y: 26 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 1.1, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <article className={`scene env-${env}`} id="chamber" {...attributes}>
      <div className="scene-backdrop" aria-hidden="true">
        <Starfield paused={reduced} density={env === "verdict" ? 4 : 6} motion="drift" speed={0.5} tint={tints[env]} />
      </div>
      {stage ? (
        <header className="hero-stage">
          <div className="stage-fill">{stage}</div>
          <motion.div className="hero-copy" {...motionProps}>
            <p className="kicker">{kicker}</p>
            <h1 className="display">{title}</h1>
            {lede && <p className="lede">{lede}</p>}
            {actions && <div className="control-cluster" style={{ marginTop: "1.4rem" }}>{actions}</div>}
          </motion.div>
          {stageNote && <p className="stage-note">{stageNote}</p>}
        </header>
      ) : (
        <div className="chamber">
          <motion.header className="hero" {...motionProps}>
            <p className="kicker">{kicker}</p>
            <h1 className="display">{title}</h1>
            {lede && <p className="lede">{lede}</p>}
            {actions && <div className="control-cluster" style={{ marginTop: "1.4rem" }}>{actions}</div>}
          </motion.header>
        </div>
      )}
      <div className="chamber">{children}</div>
    </article>
  );
}
