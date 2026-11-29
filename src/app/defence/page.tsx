import type { Metadata } from "next";
import { ArgumentChamber } from "@/components/chambers/ArgumentChamber";

export const metadata: Metadata = { title: "Arguments" };

export default function Page() {
  return <ArgumentChamber />;
}
