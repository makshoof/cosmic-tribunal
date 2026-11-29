"use client";

import { Download, Play, Printer, SkipForward } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSpeaker } from "@/components/audio/useSpeaker";
import { CharacterPortrait } from "@/components/characters/CharacterPortrait";
import { Starfield } from "@/components/cinematic/Starfield";
import { EarthStage } from "@/components/earth/EarthStage";
import { useTribunal } from "@/components/providers/TribunalProvider";
import { Reveal } from "@/components/ui/Reveal";
import { sentences } from "@/data/covenant";
import { verdictLines } from "@/data/dialogue";
import { getAudioEngine } from "@/engine/audio-engine";
import { formatDate } from "@/lib/utils";

type Phase = "silence" | "address" | "reveal" | "sealed";

export function VerdictChamber() {
  const { state, setName, setCommitments } = useTribunal();
  const speaker = useSpeaker();
  const [phase, setPhase] = useState<Phase>("silence");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  const openingTimer = useRef(0);
  const beginRef = useRef<() => void>(() => {});
  const vote = state.vote;
  const reduced = state.settings.reducedMotion;
  const sentence = vote ? sentences[vote] : null;

  const reveal = useCallback(() => {
    if (!vote || !sentence) return;
    setPhase("reveal");
    getAudioEngine().playBed(vote);
    if (!reduced) getAudioEngine().impact();
    speaker.playSequence([{ key: "reading", speakerId: "aurelion", text: sentence.reading, lineId: `verdict-${vote}` }], () => setPhase("sealed"));
  }, [reduced, sentence, speaker, vote]);

  const begin = useCallback(() => {
    if (!vote) return;
    window.clearTimeout(openingTimer.current);
    setPhase("address");
    speaker.playSequence(
      verdictLines.map((line) => ({ key: line.id, speakerId: line.speakerId, text: line.text, lineId: line.id })),
      reveal,
    );
  }, [reveal, speaker, vote]);

  const restart = useCallback(() => {
    speaker.stop();
    window.clearTimeout(openingTimer.current);
    setPhase("silence");
    getAudioEngine().playBed("silence");
    openingTimer.current = window.setTimeout(begin, reduced ? 0 : 1800);
  }, [begin, reduced, speaker]);

  useEffect(() => {
    beginRef.current = begin;
  }, [begin]);

  // The chamber opens in silence, then Aurelion speaks without being asked.
  // The timer is only cleared on unmount, so re-renders cannot cancel the opening.
  useEffect(() => {
    if (!vote || started.current) return;
    started.current = true;
    getAudioEngine().playBed("silence");
    openingTimer.current = window.setTimeout(() => beginRef.current(), reduced ? 200 : 2200);
  }, [reduced, vote]);

  useEffect(() => () => window.clearTimeout(openingTimer.current), []);

  useEffect(() => {
    const skip = () => {
      window.clearTimeout(openingTimer.current);
      speaker.stop();
      if (vote) getAudioEngine().playBed(vote);
      setPhase("sealed");
    };
    window.addEventListener("tribunal:skip", skip);
    window.addEventListener("tribunal:replay", restart);
    return () => {
      window.removeEventListener("tribunal:skip", skip);
      window.removeEventListener("tribunal:replay", restart);
    };
  }, [restart, speaker, vote]);

  if (!vote || !sentence) {
    return (
      <article className="scene env-verdict" id="chamber">
        <div className="scene-backdrop" aria-hidden="true">
          <Starfield paused={reduced} density={4} motion="drift" speed={0.4} />
        </div>
        <div className="chamber">
          <header className="hero">
            <p className="kicker">Final judgment</p>
            <h1 className="display">The court will not invent your sentence.</h1>
            <p className="lede">Return to the jury when you are ready. The three protocols will still be there.</p>
            <div className="control-cluster" style={{ marginTop: "1.4rem" }}>
              <Link className="gold-button" href="/jury">
                Go to the jury
              </Link>
              <Link className="ghost-button" href="/trial">
                Back to the trial
              </Link>
            </div>
          </header>
        </div>
      </article>
    );
  }

  const revealed = phase === "reveal" || phase === "sealed";
  const currentLine =
    phase === "address"
      ? (verdictLines.find((line) => line.id === speaker.active)?.text ?? verdictLines[0].text)
      : revealed
        ? sentence.reading
        : "…";

  async function download() {
    setStatus("");
    setBusy(true);
    try {
      const response = await fetch("/api/covenant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: state.visitorName,
          sentence: vote,
          commitments: state.commitments,
          sessionId: state.sessionId,
          participatedAt: state.votedAt,
          evidenceOpened: state.evidenceViewed.length,
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setStatus(payload.error || "The covenant could not be prepared.");
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "cosmic-tribunal-case-001-covenant.pdf";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      setStatus("The covenant has been downloaded.");
      getAudioEngine().chime();
    } catch {
      setStatus("The covenant could not be prepared. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="scene env-verdict" id="chamber" data-sentence={revealed ? vote : undefined} data-phase={phase}>
      <div className="scene-backdrop" aria-hidden="true">
        <Starfield paused={reduced} density={revealed ? 5 : 3} motion="drift" speed={0.4} tint={revealed ? (vote === "warning" ? "255,170,176" : vote === "probation" ? "170,240,255" : "240,220,170") : "244,245,248"} />
      </div>

      <section className="verdict-stage" aria-live="polite">
        <div className="stage-fill">
          <EarthStage layout="fill" mode="realistic" quiet spinning={!reduced} reducedMotion={reduced} treatment={revealed ? sentence.treatment : "none"} />
        </div>
        <div className="stage-copy">
          <p className="kicker" style={{ justifyContent: "center" }}>Final judgment · Case 001 · a fictional sentence</p>
          <h1 className="display">{phase === "silence" ? "The court is silent." : phase === "address" ? "The court delivers its judgment." : sentence.name}</h1>
          {revealed && <p className="reading">{sentence.reading}</p>}
          <div className="control-cluster" style={{ justifyContent: "center", marginTop: "1.6rem" }}>
            {phase === "silence" && (
              <button className="gold-button" type="button" onClick={begin}>
                <Play size={14} /> Hear the judgment
              </button>
            )}
            {phase === "address" && (
              <button className="ghost-button" type="button" onClick={() => { speaker.stop(); reveal(); }}>
                <SkipForward size={14} /> Skip to the sentence
              </button>
            )}
            {revealed && (
              <button className="ghost-button" type="button" onClick={restart}>
                Replay the judgment
              </button>
            )}
            {phase === "sealed" && (
              <a className="gold-button" href="#covenant">
                Sign the covenant
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="chamber">
        <div className="judge-focus">
          <CharacterPortrait id="aurelion" size="large" speaking={Boolean(speaker.active)} />
          <p className="kicker" style={{ justifyContent: "center" }}>Aurelion · Supreme Judge</p>
          <p className="quote">{currentLine}</p>
          {speaker.source === "browser" && <p className="meta">Browser voice. The studio recording for this line is not in the manifest.</p>}
          {speaker.source === "silent" && speaker.active && <p className="meta">No voice is available; the text carries the line.</p>}
        </div>

        {revealed && (
          <>
            <Reveal>
              <section className="panel gold stack">
                <p className="badge">Fictional narrative outcome · Protocol {sentence.protocol}</p>
                <h2 className="display" style={{ margin: 0 }}>{sentence.name}</h2>
                <p style={{ margin: 0 }}>{sentence.summary}</p>
                <p style={{ margin: 0 }}>{sentence.ending}</p>
                <p className="meta" style={{ margin: 0 }}>{sentence.mood}</p>
              </section>
            </Reveal>

            <Reveal>
              <form className="covenant-sheet stack" id="covenant" onSubmit={(event) => event.preventDefault()}>
                <p className="kicker">Earth custodianship covenant</p>
                <h2 className="display">Case 001 · {sentence.name}</h2>
                <p>
                  A personal document, not a legal one. Edit the five commitments until they are yours, then download the PDF. Your name is optional and
                  stays in this browser.
                </p>
                <label className="field">
                  <span>Name on the covenant, optional</span>
                  <input value={state.visitorName} maxLength={40} autoComplete="off" onChange={(event) => setName(event.target.value)} />
                </label>
                <div className="split even">
                  <p style={{ margin: 0 }}>
                    <span className="kicker" style={{ display: "block", marginBottom: "0.2rem" }}>Date</span>
                    {state.votedAt ? formatDate(state.votedAt) : formatDate(new Date().toISOString())}
                  </p>
                  <p style={{ margin: 0, wordBreak: "break-all" }}>
                    <span className="kicker" style={{ display: "block", marginBottom: "0.2rem" }}>Session</span>
                    {state.sessionId}
                  </p>
                </div>
                <ol>
                  {state.commitments.map((item, index) => (
                    <li key={index}>
                      <label className="field">
                        <span>Commitment {index + 1}</span>
                        <input
                          value={item}
                          maxLength={180}
                          onChange={(event) => {
                            const next = [...state.commitments];
                            next[index] = event.target.value;
                            setCommitments(next);
                          }}
                        />
                      </label>
                    </li>
                  ))}
                </ol>
                <div className="control-cluster no-print">
                  <button className="gold-button" type="button" disabled={busy} onClick={() => void download()}>
                    <Download size={14} /> {busy ? "Preparing" : "Download covenant (PDF)"}
                  </button>
                  <button className="ghost-button" type="button" onClick={() => window.print()}>
                    <Printer size={14} /> Print
                  </button>
                  <Link className="ghost-button" href="/evidence">
                    Return to Earth
                  </Link>
                  <Link className="ghost-button" href="/about">
                    About this work
                  </Link>
                </div>
                {status && (
                  <p role="status" style={{ margin: 0 }}>
                    {status}
                  </p>
                )}
              </form>
            </Reveal>
          </>
        )}
      </div>
    </article>
  );
}
