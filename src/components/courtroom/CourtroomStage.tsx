"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";
import { useWebGL } from "@/components/earth/useWebGL";

function CourtFallback({ reason }: { reason: string }) {
  return (
    <div className="earth-fallback" style={{ background: "radial-gradient(ellipse at 50% 20%, rgba(217,180,106,0.25), #050509 70%)" }}>
      <div
        aria-hidden="true"
        style={{
          width: "min(60%, 420px)",
          aspectRatio: "1",
          borderRadius: "50%",
          border: "1px solid rgba(217,180,106,0.6)",
          boxShadow: "0 0 80px rgba(217,180,106,0.2), inset 0 0 60px rgba(217,180,106,0.08)",
        }}
      />
      <p className="fallback-note">{reason}</p>
    </div>
  );
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <CourtFallback reason="The courtroom view stopped. The hearing text remains." /> : this.props.children;
  }
}

const Scene = dynamic(() => import("@/components/courtroom/CourtroomScene"), {
  ssr: false,
  loading: () => <CourtFallback reason="The court is opening." />,
});

export function CourtroomStage({
  progress = 1,
  reducedMotion = false,
  fill = false,
}: {
  progress?: number;
  reducedMotion?: boolean;
  fill?: boolean;
}) {
  const webgl = useWebGL();
  return (
    <div className={fill ? "stage-fill" : "stage-frame"}>
      {!webgl && <CourtFallback reason="WebGL is unavailable or still preparing. The court is shown as architecture of light instead." />}
      {webgl && (
        <Boundary>
          <Scene progress={progress} reducedMotion={reducedMotion} />
        </Boundary>
      )}
    </div>
  );
}
