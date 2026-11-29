import { characterById } from "@/data/characters";
import { getAudioEngine, type DialogueSource } from "@/engine/audio-engine";
import { studioFileFor } from "@/lib/audio/voice-manifest";
import type { Cue } from "@/types/audio";
import type { CharacterId } from "@/types/characters";

export type SpokenLine = {
  /** Stable id from the voice library. Lines without one always use the browser voice. */
  lineId?: string;
  speakerId: CharacterId;
  text: string;
};

export type LineHooks = {
  onstart?: () => void;
  onend?: () => void;
};

export type QueueHooks = {
  onLineStart?: (line: SpokenLine, index: number, source: DialogueSource) => void;
  onLineEnd?: (line: SpokenLine, index: number) => void;
  onComplete?: () => void;
};

export type QueueController = {
  stop: () => void;
  pause: () => void;
  resume: () => void;
};

const FALLBACK_PROFILE = { rate: 0.95, pitch: 1, gender: "neutral" as const };

export function cueSpeaker(cue: Cue | null) {
  if (!cue) return null;
  return { id: cue.speakerId, name: cue.speaker, text: cue.text };
}

/**
 * Speaks one line. Prefers the pre-generated studio recording, then the browser voice.
 * Returns which source was used; "silent" means the text alone carries the line.
 */
export function speakLine(speakerId: CharacterId, text: string, hooks?: LineHooks, lineId?: string): DialogueSource {
  const engine = getAudioEngine();
  const file = studioFileFor(lineId, text);
  if (file && engine.playFile(file, hooks)) return "studio";
  if (file) return "silent";
  const profile = characterById(speakerId)?.profile ?? FALLBACK_PROFILE;
  return engine.speak(text, profile, hooks) ? "browser" : "silent";
}

/** Plays lines in order. Silent lines still advance after a reading pause so captions stay in step. */
export function playQueue(lines: SpokenLine[], hooks?: QueueHooks): QueueController {
  const engine = getAudioEngine();
  let index = 0;
  let stopped = false;
  let timer = 0;

  const next = () => {
    if (stopped) return;
    if (index >= lines.length) {
      hooks?.onComplete?.();
      return;
    }
    const current = index;
    const line = lines[current];
    index += 1;
    let ended = false;
    const finish = () => {
      if (stopped || ended) return;
      ended = true;
      hooks?.onLineEnd?.(line, current);
      timer = window.setTimeout(next, 650);
    };
    const source = speakLine(line.speakerId, line.text, { onend: finish }, line.lineId);
    hooks?.onLineStart?.(line, current, source);
    if (source === "silent") {
      // Reading time at roughly 15 characters per second, bounded for very short lines.
      const ms = Math.min(9000, Math.max(1800, line.text.length * 65));
      timer = window.setTimeout(finish, ms);
    }
  };

  next();

  return {
    stop: () => {
      stopped = true;
      window.clearTimeout(timer);
      engine.stopSpeech();
    },
    pause: () => engine.pauseDialogue(),
    resume: () => engine.resumeDialogue(),
  };
}

export function stopLines() {
  getAudioEngine().stopSpeech();
}
