"use client";

import { ArrowLeftRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { EarthStage } from "@/components/earth/EarthStage";
import { FutureEarthOrb, leversToOrb } from "@/components/earth/FutureEarthOrb";
import { useTribunal } from "@/components/providers/TribunalProvider";
import { ChamberScene } from "@/components/ui/ChamberScene";
import { Reveal } from "@/components/ui/Reveal";
import { scenarioCopy, yearMarks, years, type TimelineYear } from "@/data/scenarios";
import { getAudioEngine } from "@/engine/audio-engine";
import { SCENARIO_A, illustrativePressure, type Levers } from "@/engine/timeline-engine";
import type { EarthTreatment } from "@/components/earth/EarthScene";

type LeverKey = keyof Levers;

const leverCopy: Record<LeverKey, { label: string; low: string; high: string }> = {
  energy: { label: "Energy transition speed", low: "Fossil-heavy grid", high: "Rapid renewable build-out" },
  forest: { label: "Forest restoration effort", low: "Clearing continues", high: "Large-scale restoration" },
  pollution: { label: "Pollution reduction effort", low: "Waste flows unchecked", high: "Circular materials, clean rivers" },
  conservation: { label: "Conservation investment", low: "Protected areas on paper", high: "Funded, enforced, connected" },
};

/** Map the illustrative pressure index to a verdict-style Earth treatment — mood only. */
function treatmentForPressure(pressure: number): EarthTreatment {
  if (pressure >= 70) return "dark";
  if (pressure <= 35) return "sunrise";
  if (pressure <= 55) return "ring";
  return "none";
}

export function TimeChamber() {
  const { state, setTimeline, resetTimeline } = useTribunal();
  const [compare, setCompare] = useState(false);
  const lastYear = useRef<number>(state.timeline.year);
  const mark = yearMarks.find((item) => item.year === state.timeline.year) ?? yearMarks[0];
  const levers: Levers = {
    energy: state.timeline.energy,
    forest: state.timeline.forest,
    pollution: state.timeline.pollution,
    conservation: state.timeline.conservation,
  };
  const sceneA = illustrativePressure(SCENARIO_A);
  const sceneB = illustrativePressure(levers);
  const hypothetical = mark.kind === "hypothetical";
  const progress = Math.max(0, years.indexOf(state.timeline.year as TimelineYear)) / (years.length - 1);
  const earthTreatment = treatmentForPressure(sceneB.pressure);
  const earthMode = hypothetical ? "holographic" : "realistic";

  useEffect(() => {
    if (lastYear.current !== state.timeline.year) {
      lastYear.current = state.timeline.year;
      getAudioEngine().tick();
    }
  }, [state.timeline.year]);

  function setLever(key: LeverKey, value: number) {
    setTimeline({ [key]: value });
  }

  return (
    <ChamberScene
      env="time"
      kicker="Time-Reversal Chamber"
      title="Two futures. Neither is a forecast."
      lede="The years before 2030 point at real documents. The branch after them only restates four choices you make here. Nothing in this room calculates temperature, extinctions, or tonnes of carbon."
      stage={
        <EarthStage
          layout="fill"
          mode={earthMode}
          quiet
          spinning={!state.settings.reducedMotion}
          reducedMotion={state.settings.reducedMotion}
          treatment={earthTreatment}
          approach={hypothetical ? 0.35 + progress * 0.25 : progress * 0.15}
        />
      }
      stageNote="Illustrative Earth · changes with year and Scenario B sliders · not a forecast"
      actions={
        <>
          <button className="ghost-button" type="button" aria-pressed={compare} onClick={() => setCompare((value) => !value)}>
            <ArrowLeftRight size={14} /> {compare ? "Single view" : "Compare futures"}
          </button>
          <button
            className="ghost-button"
            type="button"
            onClick={() => {
              resetTimeline();
              setCompare(false);
              getAudioEngine().sweep("down");
            }}
          >
            <RotateCcw size={14} /> Reset timeline
          </button>
        </>
      }
    >
      <Reveal>
        <div className="panel warn" role="note">
          <p className="badge warn">Illustrative scenario · not a scientific prediction</p>
          <p style={{ margin: "0.6rem 0 0" }}>{sceneB.disclaimer}</p>
        </div>
      </Reveal>

      <Reveal>
        <section className="panel stack" aria-label="Timeline">
          <div className="timeline" role="group" aria-label="Timeline years" style={{ "--progress": `${progress * 100}%` } as CSSProperties}>
            {years.map((year) => {
              const yearMark = yearMarks.find((item) => item.year === year)!;
              return (
                <button
                  key={year}
                  className={yearMark.kind === "hypothetical" ? "hypothetical" : undefined}
                  type="button"
                  aria-pressed={state.timeline.year === year}
                  onClick={() => setTimeline({ year })}
                >
                  <span className="display" style={{ fontSize: "1.1rem" }}>{year}</span>
                  <small>{yearMark.kind === "hypothetical" ? "branch" : "record"}</small>
                </button>
              );
            })}
          </div>
          <div key={mark.year} className="stack" aria-live="polite">
            <p className={hypothetical ? "badge soft" : "badge ok"}>{hypothetical ? "Hypothetical branch" : "Documented waypoint"}</p>
            <h2 className="display" style={{ margin: 0 }}>{mark.title}</h2>
            <p style={{ margin: 0 }}>{mark.detail}</p>
          </div>
        </section>
      </Reveal>

      <section className="section">
        <Reveal className="section-head">
          <h2 className="display">{compare ? "Side by side" : "The branch you are shaping"}</h2>
          <p className="meta">
            Each Earth uses the same map as the chamber above. Forest, pollution, energy and conservation only retint that map — a mood, not a measurement.
          </p>
        </Reveal>
        <div className="split even">
          {(compare || hypothetical) && (
            <Reveal>
              <ScenarioCard name={scenarioCopy.a.name} title={scenarioCopy.a.title} summary={scenarioCopy.a.summary} scene={sceneA} />
            </Reveal>
          )}
          <Reveal delay={0.08}>
            <ScenarioCard name={scenarioCopy.b.name} title={scenarioCopy.b.title} summary={scenarioCopy.b.summary} scene={sceneB} highlight />
          </Reveal>
        </div>
      </section>

      <Reveal>
        <form className="panel gold stack" onSubmit={(event) => event.preventDefault()}>
          <div className="section-head" style={{ marginBottom: 0 }}>
            <h2 className="display">Scenario B controls</h2>
            <p className="meta">
              {hypothetical
                ? "Move a slider and watch both the stage Earth and Scenario B’s globe change. The index only restates these four settings."
                : "Historical years are not rewritten. The controls still change the illustrated Earth and comparison, labelled as hypothetical."}
            </p>
          </div>
          <div className="split even">
            {(Object.keys(leverCopy) as LeverKey[]).map((key) => (
              <Lever key={key} id={key} value={levers[key]} onChange={(value) => setLever(key, value)} />
            ))}
          </div>
          <p>
            Illustrated difference: Scenario B is <strong>{Math.abs(sceneB.pressure - sceneA.pressure)} points</strong>{" "}
            {sceneB.pressure <= sceneA.pressure ? "below" : "above"} Scenario A on this made-up index. A lower number means the sliders were set higher. It
            means nothing else.
          </p>
        </form>
      </Reveal>

      <div className="chamber-footer">
        <p className="meta">Real agreements use 2030 as a deadline (Sendai Framework, 30×30). This chamber does not predict whether they will be met.</p>
        <div className="control-cluster">
          <Link className="ghost-button" href="/trial">
            Return to trial
          </Link>
          <Link className="gold-button" href="/ai-judge">
            Ask Chronos
          </Link>
        </div>
      </div>
    </ChamberScene>
  );
}

function ScenarioCard({
  name,
  title,
  summary,
  scene,
  highlight,
}: {
  name: string;
  title: string;
  summary: string;
  scene: ReturnType<typeof illustrativePressure>;
  highlight?: boolean;
}) {
  return (
    <article className={highlight ? "panel gold stack" : "panel stack"} style={{ height: "100%" }}>
      <FutureEarthOrb {...leversToOrb(scene)} label={`${name}: illustrative Earth at pressure ${scene.pressure}`} />
      <p className="kicker" style={{ margin: 0 }}>{name}</p>
      <h3 className="display" style={{ margin: 0 }}>{title}</h3>
      <p className="meta">{summary}</p>
      <div className="bars" aria-hidden="true">
        <div className={scene.pressure > 55 ? "bar warn" : "bar calm"}>
          <i style={{ width: `${scene.pressure}%` }} />
        </div>
      </div>
      <p style={{ margin: 0 }}>
        {scene.label}: <strong>{scene.pressure} / 100</strong>
      </p>
      <p className="meta" style={{ margin: 0 }}>
        Energy {scene.energy} · Forest {scene.forest} · Pollution control {scene.pollution} · Conservation {scene.conservation}
      </p>
    </article>
  );
}

function Lever({ id, value, onChange }: { id: LeverKey; value: number; onChange: (value: number) => void }) {
  const copy = leverCopy[id];
  return (
    <label className="field">
      <span>
        {copy.label}: <strong>{Math.round(value)}</strong>
      </span>
      <input type="range" min={0} max={100} value={value} aria-label={copy.label} onChange={(event) => onChange(Number(event.target.value))} />
      <span className="meta" style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72rem" }}>
        <span>{copy.low}</span>
        <span>{copy.high}</span>
      </span>
    </label>
  );
}
