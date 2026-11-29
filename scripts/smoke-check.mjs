const base = process.env.SMOKE_BASE ?? "http://localhost:3456";

const pages = [
  ["/", ["Begin the hearing", "Before time had a name"]],
  ["/trial", ["Galactic Supreme Court", "Aurelion"]],
  ["/evidence", ["Planetary Memory", "Climate"]],
  ["/defence", ["Vexar", "Elian"]],
  ["/time-chamber", ["1990", "Illustrative scenario"]],
  ["/ai-judge", ["Chronos", "another chance"]],
  ["/jury", ["The Redemption Protocol", "The Probation Protocol", "The Final Warning"]],
  ["/verdict", ["invent your sentence", "jury"]],
  ["/about", ["Nexora", "covenant"]],
];

async function text(path) {
  const response = await fetch(base + path);
  const body = await response.text();
  return { status: response.status, body, headers: response.headers };
}

const failures = [];

for (const [path, needles] of pages) {
  const result = await text(path);
  const missing = needles.filter((needle) => !result.body.toLowerCase().includes(needle.toLowerCase()));
  if (result.status !== 200 || missing.length) {
    failures.push(`${path} status=${result.status} missing=${missing.join("|") || "none"}`);
  } else {
    console.log(`ok ${path}`);
  }
}

const missingPage = await text("/does-not-exist");
if (missingPage.status !== 404) failures.push(`/does-not-exist status=${missingPage.status}`);
else console.log("ok 404");

const home = await text("/");
for (const header of ["x-content-type-options", "x-frame-options", "referrer-policy"]) {
  if (!home.headers.get(header)) failures.push(`missing header ${header}`);
}

async function json(path, init) {
  const response = await fetch(base + path, init);
  const raw = await response.text();
  let body = null;
  try {
    body = raw ? JSON.parse(raw) : null;
  } catch {
    body = raw.slice(0, 180);
  }
  return { status: response.status, body };
}

const badQuestion = await json("/api/chronos", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: "{}",
});
if (badQuestion.status !== 400) failures.push(`chronos invalid status=${badQuestion.status}`);
else console.log("ok chronos 400");

const opinion = await json("/api/chronos", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ question: "Does humanity deserve another chance?" }),
});
const mode = opinion.body && typeof opinion.body === "object" ? opinion.body.mode : null;
const sections = ["question", "relevantEvidence", "prosecutionPerspective", "defencePerspective", "analysis", "preliminaryConclusion"];
const missingSections = sections.filter((key) => !opinion.body || opinion.body[key] == null);
if (opinion.status !== 200 || !["live", "demonstration"].includes(mode) || missingSections.length) {
  failures.push(`chronos live status=${opinion.status} mode=${mode} missing=${missingSections.join(",")}`);
} else {
  console.log(`ok chronos mode=${mode}`);
  if (opinion.body?.notice) console.log(String(opinion.body.notice).slice(0, 300));
  if (/AIza|AQ\./.test(JSON.stringify(opinion.body))) failures.push("chronos leaked a key-shaped token");
}

const chronosStatus = await json("/api/chronos");
if (chronosStatus.status !== 200 || typeof chronosStatus.body?.configured !== "boolean") failures.push(`chronos get ${JSON.stringify(chronosStatus.body)}`);
else console.log(`ok chronos get configured=${chronosStatus.body.configured}`);

const voice = await json("/api/voice");
if (voice.status !== 200 || voice.body?.fallback !== "speechSynthesis") failures.push(`voice get ${JSON.stringify(voice.body)}`);
else console.log(`ok voice studio=${voice.body.studio}`);

const voiceBad = await json("/api/voice", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ text: "x", speaker: "chronos" }),
});
if (voice.body?.studio) {
  // Validation must reject before any paid request is made.
  if (voiceBad.status !== 400) failures.push(`voice validation status=${voiceBad.status}`);
  else console.log("ok voice 400");
} else if (voiceBad.status !== 200 || voiceBad.body?.fallback !== "speechSynthesis") {
  failures.push(`voice post fallback status=${voiceBad.status} body=${JSON.stringify(voiceBad.body)}`);
} else console.log("ok voice fallback");

// A live studio request spends paid characters, so it only runs when asked for explicitly.
if (voice.body?.studio && process.env.SMOKE_LIVE_VOICE === "1") {
  const voicePost = await fetch(base + "/api/voice", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: "Evidence received.", speaker: "chronos" }),
  });
  const type = voicePost.headers.get("content-type") ?? "";
  if (voicePost.status !== 200) failures.push(`voice post status=${voicePost.status}`);
  else console.log(`ok voice post type=${type}${type.includes("audio") ? "" : " (fell back to speechSynthesis)"}`);
} else if (voice.body?.studio) {
  console.log("skipped live voice post (set SMOKE_LIVE_VOICE=1 to spend studio characters)");
}

const jury = await json("/api/jury");
if (jury.status !== 200 || typeof jury.body?.verified !== "boolean") failures.push(`jury get ${JSON.stringify(jury.body)}`);
else console.log(`ok jury verified=${jury.body.verified}`);

const badBallot = await json("/api/jury", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ sessionId: "not-a-uuid", sentence: "redemption" }),
});
if (badBallot.status !== 400) failures.push(`jury invalid status=${badBallot.status}`);
else console.log("ok jury 400");

const sessionId = "550e8400-e29b-41d4-a716-446655440000";
const ballot = await json("/api/jury", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ sessionId, sentence: "probation" }),
});
if (ballot.status !== 200) failures.push(`jury post status=${ballot.status} body=${JSON.stringify(ballot.body)}`);
else console.log(`ok jury post verified=${ballot.body?.verified}`);

const covenant = await fetch(base + "/api/covenant", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    name: "Guest <script>",
    sentence: "redemption",
    commitments: ["Remember the witness.", "Repair what can be repaired."],
    sessionId,
    evidenceOpened: 2,
  }),
});
const bytes = new Uint8Array(await covenant.arrayBuffer());
const magic = String.fromCharCode(...bytes.slice(0, 5));
if (covenant.status !== 200 || magic !== "%PDF-") failures.push(`covenant status=${covenant.status} magic=${magic}`);
else console.log(`ok covenant ${bytes.length} bytes`);

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("smoke checks passed");
