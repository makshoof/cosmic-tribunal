import type { Metadata } from "next";
import { AboutChamber } from "@/components/chambers/AboutChamber";

export const metadata: Metadata = { title: "Nexora" };

export default function Page() {
  return <AboutChamber />;
}
