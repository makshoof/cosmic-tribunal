import type { SentenceId } from "@/types/jury";

export type Sentence = {
  name: string;
  protocol: string;
  summary: string;
  /** On-screen explanation of the fictional outcome. */
  ending: string;
  /** Aurelion's spoken pronouncement. Original dialogue. */
  reading: string;
  /** The visual treatment of Earth in the finale. */
  treatment: "sunrise" | "ring" | "dark";
  mood: string;
};

export const sentences: Record<SentenceId, Sentence> = {
  redemption: {
    name: "The Redemption Protocol",
    protocol: "A",
    summary: "Humanity receives another opportunity to protect and restore Earth.",
    ending:
      "The court leaves the guardianship in human hands and asks for restoration equal to the harm that has been named. This is a fictional judgment. It is not a prediction that the living world will recover.",
    reading:
      "This court finds that the harm is real, and that the hand which caused it can still repair. Humanity will keep the guardianship of Earth. Let the restoration be equal to the wound. The Redemption Protocol is entered into the record.",
    treatment: "sunrise",
    mood: "Golden sunrise over Earth. Restoration is a duty, not a reward.",
  },
  probation: {
    name: "The Probation Protocol",
    protocol: "B",
    summary: "Humanity retains guardianship under strict environmental responsibilities.",
    ending:
      "The court does not remove humanity from its post. It binds the post to duties that can be checked. This is a fictional judgment, not a treaty and not a scientific forecast.",
    reading:
      "This court finds that guardianship was held carelessly, and that it has not yet been forfeited. Humanity remains the keeper of Earth under conditions this court will watch. The Probation Protocol is entered into the record.",
    treatment: "ring",
    mood: "Earth held inside a protective holographic ring. Serious, and still hopeful.",
  },
  warning: {
    name: "The Final Warning",
    protocol: "C",
    summary: "Humanity faces the strictest level of planetary accountability.",
    ending:
      "The court darkens the chamber so the record cannot be mistaken for a comfort. The warning still leaves a door, because a story that ends all agency would be another false certainty. This ending is fiction.",
    reading:
      "This court finds the record too grave for comfort. Humanity stands at the strictest threshold of planetary accountability. The chamber darkens so that nothing here can be mistaken for forgiveness. And yet a door remains. The Final Warning is entered into the record.",
    treatment: "dark",
    mood: "A darkened Earth. A warning, and a chance to reconsider.",
  },
};

export const defaultCommitments: Record<SentenceId, string[]> = {
  redemption: [
    "I will treat restoration as a duty I can act on, not as a slogan.",
    "I will learn the difference between a measured record and a story told about it.",
    "I will keep forests, oceans, and the atmosphere in the decisions I can actually influence.",
    "I will remember that future people inherit consequences they did not choose.",
    "I will not confuse hope with permission to delay.",
  ],
  probation: [
    "I will accept that guardianship can be conditional.",
    "I will look for the source before I repeat a claim.",
    "I will favour repair that can be checked over promises that cannot.",
    "I will keep the living world in view when I measure progress.",
    "I will revisit my conclusion when the record changes.",
  ],
  warning: [
    "I will not look away from harm because it has become familiar.",
    "I will ask who bears a consequence before I call a decision distant.",
    "I will treat extinction risk and pollution as losses with sources, not as background.",
    "I will be stricter with my own certainty than with my fear.",
    "I will leave room for repair without pretending the record is clean.",
  ],
};

export function commitmentsFor(sentence: SentenceId) {
  return [...defaultCommitments[sentence]];
}
