"use client";

import { Captions, Settings, SkipForward, Volume2, VolumeX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { motion } from "framer-motion";
import { CharacterPortrait } from "@/components/characters/CharacterPortrait";
import { CourtroomStage } from "@/components/courtroom/CourtroomStage";
import { Starfield } from "@/components/cinematic/Starfield";
import { EarthStage } from "@/components/earth/EarthStage";
import { useTribunal } from "@/components/providers/TribunalProvider";
import { introCues } from "@/data/dialogue";
import { getAudioEngine } from "@/engine/audio-engine";
import { stopLines, speakLine } from "@/engine/dialogue-engine";
import { INTRO_ENTRY_AT, introCueAt, introSceneAt, sceneProgress } from "@/engine/scene-engine";

/**
 * The opening score: an original piece written against this prologue's scene clock and rendered by
 * `npm run score`. Its hits and silences sit on the scene changes, so while it plays it is the clock.
 */
const OPENING_SCORE = "/audio/score/opening-theme.mp3";
/** How far the score may fall behind the picture before it is moved forward instead of waited for, in seconds. */
const SCORE_SLACK = 0.35;

/** Starts the score from the top. Until it is decoded, or if it cannot be, the synthesized beds stand in. */
function startOpeningScore(clock: { current: number }) {
  const engine = getAudioEngine();
  engine.unlock();
  if (!engine.playScore(OPENING_SCORE, { position: () => clock.current, thenBed: "court" })) engine.playBed("void");
}

const SCENE_NAMES: Record<number, string> = {
  1: "Scene 01 · Absolute darkness",
  2: "Scene 02 · The blue planet",
  3: "Scene 03 · The interruption",
  4: "Scene 04 · The Galactic Supreme Court",
  5: "Scene 05 · Case No. 001",
  6: "Scene 06 · Your planet is waiting",
};

export function OpeningSequence() {
  const router = useRouter();
  const { state, updateSettings, setSettingsOpen, completeIntro, setHoldIntro } = useTribunal();
  const [manualPhase, setManualPhase] = useState<"playing" | "entry" | null>(null);
  const phase = manualPhase ?? (state.introCompleted ? "entry" : "gate");
  const [elapsed, setElapsed] = useState(0);
  const elapsedRef = useRef(0);
  const cueRef = useRef<string | null>(null);
  const impactRef = useRef(false);
  const sceneSfxRef = useRef<Set<number>>(new Set());
  const titleRef = useRef<HTMLDivElement>(null);
  const reduced = state.settings.reducedMotion;
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    // Fetch and decode the score while the gate is on screen, so it starts on the same frame as the picture.
    void getAudioEngine().preloadScore(OPENING_SCORE);
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;
    const engine = getAudioEngine();
    let frame = 0;
    let last = performance.now();
    let shown = elapsedRef.current;
    const loop = (now: number) => {
      // Track real time so slow frames do not stretch the prologue; cap large gaps after a hidden tab.
      const delta = Math.min(0.25, (now - last) / 1000);
      last = now;
      const current = elapsedRef.current;
      let next = current + delta;
      // While the score plays, the picture follows it: the music cannot wait for a slow frame, the cut can.
      const heard = engine.scoreTime();
      if (heard !== null) {
        if (heard >= current) next = heard;
        else if (current - heard > SCORE_SLACK) engine.seekScore(next);
        else next = current;
      }
      if (next >= INTRO_ENTRY_AT) {
        elapsedRef.current = INTRO_ENTRY_AT;
        setElapsed(INTRO_ENTRY_AT);
        setManualPhase("entry");
        return;
      }
      elapsedRef.current = next;
      // Scene changes and voice cues are shown on the frame they happen; everything else ten times a second.
      if (Math.abs(next - shown) > 0.1 || introSceneAt(next) !== introSceneAt(shown) || introCueAt(next)?.id !== introCueAt(shown)?.id) {
        shown = next;
        setElapsed(next);
      }
      frame = window.requestAnimationFrame(loop);
    };
    frame = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frame);
  }, [phase]);

  const scene = phase === "gate" ? 1 : introSceneAt(elapsed);
  const cue = phase === "playing" ? introCueAt(elapsed) : null;

  useEffect(() => {
    if (phase !== "playing" || !cue) return;
    if (cueRef.current === cue.id) return;
    cueRef.current = cue.id;
    speakLine(cue.speakerId, cue.text, undefined, `intro-${cue.id}`);
  }, [cue, phase]);

  useEffect(() => {
    if (phase !== "playing") return;
    const engine = getAudioEngine();
    // The score carries every scene itself. What follows is the stand-in for when it is not playing.
    if (engine.scoreActive) return;
    const fired = sceneSfxRef.current;
    // Scene 1 · absolute darkness — deep void drone.
    if (scene === 1) engine.playBed("void");
    // Scene 2 · the blue planet — warm living-world bed with a soft chime on arrival.
    if (scene === 2) {
      engine.playBed("earth");
      if (!fired.has(2)) {
        fired.add(2);
        if (!reduced) engine.chime();
      }
    }
    // Scene 3 · the interruption — music stops, hard impact, then urgent red-signal alerts.
    if (scene === 3 && !impactRef.current) {
      impactRef.current = true;
      engine.playBed("silence");
      engine.impact();
      if (!reduced) engine.alert();
    }
    // Scene 4 · the Galactic Supreme Court — courtroom bed rises in with an upward sweep.
    if (scene === 4) {
      engine.playBed("court");
      if (!reduced) engine.sweep("up");
    }
    // Scene 5 · Case No. 001 — title reveal swell over the courtroom bed.
    if (scene === 5) {
      engine.playBed("court");
      if (!fired.has(5)) {
        fired.add(5);
        if (!reduced) engine.reveal();
      }
    }
    // Scene 6 · your planet is waiting — courtroom bed with a resolving chime into the entry.
    if (scene === 6) {
      engine.playBed("court");
      if (!fired.has(6)) {
        fired.add(6);
        if (!reduced) engine.chime();
      }
    }
  }, [phase, reduced, scene]);

  useEffect(() => {
    if (scene !== 5 || reduced || !titleRef.current) return;
    const context = gsap.context(() => {
      gsap.from(".title-line", { y: 34, opacity: 0, stagger: 0.22, duration: 1.6, ease: "power3.out" });
      gsap.from(".title-rule", { scaleX: 0, duration: 1.4, delay: 0.5, ease: "power2.out", transformOrigin: "center" });
    }, titleRef);
    return () => context.revert();
  }, [reduced, scene]);

  useEffect(() => {
    const skip = () => {
      stopLines();
      impactRef.current = true;
      elapsedRef.current = INTRO_ENTRY_AT;
      setElapsed(INTRO_ENTRY_AT);
      setManualPhase("entry");
      const engine = getAudioEngine();
      engine.unlock();
      engine.stopScore(0.8);
      engine.playBed("court");
    };
    const replay = () => {
      stopLines();
      cueRef.current = null;
      impactRef.current = false;
      sceneSfxRef.current.clear();
      elapsedRef.current = 0;
      setElapsed(0);
      setManualPhase("playing");
      setHoldIntro(true);
      startOpeningScore(elapsedRef);
    };
    window.addEventListener("tribunal:skip", skip);
    window.addEventListener("tribunal:replay", replay);
    return () => {
      window.removeEventListener("tribunal:skip", skip);
      window.removeEventListener("tribunal:replay", replay);
    };
  }, [setHoldIntro]);

  useEffect(
    () => () => {
      stopLines();
      getAudioEngine().stopScore(0.6);
    },
    [],
  );

  function begin() {
    cueRef.current = null;
    impactRef.current = false;
    sceneSfxRef.current.clear();
    elapsedRef.current = 0;
    setElapsed(0);
    setManualPhase("playing");
    setHoldIntro(true);
    startOpeningScore(elapsedRef);
  }

  function enterCourt() {
    stopLines();
    const engine = getAudioEngine();
    engine.unlock();
    engine.stopScore(1);
    engine.releaseScore(OPENING_SCORE);
    engine.playBed("court");
    engine.sweep("up");
    setHoldIntro(false);
    completeIntro();
    router.push("/trial");
  }

  const playing = phase === "playing";
  const starMotion = scene === 1 ? "approach" : "drift";
  const gradeClass = scene === 2 ? "earth" : scene === 3 ? "summons" : scene >= 4 ? "court" : "";
  const gateTransform = reduced ? "none" : `perspective(1400px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`;

  return (
    <section className={playing ? "opening letterbox" : "opening"} aria-label="Opening hearing">
      <div className="opening-stage" aria-hidden="true">
        <motion.div
          style={{ position: "absolute", inset: 0 }}
          initial={false}
          animate={{ opacity: phase === "gate" ? 0.55 : scene === 1 ? Math.min(1, 0.15 + sceneProgress(elapsed, 1) * 0.85) : 1 }}
          transition={{ duration: reduced ? 0 : 1.2 }}
        >
          <Starfield paused={reduced || phase === "gate"} motion={starMotion} density={scene === 1 ? 14 : 8} speed={scene === 1 ? 1.4 : 0.6} />
        </motion.div>
        {(scene === 2 || scene === 3) && playing && (
          <EarthStage
            layout="fill"
            mode="realistic"
            quiet
            spinning={scene === 2 && !reduced}
            reducedMotion={reduced}
            approach={scene === 3 ? 1 : sceneProgress(elapsed, 2)}
          />
        )}
        {scene === 4 && playing && <CourtroomStage fill progress={sceneProgress(elapsed, 4)} reducedMotion={reduced} />}
        {scene === 3 && playing && <div className="red-signal" />}
        <div className={`scene-grade ${gradeClass}`} />
      </div>

      <div className="opening-ui">
        <div className="opening-controls">
          <div className="control-cluster">
            <button
              className="icon-button"
              type="button"
              aria-label={state.settings.muted ? "Unmute" : "Mute"}
              aria-pressed={state.settings.muted}
              onClick={() => {
                getAudioEngine().unlock();
                updateSettings({ muted: !state.settings.muted });
              }}
            >
              {state.settings.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <button
              className="icon-button"
              type="button"
              aria-label="Toggle subtitles"
              aria-pressed={state.settings.subtitles}
              onClick={() => updateSettings({ subtitles: !state.settings.subtitles })}
            >
              <Captions size={18} />
            </button>
            <button className="icon-button" type="button" aria-label="Open settings" onClick={() => setSettingsOpen(true)}>
              <Settings size={18} />
            </button>
          </div>
          {playing && <p className="scene-marker">{SCENE_NAMES[scene]}</p>}
          {phase !== "gate" && (
            <button className="ghost-button" type="button" onClick={() => window.dispatchEvent(new CustomEvent("tribunal:skip"))}>
              <SkipForward size={16} /> Skip prologue
            </button>
          )}
        </div>

        {phase === "gate" && (
          <motion.div
            className="gate"
            initial={reduced ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
            style={{ transform: gateTransform }}
            onMouseMove={(event) => {
              if (reduced) return;
              const target = event.currentTarget.getBoundingClientRect();
              const px = (event.clientX - target.left) / target.width - 0.5;
              const py = (event.clientY - target.top) / target.height - 0.5;
              setTilt({ x: Math.max(-4, Math.min(4, -py * 6)), y: Math.max(-6, Math.min(6, px * 9)) });
            }}
            onMouseLeave={() => setTilt({ x: 0, y: 0 })}
          >
            <motion.p className="kicker" initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2 }}>
              Nexora presents · Case No. 001
            </motion.p>
            <motion.h1 className="display" initial={reduced ? false : { opacity: 0, y: 24, letterSpacing: "0.2em" }} animate={{ opacity: 1, y: 0, letterSpacing: "0.01em" }} transition={{ duration: 1.2, delay: 0.26, ease: [0.2, 0.9, 0.2, 1] }}>
              The Cosmic Tribunal
            </motion.h1>
            <motion.p className="subtitle" style={{ margin: "0 auto 1rem" }} initial={reduced ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.42 }}>
              The Last Audit of Humanity
            </motion.p>
            <motion.p className="lede" style={{ margin: "0 auto" }} initial={reduced ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.56 }}>
              The Universe gave humanity a world. Now humanity must answer for what it did with it. Sound begins when you
              choose, because browsers will not start a hearing on their own. The prologue runs about two minutes and can be
              skipped at any moment.
            </motion.p>
            <div className="gate-actions">
              <motion.button className="gold-button cinematic-cta" type="button" onClick={begin} whileHover={reduced ? undefined : { y: -3, scale: 1.02 }} whileTap={reduced ? undefined : { y: 1, scale: 0.99 }}>
                Begin the hearing
              </motion.button>
              <motion.button className="ghost-button cinematic-ghost" type="button" onClick={() => window.dispatchEvent(new CustomEvent("tribunal:skip"))} whileHover={reduced ? undefined : { y: -2 }} whileTap={reduced ? undefined : { y: 1 }}>
                Skip to the courtroom door
              </motion.button>
              <motion.button className="ghost-button cinematic-ghost" type="button" onClick={enterCourt} whileHover={reduced ? undefined : { y: -2 }} whileTap={reduced ? undefined : { y: 1 }}>
                Enter without the prologue
              </motion.button>
            </div>
            <details className="meta" style={{ marginTop: "1.8rem" }}>
              <summary>Read the prologue as text</summary>
              {introCues.map((line) => (
                <p key={line.id}>
                  <strong>{line.speaker}:</strong> {line.text}
                </p>
              ))}
            </details>
          </motion.div>
        )}

        {scene === 5 && playing && (
          <div className="title-card" ref={titleRef}>
            <p className="title-line kicker">Galactic Supreme Court</p>
            <h1 className="title-line display">The Cosmic Tribunal</h1>
            <hr className="title-rule rule" style={{ width: "min(420px, 70%)", margin: "0.6rem auto" }} />
            <p className="title-line subtitle">The Last Audit of Humanity</p>
            <p className="title-line case-line">Case No. 001 · Created by Nexora</p>
          </div>
        )}

        {phase === "entry" && (
          <motion.div
            className="entry-card"
            initial={reduced ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <CharacterPortrait id="aurelion" size="large" />
            <p className="kicker">Case No. 001 · Galactic Supreme Court</p>
            <h1 className="display">Your planet is waiting.</h1>
            <p className="lede" style={{ margin: "0 auto" }}>
              Earth is not the defendant. Earth is the living witness. You will investigate the record, hear both sides,
              question the judicial intelligence, and cast the only ballot this court will count as yours.
            </p>
            <div className="entry-actions">
              <button className="gold-button" type="button" onClick={enterCourt}>
                Enter the courtroom
              </button>
              <button className="ghost-button" type="button" onClick={() => window.dispatchEvent(new CustomEvent("tribunal:replay"))}>
                Replay prologue
              </button>
            </div>
          </motion.div>
        )}

        <div className="subtitle-bar" aria-live="polite">
          {state.settings.subtitles && cue && playing && (
            <>
              <span>{cue.speaker}</span>
              <p>{cue.text}</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
