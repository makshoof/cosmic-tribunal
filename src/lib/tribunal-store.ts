import { commitmentsFor } from "@/data/covenant";
import { defaultState, loadState, saveState } from "@/lib/storage";
import { createId } from "@/lib/utils";
import type { Challenge, ChronosTurn, SentenceId } from "@/types/jury";
import type { ChapterId, Settings, TimelineState, TribunalState } from "@/types/scenes";
import { SCENARIO_B_START } from "@/engine/timeline-engine";

const serverState = defaultState();
let snapshot = serverState;
let hydrated = false;
const listeners = new Set<() => void>();

function emit(next: TribunalState) {
  if (next === snapshot) return;
  snapshot = next;
  saveState(snapshot);
  for (const listener of listeners) listener();
}

export function subscribeTribunal(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getTribunalState() {
  if (!hydrated && typeof window !== "undefined") {
    hydrated = true;
    const loaded = loadState();
    let next = loaded.sessionId ? loaded : { ...loaded, sessionId: createId() };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches && !next.settings.motionTouched) {
      next = { ...next, settings: { ...next.settings, reducedMotion: true } };
    }
    snapshot = next;
    saveState(snapshot);
  }
  return snapshot;
}

export function getServerTribunalState() {
  return serverState;
}

export function patchTribunal(updater: (current: TribunalState) => TribunalState) {
  emit(updater(getTribunalState()));
}

export function updateTribunalSettings(patch: Partial<Settings>) {
  patchTribunal((current) => ({ ...current, settings: { ...current.settings, ...patch } }));
}

export function completeIntroRecord() {
  patchTribunal((current) => ({
    ...current,
    introCompleted: true,
    visited: { ...current.visited, opening: true },
  }));
}

export function visitChapter(id: ChapterId) {
  patchTribunal((current) =>
    current.visited[id] ? current : { ...current, visited: { ...current.visited, [id]: true } },
  );
}

export function rememberEvidence(id: string) {
  patchTribunal((current) =>
    current.evidenceViewed.includes(id) ? current : { ...current, evidenceViewed: [...current.evidenceViewed, id] },
  );
}

export function rememberWitness(id: string) {
  patchTribunal((current) =>
    current.witnessesHeard.includes(id) ? current : { ...current, witnessesHeard: [...current.witnessesHeard, id] },
  );
}

export function rememberArgument(id: string) {
  patchTribunal((current) =>
    current.argumentsReviewed.includes(id)
      ? current
      : { ...current, argumentsReviewed: [...current.argumentsReviewed, id] },
  );
}

export function addTribunalChallenge(challenge: Omit<Challenge, "id" | "at">) {
  patchTribunal((current) => ({
    ...current,
    challenges: [...current.challenges, { ...challenge, id: createId(), at: new Date().toISOString() }].slice(-24),
  }));
}

export function removeTribunalChallenge(id: string) {
  patchTribunal((current) => ({ ...current, challenges: current.challenges.filter((item) => item.id !== id) }));
}

export function castTribunalVote(sentence: SentenceId) {
  const current = getTribunalState();
  if (current.vote) return false;
  patchTribunal((record) => {
    if (record.vote) return record;
    return {
      ...record,
      vote: sentence,
      votedAt: new Date().toISOString(),
      commitments: commitmentsFor(sentence),
      visited: { ...record.visited, jury: true },
    };
  });
  return true;
}

export function setTribunalName(name: string) {
  patchTribunal((current) => ({ ...current, visitorName: name.slice(0, 40) }));
}

export function setTribunalCommitments(items: string[]) {
  patchTribunal((current) => ({ ...current, commitments: items.slice(0, 5) }));
}

export function addTribunalChronosTurn(turn: ChronosTurn) {
  patchTribunal((current) => ({ ...current, chronosHistory: [...current.chronosHistory, turn].slice(-12) }));
}

export function setTribunalTimeline(patch: Partial<TimelineState>) {
  patchTribunal((current) => ({ ...current, timeline: { ...current.timeline, ...patch } }));
}

export function resetTribunalTimeline() {
  patchTribunal((current) => ({ ...current, timeline: { year: 2020, ...SCENARIO_B_START } }));
}
