export type SentenceId = "redemption" | "probation" | "warning";

export type Challenge = {
  id: string;
  side: "prosecution" | "defence";
  argumentId: string;
  /** Case-file exhibit the visitor cites in support of the challenge, if any. */
  evidenceId?: string;
  note: string;
  at: string;
};

export type ChronosMode = "live" | "demonstration";

export type ChronosOpinion = {
  mode: ChronosMode;
  question: string;
  relevantEvidence: { id: string; title: string; note: string }[];
  prosecutionPerspective: string;
  defencePerspective: string;
  analysis: string;
  preliminaryConclusion: string;
  uncertainty: string;
  disclaimer: string;
  notice?: string;
};

export type ChronosTurn = {
  id: string;
  question: string;
  opinion: ChronosOpinion;
  at: string;
};

export type JuryTotals = Record<SentenceId, number>;
