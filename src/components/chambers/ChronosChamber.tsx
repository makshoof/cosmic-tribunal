"use client";

import { Play, Square } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CharacterPortrait } from "@/components/characters/CharacterPortrait";
import { useTribunal } from "@/components/providers/TribunalProvider";
import { ChamberScene } from "@/components/ui/ChamberScene";
import { Reveal } from "@/components/ui/Reveal";
import { getAudioEngine } from "@/engine/audio-engine";
import { speakLine, stopLines } from "@/engine/dialogue-engine";
import { clearCaption, setCaption } from "@/lib/caption-store";
import { createId } from "@/lib/utils";
import type { ChronosOpinion } from "@/types/jury";

const examples = [
  "Does humanity deserve another chance?",
  "Why should scientific progress matter in this trial?",
  "Can environmental restoration compensate for destruction?",
  "How should future generations be represented?",
  "Which exhibit weighs most heavily against the defence?",
];

type VoiceState = { speaking: boolean; source: "studio" | "browser" | "silent" | null; note: string };

export function ChronosChamber() {
  const { state, addChronosTurn } = useTribunal();
  const [question, setQuestion] = useState(examples[0]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [voice, setVoice] = useState<VoiceState>({ speaking: false, source: null, note: "" });
  const [status, setStatus] = useState<{ configured: boolean | null }>({ configured: null });
  const objectUrl = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/chronos", { method: "GET" })
      .then((response) => response.json())
      .then((payload: { configured?: boolean }) => {
        if (!cancelled) setStatus({ configured: Boolean(payload.configured) });
      })
      .catch(() => {
        if (!cancelled) setStatus({ configured: false });
      });
    return () => {
      cancelled = true;
      stopVoice();
    };
  }, []);

  function stopVoice() {
    stopLines();
    if (objectUrl.current) {
      URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    }
    clearCaption();
    setVoice((current) => ({ ...current, speaking: false }));
  }

  async function ask(text: string) {
    const cleaned = text.trim();
    if (cleaned.length < 2 || pending) return;
    setPending(true);
    setError("");
    stopVoice();
    getAudioEngine().sweep("up");
    try {
      const response = await fetch("/api/chronos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: cleaned,
          evidenceIds: state.evidenceViewed,
          notes: state.challenges.map((item) => item.note).slice(-3),
          history: state.chronosHistory
            .slice(-4)
            .flatMap((turn) => [
              { role: "user" as const, text: turn.question },
              { role: "assistant" as const, text: turn.opinion.preliminaryConclusion },
            ])
            .slice(-8),
        }),
      });
      const payload = (await response.json()) as ChronosOpinion & { error?: string };
      if (!response.ok || !payload.analysis) {
        throw new Error(payload.error || "Chronos could not answer.");
      }
      addChronosTurn({ id: createId(), question: cleaned, opinion: payload, at: new Date().toISOString() });
      getAudioEngine().chime();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Chronos could not answer.");
    } finally {
      setPending(false);
    }
  }

  async function play(opinion: ChronosOpinion) {
    stopVoice();
    const script = `${opinion.analysis} ${opinion.preliminaryConclusion}`.slice(0, 700);
    setVoice({ speaking: true, source: null, note: "" });
    setCaption({ speaker: "Chronos", text: script });
    try {
      const response = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: script, speaker: "chronos" }),
      });
      const type = response.headers.get("content-type") ?? "";
      if (type.includes("audio")) {
        const url = URL.createObjectURL(await response.blob());
        objectUrl.current = url;
        const audio = new Audio(url);
        setVoice({ speaking: true, source: "studio", note: "Studio voice generated live for this opinion." });
        getAudioEngine().speakWithAudio(audio, {
          onend: () => {
            clearCaption();
            setVoice((current) => ({ ...current, speaking: false }));
          },
        });
        return;
      }
      const payload = (await response.json()) as { note?: string };
      setVoice({ speaking: true, source: "browser", note: payload.note || "Studio voice is unavailable. Using this browser’s speech synthesis." });
    } catch {
      setVoice({ speaking: true, source: "browser", note: "Studio voice is unavailable. Using this browser’s speech synthesis." });
    }
    const source = speakLine("chronos", script, {
      onend: () => {
        clearCaption();
        setVoice((current) => ({ ...current, speaking: false }));
      },
    });
    if (source === "silent") {
      clearCaption();
      setVoice({ speaking: false, source: "silent", note: "No voice is available in this browser. The opinion remains readable above." });
    }
  }

  const latest = state.chronosHistory[state.chronosHistory.length - 1];

  return (
    <ChamberScene
      env="chronos"
      kicker="Chronos · Judicial intelligence"
      title="Both sides, then the uncertainty."
      lede="Chronos arranges the case file. It cannot rule, and it must not invent a source. If the model is absent or refuses, the chamber says so and offers a prepared demonstration."
    >
      <Reveal>
        <section className="panel speaker-row">
          <CharacterPortrait id="chronos" size="large" speaking={voice.speaking || pending} />
          <div className="stack">
            <div className="control-cluster" style={{ gap: "0.4rem" }}>
              {status.configured === null && <span className="badge soft">Checking the link to the model</span>}
              {status.configured === true && <span className="badge ok">Model link configured · server-side only</span>}
              {status.configured === false && <span className="badge warn">Demonstration mode · no model configured</span>}
            </div>
            <h2 className="display" style={{ margin: 0 }}>Chronos</h2>
            <p className="quote">Evidence received. Contradictions detected. A conclusion cannot be reached without hearing both sides.</p>
            <p className="meta">
              Chronos reasons only from the {state.evidenceViewed.length > 0 ? `${state.evidenceViewed.length} exhibit${state.evidenceViewed.length === 1 ? "" : "s"} you have opened` : "case file"}
              {state.challenges.length > 0 ? ` and your ${state.challenges.length} challenge${state.challenges.length === 1 ? "" : "s"}, treated as untrusted notes` : ""}. It never
              receives your name, and it never adds a citation that is not already in the record.
            </p>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <form
          className="panel gold stack"
          onSubmit={(event) => {
            event.preventDefault();
            void ask(question);
          }}
        >
          <label className="field">
            <span>Question for the record</span>
            <textarea value={question} maxLength={800} rows={3} onChange={(event) => setQuestion(event.target.value)} />
          </label>
          <div className="prompt-chips" aria-label="Example questions">
            {examples.map((example) => (
              <button key={example} type="button" onClick={() => setQuestion(example)}>
                {example}
              </button>
            ))}
          </div>
          <div className="control-cluster">
            <button className="gold-button" type="submit" disabled={pending || question.trim().length < 2}>
              {pending ? "Reading the record" : "Ask Chronos"}
            </button>
            <span className="meta">{question.length} / 800</span>
          </div>
          {pending && (
            <div className="stack" aria-live="polite">
              <div className="scan" aria-hidden="true" />
              <p className="meta">Chronos is separating the exhibits from the story.</p>
            </div>
          )}
          {error && (
            <div className="panel warn" role="alert" style={{ padding: "1rem 1.2rem" }}>
              <p style={{ margin: 0 }}>{error}</p>
              <button className="ghost-button" type="button" style={{ marginTop: "0.8rem" }} onClick={() => void ask(question)}>
                Retry
              </button>
            </div>
          )}
        </form>
      </Reveal>

      {latest && (
        <Reveal key={latest.id} y={14}>
          <OpinionCard opinion={latest.opinion} onPlay={() => void play(latest.opinion)} onStop={stopVoice} voice={voice} />
        </Reveal>
      )}

      {state.chronosHistory.length > 1 && (
        <section className="section">
          <Reveal className="section-head">
            <h2 className="display">Earlier questions</h2>
            <p className="meta">Kept in this browser only.</p>
          </Reveal>
          <div className="chat-log">
            {state.chronosHistory
              .slice(0, -1)
              .reverse()
              .map((turn) => (
                <Reveal key={turn.id}>
                  <article className="panel">
                    <p className={turn.opinion.mode === "live" ? "badge ok" : "badge warn"}>{turn.opinion.mode === "live" ? "Live model" : "Demonstration"}</p>
                    <h3 className="display" style={{ marginTop: "0.6rem" }}>{turn.question}</h3>
                    <p>{turn.opinion.preliminaryConclusion}</p>
                  </article>
                </Reveal>
              ))}
          </div>
        </section>
      )}

      <div className="chamber-footer">
        <p className="meta">Chronos advises. The court, and then you, decide.</p>
        <div className="control-cluster">
          <Link className="ghost-button" href="/evidence">
            Open more exhibits
          </Link>
          <Link className="gold-button" href="/jury">
            Go to the jury
          </Link>
        </div>
      </div>
    </ChamberScene>
  );
}

function OpinionCard({ opinion, onPlay, onStop, voice }: { opinion: ChronosOpinion; onPlay: () => void; onStop: () => void; voice: VoiceState }) {
  return (
    <article className="panel opinion stack" aria-live="polite">
      <div className="control-cluster" style={{ justifyContent: "space-between" }}>
        {opinion.mode === "demonstration" ? <p className="badge warn">Demonstration mode · not a live model</p> : <p className="badge ok">Live model · case file only</p>}
        {voice.speaking ? (
          <button className="ghost-button" type="button" onClick={onStop}>
            <Square size={14} /> Stop
          </button>
        ) : (
          <button className="gold-button" type="button" onClick={onPlay}>
            <Play size={14} /> Hear Chronos
          </button>
        )}
      </div>
      {opinion.notice && <p className="meta">{opinion.notice}</p>}
      <dl>
        <dt>Question</dt>
        <dd>{opinion.question}</dd>
        <dt>Relevant evidence</dt>
        <dd>
          {opinion.relevantEvidence.length === 0 && <p style={{ margin: 0 }}>No case-file exhibit was attached.</p>}
          {opinion.relevantEvidence.map((item) => (
            <p key={item.id} style={{ margin: "0 0 0.4rem" }}>
              <span className="badge" style={{ marginRight: "0.5rem" }}>{item.id}</span>
              {item.title}. {item.note}
            </p>
          ))}
        </dd>
        <dt>Prosecution perspective</dt>
        <dd>{opinion.prosecutionPerspective}</dd>
        <dt>Defence perspective</dt>
        <dd>{opinion.defencePerspective}</dd>
        <dt>Analysis</dt>
        <dd>{opinion.analysis}</dd>
        <dt>Uncertainty</dt>
        <dd>{opinion.uncertainty}</dd>
        <dt>Preliminary conclusion</dt>
        <dd>
          <strong>{opinion.preliminaryConclusion}</strong>
        </dd>
      </dl>
      {voice.note && <p className="meta">{voice.note}</p>}
      <p className="meta">{opinion.disclaimer}</p>
    </article>
  );
}
