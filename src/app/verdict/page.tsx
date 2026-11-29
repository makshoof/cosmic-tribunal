import type { Metadata } from "next";
import { VerdictChamber } from "@/components/chambers/VerdictChamber";

export const metadata: Metadata = { title: "Verdict" };

export default function Page() {
  return <VerdictChamber />;
}
