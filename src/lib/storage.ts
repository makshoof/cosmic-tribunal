import type { BedId } from "@/types/audio";
import { SCENARIO_B_START } from "@/engine/timeline-engine";
import { commitmentsFor } from "@/data/covenant";
import type { TribunalState } from "@/types/scenes";

export const STORAGE_KEY = "nexora.cosmic-tribunal.v1";

export const defaultSettings: TribunalState["settings"] = {
  master: 0.8,
  music: 0.62,
  dialogue: 0.9,
  sfx: 0.75,
  muted: false,
  subtitles: true,
  reducedMotion: false,
  highContrast: false,
  motionTouched: false,
};

export function defaultState(): TribunalState {
  return {
    sessionId: "",
    visitorName: "",
    introCompleted: false,
    visited: {},
    evidenceViewed: [],
    witnessesHeard: [],
    argumentsReviewed: [],
    challenges: [],
    chronosHistory: [],
    timeline: { year: 2020, ...SCENARIO_B_START },
    vote: null,
    votedAt: null,
    commitments: commitmentsFor("probation"),
    settings: { ...defaultSettings },
  };
}

export function loadState(): TribunalState {
  const base = defaultState();
  if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
  return base;
}

export function saveState(state: TribunalState) {
  // Intentionally not persisted: each refresh starts a fresh hearing from scene one.
  void state;
}

export function bedForPath(path: string): BedId {
  if (path.startsWith("/evidence")) return "witness";
  if (path.startsWith("/defence")) return "court";
  if (path.startsWith("/time-chamber")) return "time";
  if (path.startsWith("/ai-judge")) return "chronos";
  if (path.startsWith("/jury")) return "court";
  if (path.startsWith("/verdict")) return "verdict";
  if (path.startsWith("/about")) return "earth";
  return "court";
}
