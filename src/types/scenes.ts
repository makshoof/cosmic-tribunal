import type { BedId } from "./audio";
import type { SentenceId } from "./jury";

export type IntroSceneId = 1 | 2 | 3 | 4 | 5 | 6;

export type ChapterId =
  | "opening"
  | "trial"
  | "evidence"
  | "defence"
  | "time"
  | "chronos"
  | "jury"
  | "verdict";

export type Settings = {
  master: number;
  music: number;
  dialogue: number;
  sfx: number;
  muted: boolean;
  subtitles: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  motionTouched: boolean;
};

export type TimelineState = {
  year: number;
  energy: number;
  forest: number;
  pollution: number;
  conservation: number;
};

export type TribunalState = {
  sessionId: string;
  visitorName: string;
  introCompleted: boolean;
  visited: Partial<Record<ChapterId, boolean>>;
  evidenceViewed: string[];
  witnessesHeard: string[];
  argumentsReviewed: string[];
  challenges: import("./jury").Challenge[];
  chronosHistory: import("./jury").ChronosTurn[];
  timeline: TimelineState;
  vote: SentenceId | null;
  votedAt: string | null;
  commitments: string[];
  settings: Settings;
};

export type SceneBed = {
  path: string;
  bed: BedId;
};
