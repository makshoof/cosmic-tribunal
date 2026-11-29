import type { ChapterId } from "@/types/scenes";

export type Chapter = {
  id: ChapterId;
  href: "/" | "/trial" | "/evidence" | "/defence" | "/time-chamber" | "/ai-judge" | "/jury" | "/verdict";
  label: string;
  short: string;
  title: string;
};

export const chapters: Chapter[] = [
  { id: "opening", href: "/", label: "Prologue", short: "01", title: "The summoning" },
  { id: "trial", href: "/trial", label: "Court", short: "02", title: "Galactic Supreme Court" },
  { id: "evidence", href: "/evidence", label: "Memory", short: "03", title: "Planetary Memory Chamber" },
  { id: "defence", href: "/defence", label: "Arguments", short: "04", title: "Charge and defence" },
  { id: "time", href: "/time-chamber", label: "Time", short: "05", title: "Time-Reversal Chamber" },
  { id: "chronos", href: "/ai-judge", label: "Chronos", short: "06", title: "Judicial intelligence" },
  { id: "jury", href: "/jury", label: "Jury", short: "07", title: "The jury" },
  { id: "verdict", href: "/verdict", label: "Verdict", short: "08", title: "Judgment" },
];

export function chapterForPath(path: string) {
  return chapters.find((chapter) => chapter.href === path) ?? null;
}
