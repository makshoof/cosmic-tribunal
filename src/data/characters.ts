import type { Character } from "@/types/characters";

export const characters: Character[] = [
  {
    id: "aurelion",
    name: "Aurelion",
    role: "Supreme Judge",
    voice: "Deep, slow, and authoritative. A mature voice that does not hurry a sentence.",
    signature:
      "I have witnessed the birth of stars. I have watched civilizations disappear. Now, I shall hear yours.",
    profile: { rate: 0.84, pitch: 0.62, gender: "male" },
  },
  {
    id: "vexar",
    name: "Vexar",
    role: "Prosecutor of the Universe",
    voice: "Cold, controlled, and precise. Intimidation comes from restraint.",
    signature: "You were given a world. You treated it as though it had no tomorrow.",
    profile: { rate: 0.9, pitch: 0.55, gender: "male" },
  },
  {
    id: "elian",
    name: "Elian",
    role: "Defence Counsel for Humanity",
    voice: "Warm, confident, and emotionally awake. Intelligence without contempt.",
    signature:
      "Humanity has made mistakes. But do not confuse an imperfect civilization with a civilization incapable of change.",
    profile: { rate: 0.96, pitch: 0.92, gender: "male" },
  },
  {
    id: "chronos",
    name: "Chronos",
    role: "AI Judicial Intelligence",
    voice: "Synthetic, neutral, and exact. No warmth is performed, and no cruelty either.",
    signature:
      "Evidence received. Contradictions detected. A conclusion cannot be reached without hearing both sides.",
    profile: { rate: 0.94, pitch: 0.72, gender: "neutral" },
  },
  {
    id: "terra",
    name: "Terra",
    role: "Voice of Earth",
    voice: "Gentle, mature, and compassionate. Emotion without spectacle.",
    signature:
      "I never asked humanity to be perfect. I only asked it to remember that it belongs to me.",
    profile: { rate: 0.88, pitch: 1.12, gender: "female" },
  },
  {
    id: "future",
    name: "Future Generation",
    role: "Witness of Tomorrow",
    voice: "Young, sincere, and unguarded. The feeling is earned, not performed.",
    signature: "You made decisions today. But we are the ones who will live with them tomorrow.",
    profile: { rate: 1.02, pitch: 1.22, gender: "female" },
  },
  {
    id: "narrator",
    name: "Narrator",
    role: "Voice of the record",
    voice: "Low, spacious, and unhurried.",
    signature: "Before time had a name, the universe was already watching.",
    profile: { rate: 0.86, pitch: 0.7, gender: "neutral" },
  },
  {
    id: "forest",
    name: "Forest",
    role: "Witness of the living land",
    voice: "Old, rooted, and quiet.",
    signature: "Piece by piece, I disappeared where forests became numbers on a ledger.",
    profile: { rate: 0.84, pitch: 0.78, gender: "male" },
  },
  {
    id: "ocean",
    name: "Ocean",
    role: "Witness of the waters",
    voice: "Broad, tidal, and restrained.",
    signature: "I have carried life for billions of years.",
    profile: { rate: 0.86, pitch: 0.84, gender: "female" },
  },
  {
    id: "atmosphere",
    name: "Atmosphere",
    role: "Witness of the air",
    voice: "Clear, close, and almost weightless.",
    signature: "The evidence is written in the air.",
    profile: { rate: 0.92, pitch: 1.05, gender: "female" },
  },
  {
    id: "extinct",
    name: "Extinct Species",
    role: "Witness of the absent",
    voice: "Soft, distant, and without haste.",
    signature: "Some of us will never return.",
    profile: { rate: 0.82, pitch: 0.8, gender: "neutral" },
  },
];

export function characterById(id: string) {
  return characters.find((character) => character.id === id) ?? null;
}
