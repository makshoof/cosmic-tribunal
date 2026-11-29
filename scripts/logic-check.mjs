import { illustrativePressure, pressureDelta, SCENARIO_A } from "../src/engine/timeline-engine.ts";
import { rateLimit, resetRateLimits } from "../src/lib/security/rate-limit.ts";
import { isUuid, sanitizeText } from "../src/lib/security/sanitize.ts";

const pressure = illustrativePressure({ energy: 0, forest: 0, pollution: 0, conservation: 0 });
if (pressure.pressure !== 100) throw new Error(`Expected full pressure, got ${pressure.pressure}`);
const eased = illustrativePressure({ energy: 100, forest: 100, pollution: 100, conservation: 100 });
if (eased.pressure !== 0) throw new Error(`Expected relieved pressure, got ${eased.pressure}`);
const delta = pressureDelta(SCENARIO_A, { energy: 80, forest: 80, pollution: 80, conservation: 80 });
if (delta.right.pressure >= delta.left.pressure) throw new Error("Stronger effort should lower the illustrative index.");
if (!eased.disclaimer.toLowerCase().includes("not a climate model")) throw new Error("Disclaimer missing.");

resetRateLimits();
let last = { ok: true, retryAfter: 0 };
for (let i = 0; i < 4; i += 1) last = rateLimit("test", 3, 1000, 1_000);
if (last.ok) throw new Error("Rate limit should trip on the fourth call.");

if (sanitizeText("<script>alert(1)</script>", 20).includes("<")) throw new Error("Markup was not stripped.");
if (!isUuid("550e8400-e29b-41d4-a716-446655440000")) throw new Error("UUID check failed.");
if (isUuid("not-a-uuid")) throw new Error("UUID check accepted junk.");

console.log("logic checks passed");
