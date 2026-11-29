import type { Metadata } from "next";
import { EvidenceChamber } from "@/components/chambers/EvidenceChamber";

export const metadata: Metadata = { title: "Planetary Memory" };

export default function Page() {
  return <EvidenceChamber />;
}
