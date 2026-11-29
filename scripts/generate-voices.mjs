/**
 * Pre-generates the fixed dialogue of the hearing as MP3 files with ElevenLabs.
 *
 *   node --import ./scripts/ts-loader.mjs scripts/generate-voices.mjs [--priority 1|2|3] [--only <id>] [--dry-run] [--force]
 *
 * - Reads ELEVENLABS_API_KEY from the environment or .env.local. Never prints it.
 * - Skips lines whose file already exists with an unchanged script (hash in the manifest).
 * - Writes src/data/voice-manifest.json after every success, so partial progress is kept
 *   when the character budget runs out. Re-run later to finish.
 * - The application only plays files listed in the manifest. Everything else falls back
 *   to the browser voice. Nothing is generated at page-load time.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { textHash, voiceLines } from "../src/data/voice-lines.ts";
import { STUDIO_MODEL, studioVoices } from "../src/data/voices.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = path.join(root, "src", "data", "voice-manifest.json");
const audioRoot = path.join(root, "public", "audio", "dialogue");

const args = process.argv.slice(2);
function flag(name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : null;
}
const maxPriority = Number(flag("--priority") ?? 3);
const only = flag("--only");
const dryRun = args.includes("--dry-run");
const force = args.includes("--force");

async function loadEnvKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY;
  const envPath = path.join(root, ".env.local");
  if (!existsSync(envPath)) return "";
  const text = await readFile(envPath, "utf8");
  const line = text.split(/\r?\n/).find((item) => item.startsWith("ELEVENLABS_API_KEY="));
  return line ? line.slice("ELEVENLABS_API_KEY=".length).trim() : "";
}

async function loadManifest() {
  try {
    const parsed = JSON.parse(await readFile(manifestPath, "utf8"));
    return { version: 1, model: STUDIO_MODEL, updatedAt: null, lines: {}, ...parsed };
  } catch {
    return { version: 1, model: STUDIO_MODEL, updatedAt: null, lines: {} };
  }
}

async function saveManifest(manifest) {
  manifest.updatedAt = new Date().toISOString();
  const ordered = Object.fromEntries(Object.entries(manifest.lines).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(manifestPath, `${JSON.stringify({ ...manifest, lines: ordered }, null, 2)}\n`);
}

function describeError(status, body) {
  try {
    const parsed = JSON.parse(body);
    const detail = parsed.detail;
    if (detail && typeof detail === "object") return `${status} ${detail.status ?? ""} ${detail.message ?? ""}`.trim();
    if (typeof detail === "string") return `${status} ${detail}`;
  } catch {
    /* plain text */
  }
  return `${status} ${body.slice(0, 200)}`;
}

async function synthesize(key, line) {
  const voice = studioVoices[line.speakerId];
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voice.voiceId}?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": key, Accept: "audio/mpeg", "Content-Type": "application/json" },
      body: JSON.stringify({ text: line.text, model_id: STUDIO_MODEL, voice_settings: voice.settings }),
      signal: AbortSignal.timeout(60_000),
    },
  );
  if (!response.ok) {
    const body = await response.text();
    const error = new Error(describeError(response.status, body));
    error.status = response.status;
    error.fatal = response.status === 401 || response.status === 402 || /quota|limit|payment/i.test(body);
    throw error;
  }
  return {
    bytes: Buffer.from(await response.arrayBuffer()),
    cost: Number(response.headers.get("character-cost") ?? line.text.length),
  };
}

const key = await loadEnvKey();
const manifest = await loadManifest();
const queue = voiceLines
  .filter((line) => line.priority <= maxPriority)
  .filter((line) => !only || line.id === only)
  .sort((a, b) => a.priority - b.priority);

let generated = 0;
let skipped = 0;
let spent = 0;
const failed = [];

console.log(`Lines in library: ${voiceLines.length}. Candidates at priority <= ${maxPriority}: ${queue.length}.`);

for (const line of queue) {
  const voice = studioVoices[line.speakerId];
  const relative = `/audio/dialogue/${voice.folder}/${line.id}.mp3`;
  const absolute = path.join(audioRoot, voice.folder, `${line.id}.mp3`);
  const hash = textHash(line.text);
  const known = manifest.lines[line.id];
  if (!force && known && known.hash === hash && existsSync(absolute)) {
    skipped += 1;
    continue;
  }
  if (dryRun) {
    console.log(`would generate ${line.id} (${line.speakerId}, ${line.text.length} chars)`);
    continue;
  }
  if (!key) {
    console.error("ELEVENLABS_API_KEY is not set. Nothing was generated. The hearing will use the browser voice.");
    process.exit(2);
  }
  try {
    const result = await synthesize(key, line);
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, result.bytes);
    const size = (await stat(absolute)).size;
    manifest.lines[line.id] = {
      file: relative,
      hash,
      speakerId: line.speakerId,
      voiceId: voice.voiceId,
      characters: line.text.length,
      bytes: size,
      priority: line.priority,
    };
    manifest.model = STUDIO_MODEL;
    await saveManifest(manifest);
    generated += 1;
    spent += result.cost;
    console.log(`ok ${line.id} (${line.speakerId}, ${line.text.length} chars, ${size} bytes)`);
  } catch (error) {
    failed.push(`${line.id}: ${error.message}`);
    console.error(`failed ${line.id}: ${error.message}`);
    if (error.fatal) {
      console.error("Stopping: the voice service refused further requests (budget or permission). Re-run later to continue.");
      break;
    }
    if (error.status === 429) {
      await new Promise((resolve) => setTimeout(resolve, 4000));
    }
  }
}

console.log(`\nGenerated ${generated}, skipped ${skipped} already current, failed ${failed.length}. Characters billed this run: ${spent}.`);
const missing = voiceLines.filter((line) => !manifest.lines[line.id]);
console.log(`Lines without a studio recording: ${missing.length} of ${voiceLines.length}. They use the browser voice.`);
if (missing.length) console.log(missing.map((line) => `  - ${line.id} (${line.speakerId}, priority ${line.priority})`).join("\n"));
process.exit(failed.length && generated === 0 ? 1 : 0);
