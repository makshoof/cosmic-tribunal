import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { sentences } from "@/data/covenant";
import type { SentenceId } from "@/types/jury";

export type CovenantInput = {
  name: string;
  sentence: SentenceId;
  commitments: string[];
  sessionId: string;
  participatedAt: string;
  evidenceOpened: number;
};

function wrap(text: string, font: { widthOfTextAtSize: (text: string, size: number) => number }, size: number, width: number) {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > width && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function createCovenantPdf(input: CovenantInput) {
  const pdf = await PDFDocument.create();
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const page = pdf.addPage([595.28, 841.89]);
  const gold = rgb(0.72, 0.58, 0.32);
  const ink = rgb(0.09, 0.09, 0.11);
  const paper = rgb(0.96, 0.94, 0.89);
  page.drawRectangle({ x: 0, y: 0, width: 595.28, height: 841.89, color: paper });
  page.drawRectangle({ x: 42, y: 42, width: 511, height: 758, borderColor: gold, borderWidth: 1 });
  const sentence = sentences[input.sentence];
  let y = 770;
  const write = (text: string, font: typeof serif, size: number, color = ink, gap = 18) => {
    const safe = text.replace(/[^\x20-\x7E]/g, " ");
    for (const line of wrap(safe, font, size, 450)) {
      page.drawText(line, { x: 68, y, size, font, color });
      y -= gap;
    }
  };
  write("NEXORA  ·  THE COSMIC TRIBUNAL", bold, 11, gold, 16);
  write("EARTH CUSTODIANSHIP COVENANT", bold, 20, ink, 26);
  write("Case No. 001  ·  The Last Audit of Humanity", serif, 12, ink, 22);
  write(`Name: ${input.name || "Unnamed visitor"}`, serif, 12);
  write(`Sentence: ${sentence.name}`, serif, 12);
  write(sentence.summary, serif, 12, ink, 16);
  write(`Date of participation: ${input.participatedAt}`, serif, 11);
  write(`Session: ${input.sessionId}`, serif, 10, ink, 16);
  write(`Evidence records opened in this session: ${input.evidenceOpened}`, serif, 11, ink, 22);
  write("Personal commitments", bold, 14, ink, 20);
  input.commitments.slice(0, 5).forEach((item, index) => {
    write(`${index + 1}. ${item}`, serif, 12, ink, 18);
  });
  y -= 8;
  write(
    "This covenant is a personal record of a fictional judgment. It is not a legal order, a scientific forecast, or a public petition. No sensitive information was required.",
    serif,
    10,
    rgb(0.25, 0.25, 0.28),
    14,
  );
  return pdf.save();
}
