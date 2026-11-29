import type { Argument } from "@/types/evidence";

export const argumentsList: Argument[] = [
  {
    id: "px-climate",
    side: "prosecution",
    title: "The climate was altered in a measured way",
    opening:
      "The air remembers. The IPCC does not speak in metaphor when it says human influence has unequivocally warmed the world, by about 1.1°C between the late nineteenth century and 2011–2020. You do not get to call that a mood.",
    evidenceIds: ["ev-climate", "ev-ocean-heat"],
    witnessId: "atmosphere",
    crossExam: "If the warming is already measured, why should a plan for later reduction be weighed as if it undoes the heat already in the ocean?",
    reply:
      "It should not be weighed as an undoing. Heat already taken up by the ocean is not recalled by a press release. The defence answer is different: the same assessment body that measured the harm also describes mitigation as still able to limit further risk. A measured past and an open degree of future harm can occupy one record.",
  },
  {
    id: "px-ocean",
    side: "prosecution",
    title: "The ocean was used as a sink",
    opening:
      "More than 90% of the excess heat went into the sea. The surface grew more acidic. And a peer-reviewed estimate found millions of metric tons of plastic waste entering the ocean in a single year, 2010. The ocean was treated as a place where consequences go to become invisible.",
    evidenceIds: ["ev-ocean-heat", "ev-plastic"],
    witnessId: "ocean",
    crossExam: "Will you allow an estimate from 2010 to be described as if someone had counted every fragment in the water today?",
    reply:
      "No. The honest charge uses the estimate as an estimate: 4.8 to 12.7 million metric tons in 2010, with a method and a range. The honest defence refuses to let the age of that paper become an excuse to ignore it. Old evidence can be limited and still be evidence.",
  },
  {
    id: "px-forest",
    side: "prosecution",
    title: "Forest was converted, at a civilisational scale",
    opening:
      "Since 1990 the world has lost an estimated 420 million hectares of forest to deforestation. Net loss was smaller, because some forest came back, but the net was still a loss of 178 million hectares. A ledger that calls this development should be read aloud.",
    evidenceIds: ["ev-forest"],
    witnessId: "forest",
    crossExam: "Does a slowing rate of loss amount to innocence?",
    reply:
      "A slowing loss is better than a faster one. FAO says the rate fell. Innocence would require the loss not to have happened, or to have been restored in kind. The record supports the first improvement and does not support the second claim.",
  },
  {
    id: "px-life",
    side: "prosecution",
    title: "Extinction risk has been raised on a global scale",
    opening:
      "IPBES estimates that around one million species already face extinction, many within decades, if the drivers continue. Around a quarter of assessed groups are threatened. I am not asking you to mourn a mascot. I am asking you to read the assessment.",
    evidenceIds: ["ev-biodiversity"],
    witnessId: "extinct",
    crossExam: "The figure is an estimate marked incomplete. Why is it in the charge at all?",
    reply:
      "Because incomplete is not the same as empty. The defence is entitled to say the number is not a body count. The prosecution is entitled to say a high, accelerating risk was assessed by a major scientific body and then left, in large part, for later.",
  },
  {
    id: "px-war",
    side: "prosecution",
    title: "War has been allowed to wound the living world",
    opening:
      "UNEP records what conflict does to water, soil, forests, and the infrastructure that keeps pollution contained. I will not invent a single percentage for every war. I do not need a false total to say that exploding a place is also an environmental act.",
    evidenceIds: ["ev-conflict"],
    witnessId: "atmosphere",
    crossExam: "Without a global number, is the charge only rhetoric?",
    reply:
      "A charge can be narrow and still be real. The limit is part of the exhibit: this court will not pretend that one statistic can stand for every conflict. What remains is a documented pathway from violence to environmental harm, to be weighed case by case rather than waved away.",
  },
  {
    id: "px-materials",
    side: "prosecution",
    title: "Extraction became the organising habit",
    opening:
      "The International Resource Panel finds that material use more than tripled in fifty years. Extraction and processing account for most greenhouse gas emissions once land-use change is counted. This is not an accident at the edge of the economy. It is the metabolism of the age.",
    evidenceIds: ["ev-materials"],
    witnessId: "terra",
    crossExam: "People need material to live. Is the prosecution criminalising shelter and food?",
    reply:
      "No. The report itself says material use must still meet essential needs. The charge is the scale, the waste, and the impacts that ride with extraction — not the fact that a child requires a roof. Need is not a defence for unlimited throughput. It is a limit on the charge.",
  },
  {
    id: "df-renewables",
    side: "defence",
    title: "Renewable energy moved from the margin to the main addition",
    opening:
      "By the end of 2025, IRENA reports, renewable technologies were nearly half of installed power capacity and more than four-fifths of the capacity added that year. Six hundred and ninety-two gigawatts in one year is not a slogan. It is a machine civilization changing its machines.",
    evidenceIds: ["ev-renewables"],
    witnessId: "future",
    crossExam: "Capacity is not generation, and most of the new capacity was built in a few places. What, exactly, has been proved?",
    reply:
      "What has been proved is capability and momentum, not completion and not fairness. The defence says humanity can build the alternative at enormous scale. The prosecution may answer that the alternative is uneven and that fossil use has not been retired by a capacity statistic. Both sentences belong in the verdict’s reasoning.",
  },
  {
    id: "df-health",
    side: "defence",
    title: "Humanity has removed a disease from the world",
    opening:
      "Smallpox is gone. Not reduced. Gone, by a coordinated scientific campaign, certified by the World Health Organization in 1980. A species that can do that is not a species to which you may say change is impossible.",
    evidenceIds: ["ev-health"],
    witnessId: "future",
    crossExam: "A medical victory does not replant a forest. Why is it in an environmental trial?",
    reply:
      "Because the trial is about capacity as well as damage. Eradication is evidence that long, expensive, collective action can finish. It is not evidence that the forests have been replanted. I will not borrow a doctor’s glory to hide a logger’s work.",
  },
  {
    id: "df-wildlife",
    side: "defence",
    title: "Protection has been written into a global aim",
    opening:
      "Governments adopted a target to conserve 30% of land and of ocean by 2030, and they maintain a public database of protected areas. Law and inventory are how a civilisation shows it has noticed. They are the beginning of guardianship, written down.",
    evidenceIds: ["ev-conservation", "ev-biodiversity"],
    witnessId: "extinct",
    crossExam: "A target for 2030 admits that the protection is not yet the reality. Why should the court applaud an unfinished sentence?",
    reply:
      "It should not applaud it as a completed rescue. It should weigh it as a real change in declared duty, against an IPBES assessment that says the risk is already severe. An unfinished duty is better than a denied one, and worse than a fulfilled one.",
  },
  {
    id: "df-forest",
    side: "defence",
    title: "Some forest returned, and restoration became a public project",
    opening:
      "FAO did not only count the cut. It counted expansion. Net loss slowed because people and natural regrowth put forest back. The Bonn Challenge asks the world to bring 350 million hectares into restoration by 2030. The repair has a name and a number, even where it is still a promise.",
    evidenceIds: ["ev-restoration", "ev-forest"],
    witnessId: "forest",
    crossExam: "Will you tell the court that a plantation is the forest that was lost?",
    reply:
      "I will not. A gain in area can hide a loss in complexity. The defence is that restoration is now a deliberate practice, not that every hectare is innocent. Read the FAO distinction between deforestation and net change before you let either side simplify it.",
  },
  {
    id: "df-science",
    side: "defence",
    title: "The prosecution’s exhibits were built by human science",
    opening:
      "Every number Vexar has read was measured, checked, and published by human institutions. NASA watches the planet in public. The IPCC exists because governments asked scientists to tell them the truth in a form they could not ignore. A civilisation that builds its own witness is not finished.",
    evidenceIds: ["ev-science", "ev-climate"],
    witnessId: "atmosphere",
    crossExam: "If you could measure it, were you not more obliged to stop it?",
    reply:
      "Yes. Knowledge raises the duty. It does not erase the fact that the knowledge was pursued. The court can hold both: greater responsibility because the record was clear, and greater hope because the record can still be read.",
  },
  {
    id: "df-disaster",
    side: "defence",
    title: "There is a shared design for answering disaster",
    opening:
      "The Sendai Framework is the world agreeing, in writing, to understand risk and to prepare for it together. When the water rises, the question is not only who warmed the air. It is who comes with boats. Humanity has, at least, written the duty down.",
    evidenceIds: ["ev-disasters"],
    witnessId: "future",
    crossExam: "A framework on a shelf does not rescue anyone. Have you brought proof of rescue, or proof of a meeting?",
    reply:
      "I have brought proof of a global commitment and a method. I have not brought a certificate that every survivor was reached. If the prosecution wants the court to distrust paper, it should be equally suspicious of its own treaties and assessments. Paper is how both sides enter the record.",
  },
  {
    id: "df-innovation",
    side: "defence",
    title: "The tools of repair are no longer theoretical",
    opening:
      "Solar and wind are now the bulk of new power capacity. That happened because of engineering, manufacturing, and public policy together. Innovation here is not a gadget. It is the proof that an energy system can be bent within a human lifetime.",
    evidenceIds: ["ev-renewables", "ev-science"],
    witnessId: "future",
    crossExam: "Tools unused in time are still unused. Why should the existence of a tool soften the sentence?",
    reply:
      "Because sentencing is partly a judgment about what the convicted party can yet do. A tool does not soften the harm. It changes the credibility of a promise. The jury can demand that the tool be used and still acknowledge that it is real.",
  },
];

export function argumentById(id: string) {
  return argumentsList.find((item) => item.id === id) ?? null;
}

export function argumentsFor(side: Argument["side"]) {
  return argumentsList.filter((item) => item.side === side);
}
