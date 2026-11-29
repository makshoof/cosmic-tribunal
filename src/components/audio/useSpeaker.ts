"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { characterById } from "@/data/characters";
import { getAudioEngine, type DialogueSource } from "@/engine/audio-engine";
import { playQueue, speakLine, stopLines, type QueueController, type SpokenLine } from "@/engine/dialogue-engine";
import { clearCaption, setCaption } from "@/lib/caption-store";
import type { CharacterId } from "@/types/characters";

export type KeyedLine = SpokenLine & { key: string };

function readingTime(text: string) {
  return Math.min(9000, Math.max(1800, text.length * 65));
}

/**
 * One speaking slot per chamber. Starting a new line stops the previous one, keeps the
 * caption bar in sync, and reports which key is currently being voiced.
 */
export function useSpeaker() {
  const [active, setActive] = useState<string | null>(null);
  const [source, setSource] = useState<DialogueSource | null>(null);
  const controller = useRef<QueueController | null>(null);
  const timer = useRef(0);

  const reset = useCallback(() => {
    window.clearTimeout(timer.current);
    controller.current?.stop();
    controller.current = null;
    stopLines();
    clearCaption();
    setActive(null);
    setSource(null);
  }, []);

  useEffect(() => reset, [reset]);

  const play = useCallback(
    (key: string, speakerId: CharacterId, text: string, lineId?: string) => {
      window.clearTimeout(timer.current);
      controller.current?.stop();
      controller.current = null;
      getAudioEngine().unlock();
      setActive(key);
      setCaption({ speaker: characterById(speakerId)?.name ?? "Voice", text });
      const finish = () => {
        setActive((current) => (current === key ? null : current));
        setSource(null);
        clearCaption();
      };
      const used = speakLine(speakerId, text, { onend: finish }, lineId);
      setSource(used);
      if (used === "silent") timer.current = window.setTimeout(finish, readingTime(text));
      return used;
    },
    [],
  );

  const playSequence = useCallback((lines: KeyedLine[], onComplete?: () => void) => {
    window.clearTimeout(timer.current);
    controller.current?.stop();
    getAudioEngine().unlock();
    controller.current = playQueue(lines, {
      onLineStart: (line, index, used) => {
        setActive(lines[index].key);
        setSource(used);
        setCaption({ speaker: characterById(line.speakerId)?.name ?? "Voice", text: line.text });
      },
      onLineEnd: () => clearCaption(),
      onComplete: () => {
        setActive(null);
        setSource(null);
        clearCaption();
        controller.current = null;
        onComplete?.();
      },
    });
  }, []);

  // A stable object, so effects that depend on the speaker do not re-run on every render.
  return useMemo(() => ({ active, source, play, playSequence, stop: reset }), [active, source, play, playSequence, reset]);
}
