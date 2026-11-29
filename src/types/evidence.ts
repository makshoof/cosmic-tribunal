export type RecordKind = "verified" | "narrative" | "illustrative" | "fictional";

export type EvidenceVisual =
  | "climate"
  | "ocean"
  | "forest"
  | "life"
  | "conflict"
  | "material"
  | "renewal"
  | "care"
  | "covenant"
  | "canopy"
  | "instrument"
  | "response"
  | "craft";

export type EvidenceLink = {
  label: string;
  href: string;
};

/**
 * The court's own ranking of how heavily an exhibit weighs in the hearing.
 * It is a narrative classification for the fiction, not a scientific scale.
 * "response" marks exhibits the defence relies on.
 */
export type EvidenceSeverity = "critical" | "high" | "elevated" | "response";

export type EvidenceRecord = {
  id: string;
  number: string;
  severity: EvidenceSeverity;
  category: string;
  title: string;
  description: string;
  source: string;
  published: string;
  geography: string;
  classification: string;
  explanation: string;
  witnessId: string | null;
  href: string;
  related: EvidenceLink[];
  recordType: "verified";
  visual: EvidenceVisual;
};

export type Side = "prosecution" | "defence";

export type Argument = {
  id: string;
  side: Side;
  title: string;
  opening: string;
  evidenceIds: string[];
  witnessId: string | null;
  crossExam: string;
  reply: string;
};
