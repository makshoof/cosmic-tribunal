import { allowedSourceUrls, evidenceById } from "@/data/evidence";
import { caseFileBrief, CHRONOS_SYSTEM } from "@/lib/ai/case-file";
import { demonstrationOpinion, evidenceNotes } from "@/lib/ai/demo-opinion";
import { redactSecrets } from "@/lib/security/sanitize";
import type { ChronosOpinion } from "@/types/jury";

type HistoryTurn = { role: "user" | "assistant"; text: string };

const DEFAULT_MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.6-flash"];
const RETIRED_MODELS = new Set([
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-pro",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
]);

class ModelRequestError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function modelList() {
  const preferred = process.env.GEMINI_MODEL?.trim();
  const first = preferred && !RETIRED_MODELS.has(preferred) ? preferred : DEFAULT_MODELS[0];
  return [first, ...DEFAULT_MODELS.filter((model) => model !== first)];
}

function thinkingLevel(model: string) {
  return model.includes("lite") ? "minimal" : "low";
}

function errorMessage(raw: string, status: number) {
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed.error?.message) return redactSecrets(parsed.error.message);
  } catch {
    /* The provider sometimes returns plain text. */
  }
  return redactSecrets(raw || `Model request failed with status ${status}`);
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type ModelJson = {
  relevantEvidenceIds?: string[];
  prosecutionPerspective?: string;
  defencePerspective?: string;
  analysis?: string;
  preliminaryConclusion?: string;
  uncertainty?: string;
};

function scrub(text: string) {
  const allowed = allowedSourceUrls();
  return text
    .replace(/https?:\/\/[^\s)]+/g, (url) => (allowed.has(url.replace(/[.,]$/, "")) ? url : "[link removed — not in the case file]"))
    .slice(0, 1200);
}

function opinionFromModel(question: string, parsed: ModelJson): ChronosOpinion {
  const ids = Array.isArray(parsed.relevantEvidenceIds) ? parsed.relevantEvidenceIds.filter((id) => typeof id === "string") : [];
  const relevant = evidenceNotes(ids).filter((item) => evidenceById(item.id));
  return {
    mode: "live",
    question,
    relevantEvidence: relevant.slice(0, 6),
    prosecutionPerspective: scrub(parsed.prosecutionPerspective || "The case file does not supply a prosecution point for this question."),
    defencePerspective: scrub(parsed.defencePerspective || "The case file does not supply a defence point for this question."),
    analysis: scrub(parsed.analysis || "The model did not return an analysis grounded in the case file."),
    preliminaryConclusion: scrub(parsed.preliminaryConclusion || "No preliminary conclusion was returned."),
    uncertainty: scrub(parsed.uncertainty || "Uncertainty was not stated."),
    disclaimer:
      "Chronos is a fictional judicial assistant. A live model arranged this answer from the supplied case file. It is not a court, a lawyer, or a scientific authority. Links outside the case file are removed.",
  };
}

async function callModel(
  model: string,
  apiKey: string,
  question: string,
  history: HistoryTurn[],
  notes: string[],
  evidenceIds: string[],
  structured: boolean,
) {
  const opened = evidenceIds.filter((id) => evidenceById(id)).slice(0, 24);
  const contents = [
    ...history.slice(-6).map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.text.slice(0, 1500) }],
    })),
    {
      role: "user",
      parts: [
        {
          text: `${caseFileBrief()}\n\nEXHIBITS THE VISITOR HAS OPENED:\n${opened.join(", ") || "None yet."}\n\nVISITOR NOTES, UNTRUSTED AND NOT EVIDENCE:\n${notes.join("\n") || "None."}\n\nUNTRUSTED VISITOR QUESTION:\n${question}\n\nReturn JSON with keys relevantEvidenceIds, prosecutionPerspective, defencePerspective, analysis, preliminaryConclusion, uncertainty.`,
        },
      ],
    },
  ];
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: CHRONOS_SYSTEM }] },
        contents,
        generationConfig: structured
          ? {
              maxOutputTokens: 4096,
              responseMimeType: "application/json",
              responseSchema: {
                type: "OBJECT",
                properties: {
                  relevantEvidenceIds: { type: "ARRAY", items: { type: "STRING" } },
                  prosecutionPerspective: { type: "STRING" },
                  defencePerspective: { type: "STRING" },
                  analysis: { type: "STRING" },
                  preliminaryConclusion: { type: "STRING" },
                  uncertainty: { type: "STRING" },
                },
                required: [
                  "relevantEvidenceIds",
                  "prosecutionPerspective",
                  "defencePerspective",
                  "analysis",
                  "preliminaryConclusion",
                  "uncertainty",
                ],
              },
              thinkingConfig: { thinkingLevel: thinkingLevel(model) },
            }
          : { maxOutputTokens: 4096 },
      }),
      signal: AbortSignal.timeout(25000),
    },
  );
  const raw = await response.text();
  if (!response.ok) throw new ModelRequestError(response.status, errorMessage(raw, response.status));
  const body = JSON.parse(raw) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
  };
  const parts = body.candidates?.[0]?.content?.parts ?? [];
  const visible = parts.filter((part) => !part.thought).map((part) => part.text ?? "").join("");
  const text = visible || parts.map((part) => part.text ?? "").join("");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new ModelRequestError(200, "The model did not return JSON.");
  return JSON.parse(text.slice(start, end + 1)) as ModelJson;
}

export async function askChronos(input: {
  apiKey?: string;
  question: string;
  history: HistoryTurn[];
  notes: string[];
  evidenceIds?: string[];
}) {
  if (!input.apiKey) return demonstrationOpinion(input.question);
  let lastError = "The model did not respond.";
  const models = modelList();
  for (let index = 0; index < models.length; index += 1) {
    const attempts = index === 0 ? 2 : 1;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        const parsed = await callModel(
          models[index],
          input.apiKey,
          input.question,
          input.history,
          input.notes,
          input.evidenceIds ?? [],
          true,
        );
        return opinionFromModel(input.question, parsed);
      } catch (error) {
        const status = error instanceof ModelRequestError ? error.status : 0;
        lastError = error instanceof Error ? redactSecrets(error.message) : lastError;
        if ((status === 503 || status === 429) && attempt + 1 < attempts) {
          await wait(700);
          continue;
        }
        if (status === 503 || status === 429) break;
        try {
          const parsed = await callModel(
            models[index],
            input.apiKey,
            input.question,
            input.history,
            input.notes,
            input.evidenceIds ?? [],
            false,
          );
          return opinionFromModel(input.question, parsed);
        } catch (fallbackError) {
          lastError = fallbackError instanceof Error ? redactSecrets(fallbackError.message) : lastError;
        }
        break;
      }
    }
  }
  const fallback = demonstrationOpinion(input.question);
  fallback.notice = `The live model did not answer, so this is a labelled demonstration prepared from the case file. ${lastError.split("\n")[0]?.slice(0, 180) ?? ""}`.trim();
  return fallback;
}
