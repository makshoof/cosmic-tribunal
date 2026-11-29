"use client";

import { Play, Square } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useSpeaker } from "@/components/audio/useSpeaker";
import { CharacterPortrait } from "@/components/characters/CharacterPortrait";
import { CourtroomStage } from "@/components/courtroom/CourtroomStage";
import { useTribunal } from "@/components/providers/TribunalProvider";
import { ChamberScene } from "@/components/ui/ChamberScene";
import { Reveal } from "@/components/ui/Reveal";
import { chapters } from "@/data/chapters";
import { characters } from "@/data/characters";
import { trialAddress } from "@/data/dialogue";
import type { CharacterId } from "@/types/characters";

const castOrder: CharacterId[] = ["aurelion", "vexar", "elian", "chronos", "terra", "future"];
const cast = castOrder.map((id) => characters.find((character) => character.id === id)!);

const docket = [
  { href: "/evidence", title: "Planetary Memory Chamber", text: "Earth becomes a hologram. Five witnesses testify. Thirteen verified exhibits wait to be opened." },
  { href: "/defence", title: "Prosecution and defence", text: "Vexar reads six accusations. Elian answers with seven achievements. You can challenge either side." },
  { href: "/time-chamber", title: "Time-Reversal Chamber", text: "Two illustrated futures, 1990 to 2050. Clearly labelled as illustration, never as forecast." },
  { href: "/ai-judge", title: "Chronos", text: "Ask the judicial intelligence. It reasons only from the case file and says when it is demonstrating." },
  { href: "/jury", title: "Jury chamber", text: "One ballot. Three protocols. Yours alone until a database is connected and verified." },
  { href: "/verdict", title: "Final judgment", text: "Aurelion delivers the sentence you chose, and the covenant you can keep." },
] as const;

export function TrialChamber() {
  const { state } = useTribunal();
  const speaker = useSpeaker();
  const autoplayed = useRef(false);
  const aurelion = cast[0];

  useEffect(() => {
    if (autoplayed.current) return;
    autoplayed.current = true;
    try {
      if (window.sessionStorage.getItem("tribunal.address") === "1") return;
      window.sessionStorage.setItem("tribunal.address", "1");
    } catch {
      /* storage can be unavailable in private modes */
    }
    const timer = window.setTimeout(() => speaker.play("address", "aurelion", trialAddress.text, trialAddress.id), 1400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- play once on arrival only
  }, []);

  function hearSummons() {
    speaker.playSequence(cast.map((character) => ({ key: `sig-${character.id}`, speakerId: character.id, text: character.signature, lineId: `sig-${character.id}` })));
  }

  return (
    <ChamberScene
      env="court"
      kicker="Galactic Supreme Court · Case No. 001"
      title="An entire civilization is in the room."
      lede="Earth is not the defendant. Earth is the living witness. You are here to examine what humanity did with a world, and then to answer for it."
      stage={<CourtroomStage fill progress={1} reducedMotion={state.settings.reducedMotion} />}
      stageNote="The courtroom is an original cosmic architecture rendered live"
      actions={
        <>
          {speaker.active?.startsWith("sig-") ? (
            <button className="ghost-button" type="button" onClick={speaker.stop}>
              <Square size={14} /> Stop the summons
            </button>
          ) : (
            <button className="gold-button" type="button" onClick={hearSummons}>
              <Play size={14} /> Hear the summons
            </button>
          )}
          <Link className="ghost-button" href="/evidence">
            Go to the witness
          </Link>
        </>
      }
    >
      <Reveal>
        <section className="panel gold speaker-row">
          <CharacterPortrait id="aurelion" size="large" speaking={speaker.active === "address"} />
          <div className="stack">
            <div>
              <p className="kicker">Supreme Judge</p>
              <h2 className="display">Aurelion</h2>
            </div>
            <p className="quote">{aurelion.signature}</p>
            <p>{trialAddress.text}</p>
            <div className="control-cluster">
              <button
                className="gold-button"
                type="button"
                onClick={() => speaker.play("address", "aurelion", trialAddress.text, trialAddress.id)}
              >
                <Play size={14} /> {speaker.active === "address" ? "Speaking" : "Hear the address"}
              </button>
              <button className="ghost-button" type="button" onClick={() => speaker.play("sig-aurelion", "aurelion", aurelion.signature, "sig-aurelion")}>
                Signature line
              </button>
            </div>
          </div>
        </section>
      </Reveal>

      <section className="section">
        <Reveal className="section-head">
          <h2 className="display">The court</h2>
          <p className="meta">Six voices. Each has a role, a temperament, and a line that tells you who they are. Select a portrait to hear it.</p>
        </Reveal>
        <div className="cast-grid">
          {cast.map((character, index) => (
            <Reveal key={character.id} delay={index * 0.08}>
              <button
                className={speaker.active === `sig-${character.id}` ? "cast-card speaking" : "cast-card"}
                type="button"
                onClick={() => speaker.play(`sig-${character.id}`, character.id, character.signature, `sig-${character.id}`)}
                aria-pressed={speaker.active === `sig-${character.id}`}
              >
                <CharacterPortrait id={character.id} speaking={speaker.active === `sig-${character.id}`} animate={false} />
                <div>
                  <p className="kicker plain" style={{ marginBottom: "0.3rem" }}>{character.role}</p>
                  <h3 className="display">{character.name}</h3>
                </div>
                <p className="meta">{character.voice}</p>
                <p style={{ margin: 0, fontSize: "0.95rem", color: "#e6e8ef" }}>“{character.signature}”</p>
              </button>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section">
        <Reveal className="section-head">
          <h2 className="display">The docket</h2>
          <p className="meta">Move through the chambers in any order. Your progress is kept in this browser.</p>
        </Reveal>
        <div className="card-grid">
          {docket.map((item, index) => {
            const chapter = chapters.find((entry) => entry.href === item.href);
            const visited = chapter ? state.visited[chapter.id] : false;
            return (
              <Reveal key={item.href} delay={index * 0.06}>
                <Link href={item.href} className={visited ? "choice selected" : "choice"} style={{ height: "100%" }}>
                  <p className="kicker plain">
                    <span className="numeral">{chapter?.short}</span> {visited ? "Opened" : "Not yet opened"}
                  </p>
                  <h3 className="display">{item.title}</h3>
                  <p className="meta">{item.text}</p>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </section>

      <Reveal>
        <section className="panel">
          <h2 className="display">Rules of this court</h2>
          <div className="split even">
            <div>
              <p>
                <strong>Verified exhibits are marked.</strong> Each cites a public assessment, with a link. Witness speeches are
                original fiction and are labelled as testimony, not measurement.
              </p>
              <p>
                <strong>Neither side is a cartoon.</strong> The prosecution reads the harm. The defence reads the capacity. Both
                carry evidence.
              </p>
            </div>
            <div>
              <p>
                <strong>Chronos is not a legal authority.</strong> It arranges the case file and says when it is only
                demonstrating.
              </p>
              <p>
                <strong>One ballot.</strong> Your vote is counted once per browser. It is never presented as the verdict of the
                world.
              </p>
            </div>
          </div>
        </section>
      </Reveal>
    </ChamberScene>
  );
}
