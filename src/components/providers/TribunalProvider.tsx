"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { chapterForPath } from "@/data/chapters";
import { getAudioEngine } from "@/engine/audio-engine";
import { bedForPath } from "@/lib/storage";
import {
  addTribunalChallenge,
  addTribunalChronosTurn,
  castTribunalVote,
  completeIntroRecord,
  getServerTribunalState,
  getTribunalState,
  patchTribunal,
  rememberArgument,
  rememberEvidence,
  rememberWitness,
  removeTribunalChallenge,
  resetTribunalTimeline,
  setTribunalCommitments,
  setTribunalName,
  setTribunalTimeline,
  subscribeTribunal,
  updateTribunalSettings,
  visitChapter,
} from "@/lib/tribunal-store";
import type { Challenge, ChronosTurn, SentenceId } from "@/types/jury";
import type { Settings, TimelineState, TribunalState } from "@/types/scenes";

type TribunalApi = {
  state: TribunalState;
  ready: boolean;
  immersive: boolean;
  settingsOpen: boolean;
  setSettingsOpen: (value: boolean) => void;
  setHoldIntro: (value: boolean) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  completeIntro: () => void;
  viewEvidence: (id: string) => void;
  hearWitness: (id: string) => void;
  reviewArgument: (id: string) => void;
  addChallenge: (challenge: Omit<Challenge, "id" | "at">) => void;
  removeChallenge: (id: string) => void;
  setVote: (sentence: SentenceId) => boolean;
  setName: (name: string) => void;
  setCommitments: (items: string[]) => void;
  addChronosTurn: (turn: ChronosTurn) => void;
  setTimeline: (patch: Partial<TimelineState>) => void;
  resetTimeline: () => void;
};

const TribunalContext = createContext<TribunalApi | null>(null);

function subscribeReady() {
  return () => {};
}

export function TribunalProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const state = useSyncExternalStore(subscribeTribunal, getTribunalState, getServerTribunalState);
  const ready = useSyncExternalStore(subscribeReady, () => true, () => false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [holdIntro, setHoldIntro] = useState(false);
  const immersive = holdIntro || !state.introCompleted;

  useEffect(() => {
    document.documentElement.dataset.contrast = state.settings.highContrast ? "high" : "normal";
    document.documentElement.dataset.motion = state.settings.reducedMotion ? "reduce" : "full";
  }, [state.settings.highContrast, state.settings.reducedMotion]);

  useEffect(() => {
    if (!ready) return;
    getAudioEngine().setMix(state.settings);
  }, [ready, state.settings]);

  useEffect(() => {
    if (!ready || immersive) return;
    getAudioEngine().playBed(bedForPath(pathname));
  }, [immersive, pathname, ready]);

  useEffect(() => {
    if (!ready || immersive) return;
    const chapter = chapterForPath(pathname);
    if (chapter) visitChapter(chapter.id);
  }, [immersive, pathname, ready]);

  useEffect(() => {
    const onHide = () => {
      if (document.hidden) getAudioEngine().suspend();
      else getAudioEngine().resumeIfAudible();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");
      if (event.key === "Escape") {
        setSettingsOpen(false);
        return;
      }
      if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() === "m") {
        event.preventDefault();
        getAudioEngine().unlock();
        patchTribunal((current) => ({ ...current, settings: { ...current.settings, muted: !current.settings.muted } }));
      } else if (event.key.toLowerCase() === "c") {
        event.preventDefault();
        patchTribunal((current) => ({
          ...current,
          settings: { ...current.settings, subtitles: !current.settings.subtitles },
        }));
      } else if (event.key.toLowerCase() === "k") {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent("tribunal:skip"));
      } else if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent("tribunal:replay"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const api: TribunalApi = {
    state,
    ready,
    immersive,
    settingsOpen,
    setSettingsOpen,
    setHoldIntro,
    updateSettings: updateTribunalSettings,
    completeIntro: completeIntroRecord,
    viewEvidence: rememberEvidence,
    hearWitness: rememberWitness,
    reviewArgument: rememberArgument,
    addChallenge: addTribunalChallenge,
    removeChallenge: removeTribunalChallenge,
    setVote: castTribunalVote,
    setName: setTribunalName,
    setCommitments: setTribunalCommitments,
    addChronosTurn: addTribunalChronosTurn,
    setTimeline: setTribunalTimeline,
    resetTimeline: resetTribunalTimeline,
  };

  return <TribunalContext.Provider value={api}>{children}</TribunalContext.Provider>;
}

export function useTribunal() {
  const value = useContext(TribunalContext);
  if (!value) throw new Error("The tribunal record is only available inside the application shell.");
  return value;
}
