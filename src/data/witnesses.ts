export type Witness = {
  id: string;
  name: string;
  environment: string;
  introduction: string;
  testimony: string;
  speakerId: "forest" | "ocean" | "atmosphere" | "extinct" | "future";
  evidenceIds: string[];
  inquiries: { prompt: string; finding: string }[];
};

export const witnesses: Witness[] = [
  {
    id: "forest",
    name: "Forest",
    environment: "A darkened canopy. Gold light reaches the floor in narrow columns. The air sounds close.",
    introduction:
      "The forest does not testify as a scientist. It testifies as a living system that was reduced, in places, to an entry in an account. The measured record comes after the voice.",
    testimony:
      "I once covered vast lands with life. My roots held the soil. My branches sheltered countless species. But piece by piece, I disappeared where forests became numbers on a ledger.",
    speakerId: "forest",
    evidenceIds: ["ev-forest", "ev-restoration"],
    inquiries: [
      {
        prompt: "What does the measured record establish?",
        finding:
          "FAO’s 2020 assessment establishes a large global deforestation total since 1990 and a smaller, still negative, net change. It also establishes that the rate slowed and that some regions gained forest. The testimony’s grief is not a statistic. The FAO figures are.",
      },
      {
        prompt: "What does the record not establish?",
        finding:
          "A global hectare total does not identify which forest you are standing in, and a restored hectare is not automatically the return of the forest that was cut. The Bonn Challenge is a pledge, not a completed repair.",
      },
    ],
  },
  {
    id: "ocean",
    name: "Ocean",
    environment: "Black water under a thin skin of light. The room feels larger than the floor.",
    introduction:
      "The ocean speaks of time that is older than the court. Then the exhibits separate heat, chemistry, and plastic, because those are not the same injury.",
    testimony:
      "I have carried life for billions of years. I have absorbed your waste, your plastics and your forgotten promises. Yet beneath my surface, life continues to struggle.",
    speakerId: "ocean",
    evidenceIds: ["ev-ocean-heat", "ev-plastic"],
    inquiries: [
      {
        prompt: "Which part is measured?",
        finding:
          "The IPCC finds it virtually certain that the ocean has warmed since 1970 and has taken up more than 90% of the excess heat, and that the surface has grown more acidic. Jambeck and colleagues published a 2010 estimate of 4.8 to 12.7 million metric tons of plastic waste entering the ocean. That estimate is not a count of today’s debris.",
      },
      {
        prompt: "Which part is testimony?",
        finding:
          "“Forgotten promises” is a moral image. It is not a document in the case file. Life continuing to struggle is consistent with assessed risk, including to coral reefs, but it is not a new field survey conducted in this room.",
      },
    ],
  },
  {
    id: "atmosphere",
    name: "Atmosphere",
    environment: "A high, clear chamber. Thin rings of light turn as if the air itself were being read.",
    introduction:
      "The atmosphere has no mouth. Its testimony is the composition of the air, and the assessments written from that composition.",
    testimony:
      "I surround every living thing. I cannot speak, yet every change in my composition leaves a record. The evidence is written in the air.",
    speakerId: "atmosphere",
    evidenceIds: ["ev-climate", "ev-science"],
    inquiries: [
      {
        prompt: "What is written in the air, according to the record?",
        finding:
          "The IPCC states that human activities have unequivocally caused global warming, reaching 1.1°C above 1850–1900 in 2011–2020. The assessed value is 1.09°C, with a range of 0.95°C to 1.20°C. NASA maintains a public temperature record that visitors can inspect outside this fiction.",
      },
      {
        prompt: "What remains open?",
        finding:
          "The physical finding does not choose a sentence. How quickly emissions fall, who has caused them, and who lives with the consequences are further questions. Chronos can arrange them. The jury still has to decide.",
      },
    ],
  },
  {
    id: "extinct",
    name: "Extinct Species",
    environment: "A quiet gallery of absences. No specimens are displayed. The room refuses trophies.",
    introduction:
      "This witness stands for lives that cannot be recalled to the stand. The scientific exhibit is about extinction risk and the limits of that estimate, not a roll of invented names.",
    testimony:
      "Some of us will never return. Our voices survive only in memory, in fossils and in the stories of those who remember what once lived.",
    speakerId: "extinct",
    evidenceIds: ["ev-biodiversity", "ev-conservation"],
    inquiries: [
      {
        prompt: "What did IPBES actually say?",
        finding:
          "Around 25% of species in assessed groups are threatened, suggesting around 1 million species already face extinction, many within decades, unless drivers are reduced. IPBES calls the finding established but incomplete. It is not a statement that one million species have already disappeared.",
      },
      {
        prompt: "Is there an answer already underway?",
        finding:
          "The Kunming-Montreal Framework’s Target 3 sets a 2030 protection goal. Protected Planet records areas that countries report. A goal and a database are evidence of response. They are not proof that the risk has been lifted.",
      },
    ],
  },
  {
    id: "future",
    name: "Future Generation",
    environment: "A pale threshold. The courtroom behind you is finished. The light ahead is not.",
    introduction:
      "The witness of tomorrow was not in the room when the older decisions were made. That absence is the point of the testimony.",
    testimony:
      "I did not participate in every decision. Yet I will inherit its consequences. I ask this court to consider the world that will be left to us.",
    speakerId: "future",
    evidenceIds: ["ev-renewables", "ev-health", "ev-disasters", "ev-materials"],
    inquiries: [
      {
        prompt: "What can already be handed forward?",
        finding:
          "IRENA records a very large addition of renewable capacity through 2025, concentrated in a few regions. WHO records the eradication of smallpox. The Sendai Framework records a shared plan for disaster risk. These are real capacities, not decorations.",
      },
      {
        prompt: "What is also inherited?",
        finding:
          "The resource outlook finds material extraction more than tripled over fifty years, and ties extraction and processing to a majority of greenhouse gas emissions. Renewable capacity does not erase that history. The witness asks the court to hold both.",
      },
    ],
  },
];

export function witnessById(id: string) {
  return witnesses.find((witness) => witness.id === id) ?? null;
}
