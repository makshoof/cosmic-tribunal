"use client";

import { Play, Square } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useSpeaker, type KeyedLine } from "@/components/audio/useSpeaker";
import { CharacterPortrait } from "@/components/characters/CharacterPortrait";
import { useTribunal } from "@/components/providers/TribunalProvider";
import { ChamberScene } from "@/components/ui/ChamberScene";
import { Reveal } from "@/components/ui/Reveal";
import { argumentById, argumentsFor } from "@/data/arguments";
import { characterById } from "@/data/characters";
import { evidenceById, evidenceRecords } from "@/data/evidence";
import { witnessById } from "@/data/witnesses";
import { getAudioEngine } from "@/engine/audio-engine";
import type { Side } from "@/types/evidence";

export function ArgumentChamber() {
  const { state, reviewArgument, addChallenge, removeChallenge } = useTribunal();
  const speaker = useSpeaker();
  const [side, setSide] = useState<Side>("prosecution");
  const [openId, setOpenId] = useState(argumentsFor("prosecution")[0].id);
  const [replyOpen, setReplyOpen] = useState(false);
  const [note, setNote] = useState("");
  const [citedId, setCitedId] = useState("");
  const [challengeSide, setChallengeSide] = useState<Side>("prosecution");
  const items = argumentsFor(side);
  const current = argumentById(openId) ?? items[0];
  const counsel = side === "prosecution" ? "vexar" : "elian";
  const witness = current.witnessId ? witnessById(current.witnessId) : null;
  const terra = characterById("terra");

  function chooseSide(next: Side) {
    if (next === side) return;
    speaker.stop();
    setSide(next);
    const first = argumentsFor(next)[0];
    setOpenId(first.id);
    setReplyOpen(false);
    setChallengeSide(next);
    getAudioEngine().playBed(next === "prosecution" ? "prosecution" : "defence");
    reviewArgument(first.id);
  }

  function chooseArgument(id: string) {
    speaker.stop();
    setOpenId(id);
    setReplyOpen(false);
    reviewArgument(id);
  }

  function witnessLine(): KeyedLine | null {
    if (witness) {
      return { key: `witness-${witness.id}`, speakerId: witness.speakerId, text: witness.testimony, lineId: `witness-${witness.id}-testimony` };
    }
    if (current.witnessId === "terra" && terra) {
      return { key: "witness-terra", speakerId: "terra", text: terra.signature, lineId: "sig-terra" };
    }
    return null;
  }

  function playExchange() {
    const lines: KeyedLine[] = [
      { key: `opening-${current.id}`, speakerId: counsel, text: current.opening, lineId: `arg-${current.id}-opening` },
    ];
    const testimony = witnessLine();
    if (testimony) lines.push(testimony);
    lines.push({ key: `cross-${current.id}`, speakerId: "vexar", text: current.crossExam, lineId: `arg-${current.id}-cross` });
    lines.push({ key: `reply-${current.id}`, speakerId: "elian", text: current.reply, lineId: `arg-${current.id}-reply` });
    setReplyOpen(true);
    reviewArgument(current.id);
    speaker.playSequence(lines);
  }

  const testimony = witnessLine();
  const witnessName = witness?.name ?? (current.witnessId === "terra" ? "Terra, the voice of Earth" : null);

  return (
    <ChamberScene
      env="argument"
      dataAttributes={{ side }}
      kicker="Prosecution and defence"
      title="Neither side is allowed a cartoon."
      lede="Vexar reads the harm. Elian reads the capacity. Every statement rests on an exhibit you can open, and you may enter a challenge against either side."
    >
      <Reveal>
        <div className="bench">
          <button className="bench-side prosecution" type="button" aria-pressed={side === "prosecution"} onClick={() => chooseSide("prosecution")}>
            <CharacterPortrait id="vexar" size="small" speaking={speaker.active?.startsWith("opening-px") || speaker.active?.startsWith("cross-")} animate={false} />
            <div>
              <p className="meta">Prosecutor of the Universe · six accusations</p>
              <h3 className="display">Vexar</h3>
            </div>
          </button>
          <span className="vs" aria-hidden="true">
            ⚖
          </span>
          <button className="bench-side defence right" type="button" aria-pressed={side === "defence"} onClick={() => chooseSide("defence")}>
            <CharacterPortrait id="elian" size="small" speaking={speaker.active?.startsWith("opening-df") || speaker.active?.startsWith("reply-")} animate={false} />
            <div>
              <p className="meta">Defence Counsel for Humanity · seven achievements</p>
              <h3 className="display">Elian</h3>
            </div>
          </button>
        </div>
      </Reveal>

      <div className="split" style={{ marginTop: "1.4rem" }}>
        <Reveal>
          <div className="argument-list" role="group" aria-label={`${side} arguments`}>
            {items.map((item, index) => (
              <button
                key={item.id}
                className="choice"
                type="button"
                aria-pressed={item.id === current.id}
                onClick={() => chooseArgument(item.id)}
              >
                <span className="numeral">{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h3 className="display">{item.title}</h3>
                  <p className="meta">
                    {state.argumentsReviewed.includes(item.id) ? "Reviewed · " : ""}
                    {item.evidenceIds.map((id) => evidenceById(id)?.number ?? id).join(", ")}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </Reveal>

        <Reveal key={current.id} y={14}>
          <section className="panel gold stack" aria-live="polite">
            <div className="control-cluster" style={{ justifyContent: "space-between" }}>
              <span className={side === "prosecution" ? "badge warn" : "badge"}>{side === "prosecution" ? "Accusation" : "Defence argument"}</span>
              {speaker.active ? (
                <button className="ghost-button" type="button" onClick={speaker.stop}>
                  <Square size={14} /> Stop
                </button>
              ) : (
                <button className="gold-button" type="button" onClick={playExchange}>
                  <Play size={14} /> Play the full exchange
                </button>
              )}
            </div>
            <h2 className="display">{current.title}</h2>
            <div className="exchange">
              <div className={`turn ${side}`}>
                <CharacterPortrait id={counsel} size="small" speaking={speaker.active === `opening-${current.id}`} animate={false} />
                <div>
                  <p className="who">{side === "prosecution" ? "Vexar · opening statement" : "Elian · opening statement"}</p>
                  <p>{current.opening}</p>
                  <button
                    className="text-button"
                    type="button"
                    onClick={() => speaker.play(`opening-${current.id}`, counsel, current.opening, `arg-${current.id}-opening`)}
                  >
                    <Play size={12} /> Hear the statement
                  </button>
                </div>
              </div>

              <div className="turn">
                <div className="numeral" style={{ fontSize: "1.4rem" }}>§</div>
                <div>
                  <p className="who">Supporting evidence</p>
                  <ul style={{ margin: "0.3rem 0 0" }}>
                    {current.evidenceIds.map((id) => {
                      const record = evidenceById(id);
                      return (
                        <li key={id}>
                          <Link href="/evidence" className="meta" style={{ color: "var(--cyan)" }}>
                            {record ? `${record.number} · ${record.title}` : id}
                          </Link>
                          {record && <span className="meta"> — {record.source}</span>}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>

              {testimony && (
                <div className="turn witness">
                  <CharacterPortrait id={testimony.speakerId} size="small" speaking={speaker.active === testimony.key} animate={false} />
                  <div>
                    <p className="who">{witnessName} · narrative testimony</p>
                    <p>“{testimony.text}”</p>
                    <button className="text-button" type="button" onClick={() => speaker.play(testimony.key, testimony.speakerId, testimony.text, testimony.lineId)}>
                      <Play size={12} /> Hear the witness
                    </button>
                  </div>
                </div>
              )}

              <div className="turn prosecution">
                <CharacterPortrait id="vexar" size="small" speaking={speaker.active === `cross-${current.id}`} animate={false} />
                <div>
                  <p className="who">Vexar · cross-examination</p>
                  <p>{current.crossExam}</p>
                  <button className="text-button" type="button" onClick={() => speaker.play(`cross-${current.id}`, "vexar", current.crossExam, `arg-${current.id}-cross`)}>
                    <Play size={12} /> Hear the question
                  </button>
                </div>
              </div>

              {replyOpen ? (
                <div className="turn defence">
                  <CharacterPortrait id="elian" size="small" speaking={speaker.active === `reply-${current.id}`} animate={false} />
                  <div>
                    <p className="who">Elian · reply</p>
                    <p>{current.reply}</p>
                    <button className="text-button" type="button" onClick={() => speaker.play(`reply-${current.id}`, "elian", current.reply, `arg-${current.id}-reply`)}>
                      <Play size={12} /> Hear the reply
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  className="ghost-button"
                  type="button"
                  style={{ justifySelf: "start" }}
                  onClick={() => {
                    setReplyOpen(true);
                    reviewArgument(current.id);
                  }}
                >
                  Hear the other side
                </button>
              )}
            </div>
          </section>
        </Reveal>
      </div>

      <section className="section">
        <Reveal>
          <form
            className="panel stack"
            onSubmit={(event) => {
              event.preventDefault();
              if (note.trim().length < 2) return;
              addChallenge({ side: challengeSide, argumentId: current.id, evidenceId: citedId || undefined, note: note.trim().slice(0, 400) });
              setNote("");
              setCitedId("");
              reviewArgument(current.id);
              getAudioEngine().chime();
            }}
          >
            <div className="section-head" style={{ marginBottom: 0 }}>
              <h2 className="display">Enter a challenge</h2>
              <p className="meta">
                Cite an exhibit and say where a side went too far. Challenges stay in this browser, are handed to Chronos as untrusted notes, and are never
                treated as new scientific evidence.
              </p>
            </div>
            <div className="split even">
              <label className="field">
                <span>Challenge the</span>
                <select value={challengeSide} onChange={(event) => setChallengeSide(event.target.value as Side)}>
                  <option value="prosecution">Prosecution (Vexar)</option>
                  <option value="defence">Defence (Elian)</option>
                </select>
              </label>
              <label className="field">
                <span>Exhibit you rely on (optional)</span>
                <select value={citedId} onChange={(event) => setCitedId(event.target.value)}>
                  <option value="">No exhibit cited</option>
                  {evidenceRecords.map((record) => (
                    <option key={record.id} value={record.id}>
                      {record.number} · {record.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field">
              <span>Your challenge, regarding “{current.title}”</span>
              <textarea value={note} maxLength={400} onChange={(event) => setNote(event.target.value)} placeholder="Where does this argument overreach, and which exhibit shows it?" />
            </label>
            <div className="control-cluster">
              <button className="gold-button" type="submit" disabled={note.trim().length < 2}>
                Save to the session record
              </button>
              <span className="meta">{note.length} / 400</span>
            </div>
            {state.challenges.length > 0 && (
              <div className="stack" style={{ marginTop: "0.6rem" }}>
                <p className="kicker">Your challenges ({state.challenges.length})</p>
                {state.challenges
                  .slice()
                  .reverse()
                  .map((challenge) => {
                    const argument = argumentById(challenge.argumentId);
                    const cited = challenge.evidenceId ? evidenceById(challenge.evidenceId) : null;
                    return (
                      <div key={challenge.id} className="choice" style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "1rem", alignItems: "start" }}>
                        <div>
                          <p className="meta">
                            Against the {challenge.side} · {argument?.title ?? challenge.argumentId}
                            {cited ? ` · cites ${cited.number}` : ""}
                          </p>
                          <p style={{ margin: "0.3rem 0 0" }}>{challenge.note}</p>
                        </div>
                        <button className="ghost-button" type="button" onClick={() => removeChallenge(challenge.id)}>
                          Remove
                        </button>
                      </div>
                    );
                  })}
              </div>
            )}
          </form>
        </Reveal>
      </section>

      <div className="chamber-footer">
        <p className="meta">
          {argumentsFor("prosecution").length} accusations · {argumentsFor("defence").length} defence arguments · {state.argumentsReviewed.length} reviewed in this session
        </p>
        <div className="control-cluster">
          <Link className="ghost-button" href="/time-chamber">
            Time-Reversal Chamber
          </Link>
          <Link className="gold-button" href="/ai-judge">
            Ask Chronos
          </Link>
        </div>
      </div>
    </ChamberScene>
  );
}
