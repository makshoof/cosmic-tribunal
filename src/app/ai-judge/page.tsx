import type { Metadata } from "next";
import { ChronosChamber } from "@/components/chambers/ChronosChamber";

export const metadata: Metadata = { title: "Chronos" };

export default function Page() {
  return <ChronosChamber />;
}
