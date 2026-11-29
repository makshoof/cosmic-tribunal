"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";
import { EarthFallback } from "@/components/earth/EarthFallback";
import type { EarthProps } from "@/components/earth/EarthScene";
import { useWebGL } from "@/components/earth/useWebGL";

type StageProps = EarthProps & {
  /** "fill" stretches to the parent; "frame" draws a bordered panel. */
  layout?: "fill" | "frame";
  fill?: boolean;
};

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <EarthFallback reason="The three-dimensional witness stopped. Every record in the chamber is still available." />
    ) : (
      this.props.children
    );
  }
}

const Scene = dynamic(() => import("@/components/earth/EarthScene"), {
  ssr: false,
  loading: () => <EarthFallback reason="The planet is being brought into the chamber." />,
});

export function EarthStage({ layout, fill, ...props }: StageProps) {
  const webgl = useWebGL();
  const mode = layout ?? (fill ? "fill" : "frame");
  return (
    <div className={mode === "fill" ? "stage-fill" : "stage-frame"}>
      {!webgl && (
        <EarthFallback reason="This browser could not start WebGL, or the view is still preparing. Earth remains as a still image, and the hearing continues." />
      )}
      {webgl && (
        <Boundary>
          <Scene {...props} />
        </Boundary>
      )}
    </div>
  );
}
