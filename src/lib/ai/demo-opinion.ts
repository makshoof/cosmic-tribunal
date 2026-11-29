import { evidenceById, evidenceRecords } from "@/data/evidence";
import type { ChronosOpinion } from "@/types/jury";

const disclaimer =
  "Chronos is a fictional assistant in this hearing. This demonstration was prepared from the case file because the live model is not connected. It is not a legal ruling or a scientific finding.";

function pick(question: string) {
  const text = question.toLowerCase();
  if (/chance|deserve|redeem|forgive/.test(text)) return "chance";
  if (/science|progress|technolog/.test(text)) return "science";
  if (/restor|compensat|repair|reforest/.test(text)) return "repair";
  if (/future|generation|child|tomorrow/.test(text)) return "future";
  if (/ocean|plastic|heat/.test(text)) return "ocean";
  if (/forest|tree|deforestation/.test(text)) return "forest";
  return "general";
}

const bundles: Record<string, { ids: string[]; prosecution: string; defence: string; analysis: string; conclusion: string; uncertainty: string }> = {
  chance: {
    ids: ["ev-climate", "ev-biodiversity", "ev-renewables", "ev-health"],
    prosecution:
      "The prosecution says another chance is meaningful only if the measured harm is treated as real. Warming, extinction risk, and material extraction are already on the record. A chance that does not change those drivers is a delay with a kinder name.",
    defence:
      "The defence says capacity is also on the record: smallpox was eradicated, and renewable capacity has been added at a very large scale. An imperfect record is not proof that change is impossible. The chance is an obligation, not a compliment.",
    analysis:
      "The case file supports both a serious harm and a demonstrated ability to organise. It does not contain a moral formula that converts those facts into desert. Whether humanity deserves another chance is a judgment the jury makes, not a result the exhibits calculate.",
    conclusion:
      "A preliminary reading can justify a conditional chance: the harm is established enough to refuse innocence, and the response is established enough to refuse despair. The case file does not decide which protocol follows.",
    uncertainty:
      "Future behaviour is not in the evidence. Renewable capacity is not generation, and the health achievement is not environmental repair. Those limits keep the conclusion provisional.",
  },
  science: {
    ids: ["ev-science", "ev-climate", "ev-renewables"],
    prosecution:
      "Scientific progress made the harm visible and, in the prosecutor’s view, raised the duty to act. Measurement is not a defence if the measured change continued.",
    defence:
      "The defence answers that the same progress produced the public climate record, the assessments, and the tools now adding most new power capacity. Progress matters because it changes what can still be done.",
    analysis:
      "Both uses of science are present in the case file. The IPCC finding is evidence of harm. NASA, the IPCC, and IRENA are also evidence that human institutions can observe and redirect. Neither fact erases the other.",
    conclusion:
      "Scientific progress should matter as capability and as responsibility. It should not be scored as innocence.",
    uncertainty:
      "The case file does not rank every technology, and it does not prove that available tools will be used in time or shared fairly.",
  },
  repair: {
    ids: ["ev-forest", "ev-restoration", "ev-climate", "ev-ocean-heat"],
    prosecution:
      "Restoration does not recall heat already stored in the ocean, and a restored hectare is not automatically the forest that was cut. FAO’s net loss remained a loss.",
    defence:
      "FAO also records forest expansion in some places and a slowing net rate. The Bonn Challenge shows restoration becoming an organised public aim. Repair can reduce further harm even when it cannot undo the past.",
    analysis:
      "Compensation is the wrong word if it means an even trade. The record supports a narrower claim: some damage can be halted or partly rebuilt, and some, including extinct lineages and heat already in the sea, is not returned by a pledge.",
    conclusion:
      "Restoration can count as mitigation and as evidence of intent. On this case file it cannot be treated as full compensation for the losses already assessed.",
    uncertainty:
      "The Bonn Challenge figure is a goal. This hearing does not audit how many hectares have actually been restored, or their ecological quality.",
  },
  future: {
    ids: ["ev-materials", "ev-renewables", "ev-biodiversity", "ev-disasters"],
    prosecution:
      "Future people inherit extraction, extinction risk, and a climate that has already warmed. They did not vote on the older decisions. A prosecution that ignores them is incomplete.",
    defence:
      "They also inherit vaccines, a disaster framework, and a real renewable build-out. Representation means giving them both the burden and the tools, not using them only as a rebuke.",
    analysis:
      "The future-generation testimony is narrative. The supporting exhibits are not. A fair representation names the assessed risks and the documented responses, and refuses to pretend that either side is the whole inheritance.",
    conclusion:
      "Future generations can be represented by keeping their absence visible and by refusing to hide uncertainty about the world they will meet. This assistant cannot speak as them.",
    uncertainty:
      "No exhibit in the case file is a direct statement from people not yet born. Any sentence about their wishes is interpretation.",
  },
  ocean: {
    ids: ["ev-ocean-heat", "ev-plastic"],
    prosecution:
      "The ocean took up more than 90% of the excess heat, its surface acidified, and a 2010 estimate put millions of metric tons of plastic waste into the sea. The charge is that the ocean was used as a sink.",
    defence:
      "The defence accepts the assessments and objects only to careless retelling. The plastic figure is a range for one year, not a live census. Heat uptake is not the same injury as plastic.",
    analysis:
      "The two ocean exhibits should stay separate. One is an IPCC assessment of physical and chemical change. The other is a 2015 paper estimating 2010 plastic inputs. Together they support serious concern. They do not support a single invented tonnage for today.",
    conclusion:
      "The ocean record is strong enough to reject indifference and too specific to be collapsed into one slogan.",
    uncertainty:
      "Oxygen loss is reported with medium confidence. The plastic range is wide. Current debris volumes are not re-measured in this case file.",
  },
  forest: {
    ids: ["ev-forest", "ev-restoration"],
    prosecution:
      "An estimated 420 million hectares were deforested between 1990 and 2020. Net loss was 178 million hectares. The slowing rate does not restore the converted land.",
    defence:
      "The slowing rate and the regional gains are also FAO findings. Restoration has become an explicit international project. The defence asks that improvement be counted without being exaggerated.",
    analysis:
      "Deforestation and net change answer different questions. Using only one of them would mislead the jury. The testimony of the forest adds moral weight; the hectares come from FAO.",
    conclusion:
      "The forest record supports a finding of large-scale loss and a finding of partial, uneven response. It does not support a claim that the loss has been made whole.",
    uncertainty:
      "Global totals hide local causes, and area gained does not describe species or forest age.",
  },
  general: {
    ids: ["ev-climate", "ev-biodiversity", "ev-materials", "ev-renewables"],
    prosecution:
      "The verified record shows warming, a severe extinction risk, and a tripling of material use, with extraction and processing tied to most greenhouse gas emissions. The prosecution asks the court not to soften those findings into a story of good intentions.",
    defence:
      "The same civilisation measured the harm, eradicated smallpox, adopted protection targets, and made renewable power the majority of new capacity. The defence asks the court not to confuse a grave record with a final incapacity.",
    analysis:
      "A balanced reading keeps the exhibits in their own words. Narrative testimony from the witnesses is labelled as testimony. Hypothetical timelines elsewhere in the experience are not evidence. The jury can find responsibility without finding that nothing can change.",
    conclusion:
      "The case file is sufficient for a serious judgment and insufficient for a claim of certainty about the next century. Any protocol chosen here is a visitor’s sentence inside a fiction, informed by real sources.",
    uncertainty:
      "Several exhibits are estimates, targets, or frameworks. Confidence language in the IPCC and IPBES should travel with any conclusion that uses them.",
  },
};

export function demonstrationOpinion(question: string): ChronosOpinion {
  const key = pick(question);
  const bundle = bundles[key];
  const relevantEvidence = bundle.ids.map((id) => {
    const record = evidenceById(id);
    return {
      id,
      title: record?.title ?? id,
      note: record ? `${record.number}. ${record.classification}` : "Not in the case file.",
    };
  });
  return {
    mode: "demonstration",
    question,
    relevantEvidence,
    prosecutionPerspective: bundle.prosecution,
    defencePerspective: bundle.defence,
    analysis: bundle.analysis,
    preliminaryConclusion: bundle.conclusion,
    uncertainty: bundle.uncertainty,
    disclaimer,
    notice: "Demonstration mode. These paragraphs were written into the application. They are not a live model response.",
  };
}

export function evidenceNotes(ids: string[]) {
  const unique = [...new Set(ids)].filter((id) => evidenceRecords.some((record) => record.id === id));
  return unique.map((id) => {
    const record = evidenceById(id)!;
    return { id, title: record.title, note: `${record.number}. ${record.source}` };
  });
}
