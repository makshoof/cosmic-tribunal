import type { Metadata } from "next";
import { TimeChamber } from "@/components/chambers/TimeChamber";

export const metadata: Metadata = { title: "Time-Reversal Chamber" };

export default function Page() {
  return <TimeChamber />;
}
