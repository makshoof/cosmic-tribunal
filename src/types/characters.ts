export type CharacterId =
  | "narrator"
  | "aurelion"
  | "vexar"
  | "elian"
  | "chronos"
  | "terra"
  | "future"
  | "forest"
  | "ocean"
  | "atmosphere"
  | "extinct";

export type VoiceProfile = {
  rate: number;
  pitch: number;
  gender: "male" | "female" | "neutral";
};

export type Character = {
  id: CharacterId;
  name: string;
  role: string;
  voice: string;
  signature: string;
  profile: VoiceProfile;
};
