export type BedId =
  | "void"
  | "earth"
  | "silence"
  | "court"
  | "witness"
  | "prosecution"
  | "defence"
  | "time"
  | "chronos"
  | "verdict"
  | "redemption"
  | "probation"
  | "warning";

export type Mix = {
  master: number;
  music: number;
  dialogue: number;
  sfx: number;
  muted: boolean;
};

export type Cue = {
  id: string;
  speaker: string;
  speakerId: import("./characters").CharacterId;
  text: string;
  start: number;
  end: number;
};
