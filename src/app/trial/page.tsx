import type { Metadata } from "next";
import { TrialChamber } from "@/components/chambers/TrialChamber";

export const metadata: Metadata = { title: "The Court" };

export default function Page() {
  return <TrialChamber />;
}
