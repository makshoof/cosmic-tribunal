import manifest from "@/data/voice-manifest.json";
import { textHash, voiceLines } from "@/data/voice-lines";

export type VoiceManifestEntry = {
  file: string;
  hash: string;
  speakerId: string;
  voiceId: string;
  characters: number;
  bytes: number;
  priority: number;
};

export type VoiceManifest = {
  version: number;
  model: string;
  updatedAt: string | null;
  lines: Record<string, VoiceManifestEntry>;
};

const data = manifest as VoiceManifest;

/**
 * Returns the URL of a pre-generated recording for a fixed line, or null.
 * A recording is only offered when its script hash still matches the text on screen,
 * so an edited line never plays a stale recording.
 */
export function studioFileFor(lineId: string | undefined, text: string) {
  if (!lineId) return null;
  const entry = data.lines[lineId];
  if (!entry) return null;
  return entry.hash === textHash(text) ? entry.file : null;
}

export function studioCoverage() {
  const recorded = voiceLines.filter((line) => studioFileFor(line.id, line.text)).length;
  return { recorded, total: voiceLines.length, model: data.model, updatedAt: data.updatedAt };
}
