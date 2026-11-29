export type TimelineYear = 1990 | 2000 | 2010 | 2020 | 2030 | 2050;

export type YearMark = {
  year: TimelineYear;
  title: string;
  detail: string;
  kind: "historical" | "hypothetical";
};

export const years: TimelineYear[] = [1990, 2000, 2010, 2020, 2030, 2050];

export const yearMarks: YearMark[] = [
  {
    year: 1990,
    kind: "historical",
    title: "The first IPCC assessment",
    detail:
      "The Intergovernmental Panel on Climate Change published its First Assessment Report in 1990. This chamber uses 1990 as a documented waypoint, not as a reconstructed climate.",
  },
  {
    year: 2000,
    kind: "historical",
    title: "A turn of the century, not a blank",
    detail:
      "The year 2000 is shown as a waypoint. The Kyoto Protocol had been adopted in 1997 and would enter into force in 2005. The Millennium Ecosystem Assessment followed in 2005. Nothing on this screen rewrites those dates.",
  },
  {
    year: 2010,
    kind: "historical",
    title: "The Aichi biodiversity targets",
    detail:
      "In 2010, parties to the Convention on Biological Diversity adopted the Aichi Targets in Nagoya. They were goals. Later assessments, including IPBES in 2019, found that biodiversity loss had not been halted.",
  },
  {
    year: 2020,
    kind: "historical",
    title: "A forest account and a new biodiversity frame",
    detail:
      "FAO published the Global Forest Resources Assessment in 2020. In 2022 the Kunming-Montreal Global Biodiversity Framework followed, and in 2023 the IPCC released its Sixth Assessment synthesis. The button is labelled 2020 because that is the decade’s hinge in this timeline.",
  },
  {
    year: 2030,
    kind: "hypothetical",
    title: "A branch, not a forecast",
    detail:
      "Several real agreements use 2030 as a deadline, including the Sendai Framework and the 30% protection target. This chamber does not predict whether they will be met. The two scenes below are illustrations of effort, drawn only from the sliders.",
  },
  {
    year: 2050,
    kind: "hypothetical",
    title: "A further illustration",
    detail:
      "2050 is often used in public climate discussion as a mid-century marker. Nothing in this room calculates emissions, temperature, or species totals for 2050. The picture changes only because you change the four efforts.",
  },
];

export const scenarioCopy = {
  a: {
    name: "Scenario A",
    title: "Continued pressure, limited intervention",
    summary:
      "A hypothetical path in which energy transition, restoration, pollution control, and conservation stay weak. It is a story-setting for comparison. It is not a published scientific pathway.",
  },
  b: {
    name: "Scenario B",
    title: "Stronger protection, set by the visitor",
    summary:
      "A hypothetical path shaped by the four controls. Raising them lowers an illustrative pressure index. The index restates the controls. It does not model the Earth.",
  },
};
