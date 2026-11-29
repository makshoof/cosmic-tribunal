"use client";

import { ExternalLink, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSpeaker } from "@/components/audio/useSpeaker";
import { CharacterPortrait } from "@/components/characters/CharacterPortrait";
import { EarthStage } from "@/components/earth/EarthStage";
import { useTribunal } from "@/components/providers/TribunalProvider";
import { ChamberScene } from "@/components/ui/ChamberScene";
import { Reveal } from "@/components/ui/Reveal";
import { evidenceCategories, evidenceRecords } from "@/data/evidence";
import { planetMarkers } from "@/data/markers";
import { witnesses } from "@/data/witnesses";
import { getAudioEngine } from "@/engine/audio-engine";
import type { EvidenceSeverity } from "@/types/evidence";

const severityLabel: Record<EvidenceSeverity, string> = {
  critical: "Critical weight",
  high: "High weight",
  elevated: "Elevated weight",
  response: "Response record",
};

const RESPONSE = "Human response";

export function EvidenceChamber() {
  const { state, viewEvidence, hearWitness } = useTribunal();
  const speaker = useSpeaker();
  const [mode, setMode] = useState<"realistic" | "holographic">("realistic");
  const [witnessId, setWitnessId] = useState(witnesses[0].id);
  const [category, setCategory] = useState<string>("All");
  const [selectedId, setSelectedId] = useState(evidenceRecords[0].id);
  const [openInquiry, setOpenInquiry] = useState<number | null>(null);
  const transformed = useRef(false);
  const witness = witnesses.find((item) => item.id === witnessId) ?? witnesses[0];
  const selected = evidenceRecords.find((item) => item.id === selectedId) ?? evidenceRecords[0];

  const visible = useMemo(() => {
    if (category === "All") return evidenceRecords;
    if (category === RESPONSE) return evidenceRecords.filter((record) => record.severity === "response");
    return evidenceRecords.filter((record) => record.category === category);
  }, [category]);

  // The planet enters as itself and becomes an instrument once the visitor has seen it breathe.
  useEffect(() => {
    const delay = state.settings.reducedMotion ? 0 : 3200;
    const timer = window.setTimeout(() => {
      if (!transformed.current) {
        transformed.current = true;
        setMode("holographic");
        getAudioEngine().sweep("up");
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [state.settings.reducedMotion]);

  useEffect(() => {
    viewEvidence(selected.id);
  }, [selected.id, viewEvidence]);

  function switchMode(next: "realistic" | "holographic") {
    if (next === mode) return;
    transformed.current = true;
    setMode(next);
    getAudioEngine().sweep(next === "holographic" ? "up" : "down");
  }

  function chooseWitness(id: string) {
    setWitnessId(id);
    setOpenInquiry(null);
  }

  function hearTestimony() {
    hearWitness(witness.id);
    speaker.play(`testimony-${witness.id}`, witness.speakerId, witness.testimony, `witness-${witness.id}-testimony`);
  }

  function openExhibit(id: string) {
    setSelectedId(id);
    document.getElementById("archive")?.scrollIntoView({ behavior: state.settings.reducedMotion ? "auto" : "smooth", block: "start" });
  }

  return (
    <ChamberScene
      env="memory"
      kicker="Planetary Memory Chamber"
      title="The witness is the world."
      lede="The globe arrives as a planet and becomes an instrument. Testimony is story. Exhibits are published records. The difference is marked on every card."
      stage={
        <EarthStage
          layout="fill"
          mode={mode}
          interactive
          spinning={mode === "realistic"}
          reducedMotion={state.settings.reducedMotion}
          selectedId={selectedId}
          onSelect={(id) => {
            switchMode("holographic");
            openExhibit(id);
          }}
        />
      }
      stageNote="Drag to turn the planet · markers are regional focus points, not sampling stations"
      actions={
        <>
          <button className="ghost-button" type="button" aria-pressed={mode === "realistic"} onClick={() => switchMode("realistic")}>
            Realistic Earth
          </button>
          <button className="ghost-button" type="button" aria-pressed={mode === "holographic"} onClick={() => switchMode("holographic")}>
            Holographic record
          </button>
        </>
      }
    >
      <Reveal>
        <div className="control-cluster" aria-label="Regional markers">
          <span className="meta" style={{ marginRight: "0.4rem" }}>Regional focus:</span>
          {planetMarkers.map((marker) => (
            <button
              key={marker.id}
              className={marker.tone === "warning" ? "ghost-button danger-button" : "ghost-button"}
              type="button"
              aria-pressed={selectedId === marker.evidenceId}
              title={marker.note}
              onClick={() => {
                switchMode("holographic");
                openExhibit(marker.evidenceId);
              }}
            >
              {marker.name}
            </button>
          ))}
        </div>
      </Reveal>

      <section className="section" id="witnesses">
        <Reveal className="section-head">
          <h2 className="display">Five witnesses</h2>
          <p className="meta">Each enters a different room. Their words are original testimony; the exhibits beside them are measured.</p>
        </Reveal>
        <Reveal>
          <div className="control-cluster" role="group" aria-label="Witnesses">
            {witnesses.map((item) => (
              <button
                key={item.id}
                className="ghost-button"
                type="button"
                aria-pressed={item.id === witness.id}
                onClick={() => chooseWitness(item.id)}
              >
                {state.witnessesHeard.includes(item.id) ? "✓ " : ""}
                {item.name}
              </button>
            ))}
          </div>
        </Reveal>
        <Reveal key={witness.id} y={14}>
          <section className={`witness-stage ${witness.id}`} aria-live="polite">
            <div className="speaker-row">
              <CharacterPortrait id={witness.speakerId} size="large" speaking={speaker.active === `testimony-${witness.id}`} />
              <div className="stack">
                <div>
                  <p className="badge soft">Narrative testimony · original fiction</p>
                  <h3 className="display" style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)", margin: "0.5rem 0 0.2rem" }}>
                    {witness.name}
                  </h3>
                  <p className="meta" style={{ fontStyle: "italic" }}>{witness.environment}</p>
                </div>
                <p>{witness.introduction}</p>
                <p className="quote">{witness.testimony}</p>
                <div className="control-cluster">
                  <button className="gold-button" type="button" onClick={hearTestimony}>
                    <Play size={14} /> {speaker.active === `testimony-${witness.id}` ? "Speaking" : "Hear the testimony"}
                  </button>
                  {witness.evidenceIds.map((id) => {
                    const record = evidenceRecords.find((item) => item.id === id);
                    return (
                      <button key={id} className="ghost-button" type="button" onClick={() => openExhibit(id)}>
                        Exhibit {record?.number ?? id}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div>
              <p className="kicker">Investigate the testimony</p>
              {witness.inquiries.map((inquiry, index) => (
                <div key={inquiry.prompt} className="inquiry">
                  <button type="button" aria-expanded={openInquiry === index} onClick={() => setOpenInquiry(openInquiry === index ? null : index)}>
                    <span>{inquiry.prompt}</span>
                    <span aria-hidden="true">{openInquiry === index ? "−" : "+"}</span>
                  </button>
                  {openInquiry === index && <p>{inquiry.finding}</p>}
                </div>
              ))}
            </div>
          </section>
        </Reveal>
      </section>

      <section className="section" id="archive">
        <Reveal className="section-head">
          <h2 className="display">The archive</h2>
          <p className="meta">
            {evidenceRecords.length} verified exhibits. Sources: IPCC, FAO, IPBES, IRENA, UNEP, WHO, CBD, UNDRR and a peer-reviewed estimate. Nothing
            here was invented for the hearing.
          </p>
        </Reveal>
        <Reveal>
          <div className="control-cluster" role="group" aria-label="Evidence categories">
            <button className="ghost-button" type="button" aria-pressed={category === "All"} onClick={() => setCategory("All")}>
              All
            </button>
            {evidenceCategories.map((item) => (
              <button key={item} className="ghost-button" type="button" aria-pressed={category === item} onClick={() => setCategory(item)}>
                {item}
              </button>
            ))}
            <button className="ghost-button" type="button" aria-pressed={category === RESPONSE} onClick={() => setCategory(RESPONSE)}>
              {RESPONSE}
            </button>
          </div>
        </Reveal>
        <div className="split" style={{ marginTop: "1.2rem" }}>
          <div className="evidence-grid">
            {visible.map((record, index) => (
              <Reveal key={record.id} delay={Math.min(index, 6) * 0.05}>
                <button className="choice" type="button" aria-pressed={record.id === selected.id} onClick={() => setSelectedId(record.id)} style={{ height: "100%" }}>
                  <div className={`visual ${record.visual}`} aria-hidden="true" />
                  <div className="control-cluster" style={{ gap: "0.4rem", marginBottom: "0.4rem" }}>
                    <span className="badge">{record.number}</span>
                    <span className={`badge ${record.severity}`}>{severityLabel[record.severity]}</span>
                    {state.evidenceViewed.includes(record.id) && <span className="badge ok">Opened</span>}
                  </div>
                  <h3 className="display">{record.title}</h3>
                  <p className="meta">{record.category}</p>
                </button>
              </Reveal>
            ))}
          </div>
          <article className="panel gold dossier" aria-live="polite">
            <div className="control-cluster" style={{ gap: "0.4rem" }}>
              <span className="badge ok">Verified record</span>
              <span className={`badge ${selected.severity}`}>{severityLabel[selected.severity]}</span>
            </div>
            <h3 className="display" style={{ fontSize: "clamp(1.5rem, 2.4vw, 2rem)", marginTop: "0.8rem" }}>
              {selected.title}
            </h3>
            <p>{selected.description}</p>
            <dl>
              <dt>Exhibit</dt>
              <dd>{selected.number}</dd>
              <dt>Category</dt>
              <dd>{selected.category}</dd>
              <dt>Source</dt>
              <dd>{selected.source}</dd>
              <dt>Published</dt>
              <dd>{selected.published}</dd>
              <dt>Geography</dt>
              <dd>{selected.geography}</dd>
              <dt>Severity</dt>
              <dd>
                {severityLabel[selected.severity]}. The court’s narrative weighting for this hearing, not a scientific scale.
              </dd>
              <dt>Status</dt>
              <dd>{selected.classification}</dd>
              <dt>Witness</dt>
              <dd>
                {selected.witnessId && witnesses.some((item) => item.id === selected.witnessId) ? (
                  <button className="text-button" type="button" style={{ minHeight: 0, padding: 0 }} onClick={() => {
                    chooseWitness(selected.witnessId!);
                    document.getElementById("witnesses")?.scrollIntoView({ behavior: state.settings.reducedMotion ? "auto" : "smooth" });
                  }}>
                    {witnesses.find((item) => item.id === selected.witnessId)?.name}
                  </button>
                ) : selected.witnessId === "terra" ? (
                  "Terra, the voice of Earth"
                ) : (
                  "None"
                )}
              </dd>
            </dl>
            <p className="kicker" style={{ marginTop: "1rem" }}>Scientific explanation</p>
            <p>{selected.explanation}</p>
            <div className="links">
              <a className="gold-button" href={selected.href} target="_blank" rel="noreferrer" style={{ width: "fit-content" }}>
                Open the source <ExternalLink size={14} />
              </a>
              {selected.related.map((link) => (
                <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
                  {link.label} ↗
                </a>
              ))}
            </div>
          </article>
        </div>
      </section>
    </ChamberScene>
  );
}
