import type { Metadata } from "next";
import { JuryChamber } from "@/components/chambers/JuryChamber";

export const metadata: Metadata = { title: "The Jury" };

export default function Page() {
  return <JuryChamber />;
}
