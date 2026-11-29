"use client";

import { Check, Shield, Sunrise, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTribunal } from "@/components/providers/TribunalProvider";
import { ChamberScene } from "@/components/ui/ChamberScene";
import { Reveal } from "@/components/ui/Reveal";
import { argumentsFor } from "@/data/arguments";
import { sentences } from "@/data/covenant";
import { evidenceRecords } from "@/data/evidence";
import { witnesses } from "@/data/witnesses";
import { getAudioEngine } from "@/engine/audio-engine";
import type { JuryTotals, SentenceId } from "@/types/jury";

const order: SentenceId[] = ["redemption", "probation", "warning"];
const emblems = { redemption: Sunrise, probation: Shield, warning: TriangleAlert } as const;

export function JuryChamber() {
  const { state, ready, setVote } = useTribunal();
  const [totals, setTotals] = useState<JuryTotals | null>(null);
  const [note, setNote] = useState("Checking whether a verified aggregate exists.");
  const [error, setError] = useState("");
  const [pendingChoice, setPendingChoice] = useState<SentenceId | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/jury")
      .then((response) => response.json())
      .then((payload: { available?: boolean; totals?: JuryTotals; note?: string }) => {
        if (cancelled) return;
        setNote(payload.note || "");
        setTotals(payload.available ? (payload.totals ?? null) : null);
      })
      .catch(() => {
        if (!cancelled) setNote("The aggregate could not be read. Your own ballot can still be kept on this device.");
      });
    return () => {
      cancelled = true;
    };
  }, [state.vote]);

  async function confirm() {
    if (!ready || state.vote || !pendingChoice || submitting) return;
    const sentence = pendingChoice;
    setSubmitting(true);
    const accepted = setVote(sentence);
    if (!accepted) {
      setSubmitting(false);
      return;
    }
    setError("");
    getAudioEngine().chime();
    getAudioEngine().playBed(sentence);
    try {
      const response = await fetch("/api/jury", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: state.sessionId, sentence }),
      });
      const payload = (await response.json()) as { note?: string; error?: string };
      if (!response.ok) setError(payload.error || "The ballot was kept on this device only.");
      else setNote(payload.note || "Your ballot is recorded for this session.");
    } catch {
      setError("The server could not be reached. The ballot was kept on this device only.");
    } finally {
      setSubmitting(false);
      setPendingChoice(null);
    }
  }

  const readiness = [
    { href: "/evidence", label: "Exhibits opened", value: state.evidenceViewed.length, total: evidenceRecords.length },
    { href: "/evidence#witnesses", label: "Witnesses heard", value: state.witnessesHeard.length, total: witnesses.length },
    { href: "/defence", label: "Arguments reviewed", value: state.argumentsReviewed.length, total: argumentsFor("prosecution").length + argumentsFor("defence").length },
    { href: "/ai-judge", label: "Chronos opinions", value: state.chronosHistory.length, total: null },
  ];
  const voted = state.vote ? sentences[state.vote] : null;

  return (
    <ChamberScene
      env="jury"
      kicker="Jury chamber"
      title="One vote. It is yours."
      lede="Inspect the record before you answer if you want to. The court will not invent a crowd and call it the world."
      dataAttributes={state.vote ? { sentence: state.vote } : undefined}
    >
      <Reveal>
        <section className="panel stack">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <h2 className="display">Before you decide</h2>
            <p className="meta">Nothing here is required. It is only what you have, and have not yet, examined in this session.</p>
          </div>
          <div className="readiness">
            {readiness.map((item) => (
              <Link key={item.label} href={item.href} className={item.value > 0 ? "done" : undefined}>
                <strong>
                  {item.value}
                  {item.total !== null && <span style={{ fontSize: "0.9rem", letterSpacing: 0, textTransform: "none", color: "var(--muted)" }}> / {item.total}</span>}
                </strong>
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        </section>
      </Reveal>

      <section className="section" aria-live="polite">
        <Reveal className="section-head">
          <h2 className="display">{voted ? "Your sentence is sealed" : "Three protocols"}</h2>
          <p className="meta">
            {voted
              ? `You chose ${voted.name}. One ballot per browser; it cannot be recast in this session.`
              : "Choose one, then confirm. The ballot is counted once per browser and kept on this device."}
          </p>
        </Reveal>
        <div className="split-3">
          {order.map((id, index) => {
            const sentence = sentences[id];
            const Emblem = emblems[id];
            const selected = state.vote === id || pendingChoice === id;
            const disabled = !ready || Boolean(state.vote) || submitting;
            return (
              <Reveal key={id} delay={index * 0.08}>
                <article className={`seal ${id}`} data-selected={selected} aria-current={state.vote === id ? "true" : undefined}>
                  <div className="emblem" aria-hidden="true">
                    <Emblem size={30} />
                  </div>
                  <p className="kicker plain">Protocol {sentence.protocol}</p>
                  <h3 className="display">{sentence.name}</h3>
                  <p>{sentence.summary}</p>
                  <p className="meta">{sentence.mood}</p>
                  <div className="seal-actions">
                    {state.vote === id ? (
                      <span className="badge ok">
                        <Check size={12} /> Your sentence
                      </span>
                    ) : (
                      <button
                        className={pendingChoice === id ? "gold-button" : "ghost-button"}
                        type="button"
                        disabled={disabled}
                        aria-pressed={pendingChoice === id}
                        onClick={() => {
                          setPendingChoice(id);
                          getAudioEngine().tick();
                        }}
                      >
                        {pendingChoice === id ? "Selected" : state.vote ? "Not chosen" : "Select this sentence"}
                      </button>
                    )}
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
        {pendingChoice && !state.vote && (
          <Reveal>
            <div className="panel gold" role="group" aria-label="Confirm your sentence" style={{ marginTop: "1.2rem" }}>
              <div className="control-cluster" style={{ justifyContent: "space-between" }}>
                <div>
                  <p className="kicker plain" style={{ marginBottom: "0.3rem" }}>Confirm</p>
                  <p style={{ margin: 0 }}>
                    Enter <strong>{sentences[pendingChoice].name}</strong> as your ballot? This cannot be changed in this browser session.
                  </p>
                </div>
                <div className="control-cluster">
                  <button className="ghost-button" type="button" onClick={() => setPendingChoice(null)} disabled={submitting}>
                    Reconsider
                  </button>
                  <button className="gold-button" type="button" onClick={() => void confirm()} disabled={submitting || !ready}>
                    {submitting ? "Sealing" : "Seal the ballot"}
                  </button>
                </div>
              </div>
            </div>
          </Reveal>
        )}
      </section>

      <Reveal>
        <section className="panel stack">
          <h2 className="display">Results that are actually known</h2>
          <p style={{ margin: 0 }}>
            This visitor’s choice: <strong>{voted ? voted.name : "Not yet cast."}</strong>
          </p>
          <p className="meta">{note}</p>
          {error && (
            <p className="badge warn" role="alert">
              {error}
            </p>
          )}
          {totals ? (
            <ul style={{ margin: 0 }}>
              <li>Redemption, verified ballots: {totals.redemption}</li>
              <li>Probation, verified ballots: {totals.probation}</li>
              <li>Final warning, verified ballots: {totals.warning}</li>
            </ul>
          ) : (
            <p style={{ margin: 0 }}>No verified aggregate is available. Nothing on this page is a worldwide live result.</p>
          )}
          {state.vote && (
            <Link className="gold-button" href="/verdict" style={{ width: "fit-content" }}>
              Hear the judgment
            </Link>
          )}
        </section>
      </Reveal>
    </ChamberScene>
  );
}
