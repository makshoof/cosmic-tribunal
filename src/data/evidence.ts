import type { EvidenceRecord } from "@/types/evidence";

export const evidenceRecords: EvidenceRecord[] = [
  {
    id: "ev-climate",
    severity: "critical",
    number: "EV-001",
    category: "Climate Destruction",
    title: "Human influence has warmed the climate system",
    description:
      "The IPCC Sixth Assessment Synthesis Report states that human activities, principally through greenhouse gas emissions, have unequivocally caused global warming. Global surface temperature reached 1.1°C above 1850–1900 in 2011–2020. The assessed increase for that comparison is 1.09°C, with a likely range of 0.95°C to 1.20°C.",
    source: "IPCC, Climate Change 2023: Synthesis Report, Summary for Policymakers, statements A.1 and A.1.1.",
    published: "2023",
    geography: "Global. Larger warming over land than over the ocean is reported in the same statement.",
    classification: "Verified assessment. The 1.1°C figure is the report’s headline expression of the assessed warming.",
    explanation:
      "This is a synthesis of the physical evidence for warming and its dominant human cause. It does not, by itself, decide guilt, intent, or the fairest remedy. Later emissions, adaptation, and mitigation remain separate questions.",
    witnessId: "atmosphere",
    href: "https://www.ipcc.ch/report/ar6/syr/summary-for-policymakers/",
    related: [
      { label: "NASA global climate portal", href: "https://climate.nasa.gov/" },
    ],
    recordType: "verified",
    visual: "climate",
  },
  {
    id: "ev-ocean-heat",
    severity: "critical",
    number: "EV-002",
    category: "Climate Destruction",
    title: "The ocean has taken up most of the excess heat",
    description:
      "The IPCC Special Report on the Ocean and Cryosphere finds it virtually certain that the global ocean has warmed unabated since 1970 and has taken up more than 90% of the excess heat in the climate system. Surface acidification from added carbon dioxide is also described as virtually certain. A loss of oxygen from the surface to 1,000 metres is reported with medium confidence.",
    source: "IPCC, Special Report on the Ocean and Cryosphere in a Changing Climate (2019), Summary for Policymakers A.2.",
    published: "2019",
    geography: "Global ocean, with a disproportionate share of upper-ocean heat gain attributed to the Southern Ocean in the same report.",
    classification: "Verified assessment. Confidence language is kept as the IPCC stated it.",
    explanation:
      "Ocean heating, acidification, and deoxygenation are changes in the living environment, not a single pollution event. Coral reefs are identified elsewhere in the IPCC’s work as facing very high extinction or irreversible-loss risk as warming increases. This record does not convert that risk into a local casualty count.",
    witnessId: "ocean",
    href: "https://www.ipcc.ch/srocc/",
    related: [
      { label: "IPCC AR6 Synthesis Report", href: "https://www.ipcc.ch/report/ar6/syr/summary-for-policymakers/" },
    ],
    recordType: "verified",
    visual: "ocean",
  },
  {
    id: "ev-plastic",
    severity: "high",
    number: "EV-003",
    category: "Ocean Pollution",
    title: "A published estimate of plastic entering the ocean in 2010",
    description:
      "Jambeck and colleagues estimated that 4.8 to 12.7 million metric tons of plastic waste entered the ocean in 2010 from 192 coastal countries. They also estimated that those countries generated 275 million metric tons of plastic waste that year. The paper is an estimate built from waste data, population, and waste-management conditions. It is not a census of plastic now floating or sunk in the sea.",
    source: "Jambeck, J. R., et al. Plastic waste inputs from land into the ocean. Science, 347(6223), 768–771.",
    published: "2015 (estimate year: 2010)",
    geography: "Coastal countries in the study. The paper does not assign this case a single beach or ocean coordinate.",
    classification: "Verified publication of an estimate, with a wide range. Not a current measurement.",
    explanation:
      "The authors warned that, without better waste management, the amount of plastic available to enter the ocean could grow sharply. That was a projection from 2015, not a result measured by this hearing. Treat the range, the year, and the method as part of the evidence.",
    witnessId: "ocean",
    href: "https://www.science.org/doi/10.1126/science.1260352",
    related: [
      { label: "UNEP oceans and coasts", href: "https://www.unep.org/topics/ocean-seas-and-coasts" },
    ],
    recordType: "verified",
    visual: "ocean",
  },
  {
    id: "ev-forest",
    severity: "high",
    number: "EV-004",
    category: "Deforestation",
    title: "Global forest loss, and a slowing net rate",
    description:
      "FAO’s Global Forest Resources Assessment 2020 reports that the world lost a net 178 million hectares of forest between 1990 and 2020. An estimated 420 million hectares were lost through deforestation in that period. Annual deforestation fell to 10.2 million hectares a year in 2015–2020, from 11.8 million hectares a year in 2010–2015. Net loss also slowed, because some countries gained forest through planting and natural expansion.",
    source: "FAO. 2020. Global Forest Resources Assessment 2020: Main report. Rome.",
    published: "2020",
    geography: "Global aggregate. Losses and gains are uneven across regions and are not located by this case file at a single point.",
    classification: "Verified global assessment. Net change and deforestation are different measures and are both stated.",
    explanation:
      "Deforestation means conversion of forest to another land use. Net change subtracts forest gains from losses. A slowing net loss is not the same as recovery, and a planted forest is not automatically the ecological equal of an older forest.",
    witnessId: "forest",
    href: "https://doi.org/10.4060/ca9825en",
    related: [
      { label: "FAO FRA 2020 overview", href: "https://www.fao.org/forest-resources-assessment/2020" },
    ],
    recordType: "verified",
    visual: "forest",
  },
  {
    id: "ev-biodiversity",
    severity: "critical",
    number: "EV-005",
    category: "Biodiversity Loss",
    title: "Extinction risk across assessed forms of life",
    description:
      "The IPBES Global Assessment reports that an average of around 25% of species in assessed animal and plant groups are threatened, suggesting that around 1 million species already face extinction, many within decades, unless the drivers of loss are reduced. IPBES marks this finding as established but incomplete. The global extinction rate is described as at least tens to hundreds of times higher than the average over the past 10 million years.",
    source: "IPBES. 2019. Global Assessment Report on Biodiversity and Ecosystem Services, Summary for Policymakers, statements A5 and B6.",
    published: "2019",
    geography: "Global. The finding is an inference across assessed groups, not a list of every species on Earth.",
    classification: "Verified assessment, with the uncertainty IPBES itself published.",
    explanation:
      "The one-million figure is not a body count of species that have already vanished. It is an estimate of those threatened with extinction if pressures continue. The IUCN Red List is the ongoing inventory of assessed extinction risk and changes as more species are assessed.",
    witnessId: "extinct",
    href: "https://www.ipbes.net/global-assessment",
    related: [
      { label: "IUCN Red List", href: "https://www.iucnredlist.org/" },
      { label: "WWF Living Planet Report", href: "https://livingplanet.panda.org/" },
    ],
    recordType: "verified",
    visual: "life",
  },
  {
    id: "ev-conflict",
    severity: "elevated",
    number: "EV-006",
    category: "War and Environmental Destruction",
    title: "Armed conflict can leave environmental damage",
    description:
      "The UN Environment Programme documents environmental harm associated with disasters and armed conflict, including damage to water, soil, vegetation, and infrastructure, and pollution that can remain after fighting stops. Impacts differ by conflict and are often incompletely measured. This case file therefore cites the body of assessment work and does not invent a single global percentage for wartime environmental destruction.",
    source: "United Nations Environment Programme, disasters and conflicts.",
    published: "Ongoing programme. No single publication date covers every conflict.",
    geography: "Conflict-affected regions. No one battlefield is used here as a stand-in for all others.",
    classification: "Verified institutional record of a harm. Case-specific. No global total is claimed.",
    explanation:
      "A fair charge can say that war damages the living world. It cannot, from this record alone, say that every conflict caused the same damage or that environmental injury was the only consequence of war. Human suffering is outside the narrow environmental finding and is not reduced to it.",
    witnessId: "atmosphere",
    href: "https://www.unep.org/topics/disasters-and-conflicts",
    related: [],
    recordType: "verified",
    visual: "conflict",
  },
  {
    id: "ev-materials",
    severity: "high",
    number: "EV-007",
    category: "Resource Exploitation",
    title: "Material extraction has more than tripled in fifty years",
    description:
      "The UNEP International Resource Panel’s Global Resources Outlook 2024 finds that material use has increased more than three times over the last fifty years. The report expects global extraction to have risen from 30 billion tonnes in 1970 to 106.6 billion tonnes in 2024. It states that most datasets extend to 2022 and that later years are modelled. Extraction and processing of material resources account for over 55% of greenhouse gas emissions, and more than 60% when land-use change is included.",
    source: "United Nations Environment Programme (2024). Global Resources Outlook 2024: Bend the Trend. International Resource Panel.",
    published: "1 March 2024",
    geography: "Global, with large differences by income and region described in the report.",
    classification: "Verified assessment. The 2024 tonnage is the report’s modelled expectation, not a new census conducted for this hearing.",
    explanation:
      "The report also says that, without a change in how resources are used, extraction could rise by almost 60% from 2020 levels by 2060. That is the report’s scenario, not a prediction made by the Cosmic Tribunal. Resource use also supports housing, food, and energy, so the existence of extraction is not itself the whole charge.",
    witnessId: "terra",
    href: "https://wedocs.unep.org/20.500.11822/44901",
    related: [
      {
        label: "UNEP publication page",
        href: "https://www.unep.org/en/publications/report/global-resources-outlook-2024",
      },
    ],
    recordType: "verified",
    visual: "material",
  },
  {
    id: "ev-renewables",
    severity: "response",
    number: "EV-008",
    category: "Renewable energy",
    title: "Renewable power capacity reached a record addition in 2025",
    description:
      "IRENA’s Renewable Capacity Statistics 2026 reports that renewables were 49% of global installed power capacity at the end of 2025 and 85.6% of new power-capacity additions that year. The world added 692 gigawatts of renewable capacity in 2025, including about 510 gigawatts of solar and 159 gigawatts of wind. Total renewable capacity reached 5,149,280 megawatts. Capacity is not the same thing as electricity generated.",
    source: "IRENA. Renewable Capacity Statistics 2026.",
    published: "March 2026",
    geography: "Global, and uneven. China, the United States, and the European Union accounted for 79.5% of new renewable capacity in 2025. Africa accounted for 1.6%.",
    classification: "Verified statistics on installed capacity. Not a claim that the energy transition is finished.",
    explanation:
      "The same publication notes that deployment remains highly unequal and that grids and flexibility still have to catch up with variable renewable power. Growth in capacity can sit beside continued fossil use. Both facts can be true.",
    witnessId: "future",
    href: "https://www.irena.org/Publications/2026/Mar/Renewable-capacity-statistics-2026",
    related: [
      { label: "Paris Agreement", href: "https://unfccc.int/process-and-meetings/the-paris-agreement" },
    ],
    recordType: "verified",
    visual: "renewal",
  },
  {
    id: "ev-health",
    severity: "response",
    number: "EV-009",
    category: "Medical progress",
    title: "Smallpox was eradicated",
    description:
      "The World Health Organization records that smallpox, a disease that killed and scarred people for centuries, was certified eradicated in 1980 after a global vaccination campaign. It remains the only human infectious disease eradicated.",
    source: "World Health Organization, smallpox health topic.",
    published: "Eradication certified in 1980. The institutional record is maintained by WHO.",
    geography: "Global.",
    classification: "Verified historical public-health achievement. It does not measure environmental repair.",
    explanation:
      "Medical progress shows a capacity for organised, evidence-led change. It does not cancel deforestation, extinction risk, or warming. The defence may use it as evidence of capability, not as a substitute for the environmental record.",
    witnessId: "future",
    href: "https://www.who.int/health-topics/smallpox",
    related: [],
    recordType: "verified",
    visual: "care",
  },
  {
    id: "ev-conservation",
    severity: "response",
    number: "EV-010",
    category: "Wildlife conservation",
    title: "A global target and a living registry of protection",
    description:
      "In 2022, parties to the Convention on Biological Diversity adopted the Kunming-Montreal Global Biodiversity Framework. Target 3 calls for effective conservation and management of at least 30% of terrestrial and inland water areas, and of marine and coastal areas, by 2030. Protected Planet, built on the World Database on Protected Areas, is the public registry used to track protected and conserved areas. A target and a registry are not the same thing as a completed result.",
    source: "Convention on Biological Diversity, Kunming-Montreal Global Biodiversity Framework, Target 3. Protected Planet / UNEP-WCMC and IUCN.",
    published: "Framework adopted in 2022. The registry is updated on a continuing basis.",
    geography: "Global commitment, implemented country by country.",
    classification: "Verified commitment and verified information system. Current coverage must be read from the live database, not memorised here.",
    explanation:
      "This hearing does not copy a percentage that changes as countries report new areas. Open the registry for the present extent. Protection on paper can also differ from protection in practice.",
    witnessId: "extinct",
    href: "https://www.cbd.int/gbf/targets/3",
    related: [
      { label: "Protected Planet", href: "https://www.protectedplanet.net/" },
      { label: "IUCN Red List", href: "https://www.iucnredlist.org/" },
    ],
    recordType: "verified",
    visual: "covenant",
  },
  {
    id: "ev-restoration",
    severity: "response",
    number: "EV-011",
    category: "Reforestation",
    title: "Forest gains exist, and so does a restoration pledge",
    description:
      "FAO reports that forest area expanded in some countries between 1990 and 2020 through afforestation and natural expansion, which is why net global loss was smaller than gross deforestation. The Bonn Challenge is a voluntary effort to bring 350 million hectares of degraded and deforested land into restoration by 2030. A pledge is evidence of intention and organisation. It is not evidence that the hectares have already been restored.",
    source: "FAO, Global Forest Resources Assessment 2020. The Bonn Challenge.",
    published: "FRA published 2020. The Bonn Challenge states a 2030 goal.",
    geography: "Global pledge. Forest gains are regional, not universal.",
    classification: "Verified record of gains and of a public commitment. Fulfilment is not audited in this case file.",
    explanation:
      "Restoration can be real and still fail to replace an old forest’s species, soils, and structure. The defence is strongest when it keeps that distinction visible.",
    witnessId: "forest",
    href: "https://www.bonnchallenge.org/",
    related: [
      { label: "FAO FRA 2020", href: "https://doi.org/10.4060/ca9825en" },
    ],
    recordType: "verified",
    visual: "canopy",
  },
  {
    id: "ev-science",
    severity: "response",
    number: "EV-012",
    category: "Scientific research",
    title: "The planet is observed closely enough to be argued over",
    description:
      "The assessments in this case exist because governments and research communities built satellites, ocean observations, forest inventories, and scientific assessment bodies. NASA publishes an ongoing public record of Earth’s climate. The IPCC and IPBES exist to assess that kind of evidence for governments. The ability to detect the harm is itself a human achievement.",
    source: "NASA climate record. IPCC and IPBES assessment processes.",
    published: "Continuing. IPCC First Assessment Report, 1990. AR6 Synthesis Report, 2023.",
    geography: "Global observing systems.",
    classification: "Verified institutional fact. This record does not add a separate temperature figure.",
    explanation:
      "Observation is not absolution. A civilisation that can measure a wound is more responsible for it, not less. The defence may argue that the same capacity can be turned toward repair.",
    witnessId: "atmosphere",
    href: "https://climate.nasa.gov/",
    related: [
      { label: "NASA Earth science", href: "https://science.nasa.gov/earth/" },
      { label: "IPCC", href: "https://www.ipcc.ch/" },
    ],
    recordType: "verified",
    visual: "instrument",
  },
  {
    id: "ev-disasters",
    severity: "response",
    number: "EV-013",
    category: "Disaster response",
    title: "A global framework for reducing disaster risk",
    description:
      "The Sendai Framework for Disaster Risk Reduction 2015–2030 was adopted by UN member states in 2015. It sets priorities for understanding risk, strengthening governance, investing in resilience, and improving preparedness and recovery. It is a cooperation framework. It does not prove that every flood, fire, or storm is well answered.",
    source: "United Nations Office for Disaster Risk Reduction, Sendai Framework.",
    published: "Adopted 2015. Runs through 2030.",
    geography: "Global framework, national implementation.",
    classification: "Verified agreement. Implementation is uneven and is not scored here.",
    explanation:
      "Disaster response is evidence of care and organisation. Climate assessments also find that some extremes are already changing, so response and prevention are both part of the record.",
    witnessId: "future",
    href: "https://www.undrr.org/implementing-sendai-framework",
    related: [],
    recordType: "verified",
    visual: "response",
  },
];

export const evidenceCategories = [
  "Climate Destruction",
  "Ocean Pollution",
  "Deforestation",
  "Biodiversity Loss",
  "War and Environmental Destruction",
  "Resource Exploitation",
] as const;

export function evidenceById(id: string) {
  return evidenceRecords.find((record) => record.id === id) ?? null;
}

export function recordsForCategory(category: string) {
  return evidenceRecords.filter((record) => record.category === category);
}

export function allowedSourceUrls() {
  const urls = new Set<string>();
  for (const record of evidenceRecords) {
    urls.add(record.href);
    for (const link of record.related) urls.add(link.href);
  }
  return urls;
}
