import type { Metadata } from "next";
import { OpeningSequence } from "@/components/cinematic/OpeningSequence";

export const metadata: Metadata = {
  title: "Prologue",
  description: "The summoning of humanity before the Galactic Supreme Court.",
};

export default function Page() {
  return <OpeningSequence />;
}
