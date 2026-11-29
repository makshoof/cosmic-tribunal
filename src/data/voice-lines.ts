// Relative imports on purpose: scripts/generate-voices.mjs loads this file in Node
// through scripts/ts-loader-hooks.mjs, which does not know the "@/" alias.
import { argumentsList } from "./arguments";
import { characters } from "./characters";
import { sentences } from "./covenant";
import { introCues, trialAddress, verdictLines } from "./dialogue";
import { witnesses } from "./witnesses";
import type { CharacterId } from "../types/characters";

/**
 * Every fixed line of dialogue in the hearing, with a stable id.
 *
 * The id is the file name under public/audio/dialogue/<folder>/<id>.mp3.
 * Priority decides generation order when the studio character budget is limited:
 * 1 = the cinematic spine, 2 = courtroom arguments, 3 = everything else.
 */
export type VoiceLine = {
  id: string;
  speakerId: CharacterId;
  text: string;
  priority: 1 | 2 | 3;
  group: string;
};

const mainCast = new Set<CharacterId>(["aurelion", "vexar", "elian", "chronos", "terra", "future"]);

function build(): VoiceLine[] {
  const lines: VoiceLine[] = [];

  for (const cue of introCues) {
    lines.push({ id: `intro-${cue.id}`, speakerId: cue.speakerId, text: cue.text, priority: 1, group: "prologue" });
  }

  for (const character of characters) {
    if (mainCast.has(character.id)) {
      lines.push({ id: `sig-${character.id}`, speakerId: character.id, text: character.signature, priority: 1, group: "signature" });
    }
  }

  lines.push({ ...trialAddress, priority: 1, group: "court" });

  for (const witness of witnesses) {
    lines.push({
      id: `witness-${witness.id}-testimony`,
      speakerId: witness.speakerId,
      text: witness.testimony,
      priority: 1,
      group: "witness",
    });
  }

  for (const line of verdictLines) {
    lines.push({ ...line, priority: 1, group: "verdict" });
  }

  for (const [sentenceId, sentence] of Object.entries(sentences)) {
    lines.push({ id: `verdict-${sentenceId}`, speakerId: "aurelion", text: sentence.reading, priority: 1, group: "verdict" });
  }

  for (const argument of argumentsList) {
    const speaker: CharacterId = argument.side === "prosecution" ? "vexar" : "elian";
    lines.push({ id: `arg-${argument.id}-opening`, speakerId: speaker, text: argument.opening, priority: 2, group: "argument" });
  }

  for (const argument of argumentsList) {
    // Cross-examination is always put by the prosecutor; the reply is always the defence.
    lines.push({ id: `arg-${argument.id}-cross`, speakerId: "vexar", text: argument.crossExam, priority: 3, group: "argument" });
    lines.push({ id: `arg-${argument.id}-reply`, speakerId: "elian", text: argument.reply, priority: 3, group: "argument" });
  }

  for (const witness of witnesses) {
    lines.push({
      id: `witness-${witness.id}-intro`,
      speakerId: witness.speakerId,
      text: witness.introduction,
      priority: 3,
      group: "witness",
    });
  }

  return lines;
}

export const voiceLines: VoiceLine[] = build();

export function voiceLineById(id: string) {
  return voiceLines.find((line) => line.id === id) ?? null;
}

/** Small, dependency-free hash so a stale recording can be detected after a script change. */
export function textHash(text: string) {
  let hash = 5381;
  for (let index = 0; index < text.length; index += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(index)) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function totalCharacters(lines: VoiceLine[] = voiceLines) {
  return lines.reduce((sum, line) => sum + line.text.length, 0);
}
