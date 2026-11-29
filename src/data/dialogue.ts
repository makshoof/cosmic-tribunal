import type { Cue } from "@/types/audio";

export const INTRO_ENTRY_AT = 104;

export const introCues: Cue[] = [
  {
    id: "n1",
    speaker: "Narrator",
    speakerId: "narrator",
    text: "Before time had a name...",
    start: 2,
    end: 5.4,
  },
  {
    id: "n2",
    speaker: "Narrator",
    speakerId: "narrator",
    text: "before worlds had a beginning...",
    start: 5.8,
    end: 9.2,
  },
  {
    id: "n3",
    speaker: "Narrator",
    speakerId: "narrator",
    text: "the universe was already watching.",
    start: 9.6,
    end: 13.4,
  },
  {
    id: "n4",
    speaker: "Narrator",
    speakerId: "narrator",
    text: "Among countless worlds, one planet became the home of life.",
    start: 16,
    end: 22,
  },
  {
    id: "n5",
    speaker: "Narrator",
    speakerId: "narrator",
    text: "A world of oceans, forests, breath and possibility.",
    start: 23,
    end: 29,
  },
  {
    id: "n6",
    speaker: "Narrator",
    speakerId: "narrator",
    text: "And upon it... arose humanity.",
    start: 30.2,
    end: 36.5,
  },
  {
    id: "a1",
    speaker: "Aurelion",
    speakerId: "aurelion",
    text: "The Galactic Supreme Court is now in session.",
    start: 44,
    end: 50,
  },
  {
    id: "a2",
    speaker: "Aurelion",
    speakerId: "aurelion",
    text: "Humanity is hereby summoned.",
    start: 53.5,
    end: 58.5,
  },
  {
    id: "a3",
    speaker: "Aurelion",
    speakerId: "aurelion",
    text: "Let the record show...",
    start: 68,
    end: 72.5,
  },
  {
    id: "a4",
    speaker: "Aurelion",
    speakerId: "aurelion",
    text: "that an entire civilization stands before this court.",
    start: 74,
    end: 81,
  },
];

/** Aurelion's address when the visitor first enters the court. */
export const trialAddress = {
  id: "trial-address",
  speakerId: "aurelion" as const,
  text: "Earth cannot leave the room. You can. Before you do, you will look at the record, hear the charge and the defence, and cast the only vote this court will count as yours.",
};

/** The two lines Aurelion speaks before any sentence is revealed. */
export const verdictLines = [
  {
    id: "verdict-1",
    speakerId: "aurelion" as const,
    text: "The evidence has been examined. The voices have been heard. The future has been placed before this court.",
  },
  {
    id: "verdict-2",
    speakerId: "aurelion" as const,
    text: "The court now delivers its judgment.",
  },
];

export function introSceneAt(time: number): 1 | 2 | 3 | 4 | 5 | 6 {
  if (time < 14) return 1;
  if (time < 40) return 2;
  if (time < 62) return 3;
  if (time < 88) return 4;
  if (time < INTRO_ENTRY_AT) return 5;
  return 6;
}

export function introCueAt(time: number) {
  return introCues.find((cue) => time >= cue.start && time < cue.end) ?? null;
}

export function sceneProgress(time: number, scene: 1 | 2 | 3 | 4 | 5 | 6) {
  const windows: Record<number, [number, number]> = {
    1: [0, 14],
    2: [14, 40],
    3: [40, 62],
    4: [62, 88],
    5: [88, INTRO_ENTRY_AT],
    6: [INTRO_ENTRY_AT, INTRO_ENTRY_AT + 1],
  };
  const [start, end] = windows[scene];
  if (end === start) return 1;
  return Math.min(1, Math.max(0, (time - start) / (end - start)));
}
