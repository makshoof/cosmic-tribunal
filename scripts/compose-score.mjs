/**
 * Composes and renders the opening score of the prologue: an original instrumental piece,
 * synthesized sample by sample in this file. No samples, no recordings, no external service.
 *
 *   npm run score                  render public/audio/score/opening-theme.mp3 (+ .json sidecar)
 *   npm run score -- --analyze     also print loudness per second, stems and the level under each voice line
 *   npm run score -- --pictures    also write a spectrogram and a waveform PNG to the OS temp folder
 *   npm run score -- --wav         keep the uncompressed render in the OS temp folder and print its path
 *
 * The piece is written against the scene clock in src/data/dialogue.ts (scene changes at 14, 40, 62,
 * 88 and 104 seconds). The script refuses to render when those boundaries have moved, because every
 * hit and every silence below is placed on them. Loud statements sit in the gaps between voice lines.
 *
 * Needs ffmpeg on the PATH for the MP3 encode and the loudness measurement. The render is
 * deterministic: the same source always produces the same audio. The five phases and the three
 * reverb rooms each render on their own thread (this file is also its own worker script).
 */
import { spawnSync } from "node:child_process";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const has = (name) => args.includes(name);
const flag = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : null;
};
const outName = flag("--out") ?? "opening-theme";
const scoreDir = path.join(root, "public", "audio", "score");

/* ------------------------------------------------------------------ timeline */

const SR = 44100;
const END = 114;
const N = SR * END;
const TAU = Math.PI * 2;
const CTRL = 32;

/** Scene starts the piece is written against, and the moments placed on them. */
const SCENE_STARTS = [0, 14, 40, 62, 88, 104];
const T = {
  earth: 14,
  cut: 40,
  // Hits land a few hundredths after each picture cut: sound slightly late reads as in sync, early does not.
  strike: 40.08,
  vacuum: 61.76,
  hit: 62.08,
  title: 88.08,
  boom: 104.1,
};

/**
 * When the voices are actually speaking, on the scene clock: each cue's start plus the length of its
 * recorded line. The music is written around these windows; `--analyze` checks them against the files.
 */
const SPOKEN = {
  n1: [2.0, 3.8],
  n2: [5.8, 8.0],
  n3: [9.6, 11.9],
  n4: [16.0, 20.1],
  n5: [23.0, 26.9],
  n6: [30.2, 32.9],
  a1: [44.0, 46.8],
  a2: [53.5, 55.8],
  a3: [68.0, 69.8],
  a4: [74.0, 77.9],
};

function sceneStarts({ INTRO_ENTRY_AT, introSceneAt }) {
  const found = [];
  let last = 0;
  for (let t = 0; t <= INTRO_ENTRY_AT + 2; t += 0.25) {
    const scene = introSceneAt(t);
    if (scene !== last) {
      found.push(t);
      last = scene;
    }
  }
  return found;
}

/* ------------------------------------------------------------------- helpers */

const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const db = (x) => 10 ** (x / 20);
const toDb = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);

function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEMIS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function hz(name) {
  if (typeof name === "number") return name;
  const match = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!match) throw new Error(`Unknown note ${name}`);
  const midi = SEMIS[match[1]] + (match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0) + (Number(match[3]) + 1) * 12;
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Breakpoint curve: [[time, value, shape?], ...]. Shape "s" eases, a number is an exponent. */
function curve(points) {
  const last = points.length - 1;
  return (t) => {
    if (t <= points[0][0]) return points[0][1];
    if (t >= points[last][0]) return points[last][1];
    let i = 1;
    while (points[i][0] < t) i += 1;
    const [t0, v0] = points[i - 1];
    const [t1, v1, shape] = points[i];
    let x = (t - t0) / (t1 - t0);
    if (shape === "s") x = x * x * (3 - 2 * x);
    else if (typeof shape === "number") x **= shape;
    return v0 + (v1 - v0) * x;
  };
}

/** Samples fn(seconds) at control rate into a per-sample table. */
function table(fn, n, t0 = 0) {
  const out = new Float32Array(n);
  let prev = fn(t0);
  for (let b = 0; b < n; b += CTRL) {
    const e = Math.min(n, b + CTRL);
    const next = fn(t0 + e / SR);
    for (let i = b; i < e; i += 1) out[i] = prev + ((next - prev) * (i - b)) / (e - b);
    prev = next;
  }
  return out;
}

class Clip {
  constructor(t0, seconds) {
    this.start = Math.round(t0 * SR);
    this.length = Math.max(1, Math.ceil(seconds * SR));
    this.L = new Float32Array(this.length);
    this.R = new Float32Array(this.length);
  }
}

function pan(p) {
  const a = ((clamp(p, -1, 1) + 1) * Math.PI) / 4;
  return [Math.cos(a), Math.sin(a)];
}

/**
 * How far the written pan positions of the strings and brass are pushed apart. The orchestra is
 * seated wide; anything below about A2 stays near the middle, where bass belongs.
 */
const stageWidth = (f0) => (f0 < 120 ? 0.6 : 1.7);

const span = (notes, tail, key0 = "t0", key1 = "t1") => {
  const from = Math.min(...notes.map((n) => n[key0])) - 0.02;
  const to = Math.max(...notes.map((n) => n[key1] + (typeof tail === "function" ? tail(n) : tail))) + 0.05;
  return [from, to];
};

/* ------------------------------------------------------------------- filters */

function biquad(type, fc, q = Math.SQRT1_2, gainDb = 0) {
  const w = (TAU * fc) / SR;
  const cs = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const A = 10 ** (gainDb / 40);
  let b0;
  let b1;
  let b2;
  let a0;
  let a1;
  let a2;
  if (type === "lp") {
    b0 = (1 - cs) / 2;
    b1 = 1 - cs;
    b2 = b0;
    a0 = 1 + alpha;
    a1 = -2 * cs;
    a2 = 1 - alpha;
  } else if (type === "hp") {
    b0 = (1 + cs) / 2;
    b1 = -(1 + cs);
    b2 = b0;
    a0 = 1 + alpha;
    a1 = -2 * cs;
    a2 = 1 - alpha;
  } else if (type === "bp") {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
    a0 = 1 + alpha;
    a1 = -2 * cs;
    a2 = 1 - alpha;
  } else if (type === "peak") {
    b0 = 1 + alpha * A;
    b1 = -2 * cs;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cs;
    a2 = 1 - alpha / A;
  } else if (type === "ls" || type === "hs") {
    const s = 2 * Math.sqrt(A) * alpha;
    const sign = type === "ls" ? 1 : -1;
    b0 = A * (A + 1 - sign * (A - 1) * cs + s);
    b1 = sign * 2 * A * (A - 1 - sign * (A + 1) * cs);
    b2 = A * (A + 1 - sign * (A - 1) * cs - s);
    a0 = A + 1 + sign * (A - 1) * cs + s;
    a1 = -sign * 2 * (A - 1 + sign * (A + 1) * cs);
    a2 = A + 1 + sign * (A - 1) * cs - s;
  } else {
    throw new Error(`Unknown filter ${type}`);
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

function filt(x, c) {
  let z1 = 0;
  let z2 = 0;
  for (let i = 0; i < x.length; i += 1) {
    const v = x[i];
    const y = c.b0 * v + z1;
    z1 = c.b1 * v - c.a1 * y + z2;
    z2 = c.b2 * v - c.a2 * y;
    x[i] = y;
  }
  return x;
}

/** Zero-delay state-variable filter with a control-rate cutoff. Modes: lp, bp (unity peak), hp. */
function svf(x, cutoffAt, q, mode = "lp", offset = 0) {
  const k = 1 / q;
  let ic1 = 0;
  let ic2 = 0;
  let a1 = 0;
  let a2 = 0;
  let a3 = 0;
  const m = mode === "lp" ? 0 : mode === "bp" ? 1 : 2;
  for (let i = 0; i < x.length; i += 1) {
    if ((i & 15) === 0) {
      const fc = cutoffAt((offset + i) / SR);
      if (fc !== fc) throw new Error(`A filter cutoff curve returned NaN at ${((offset + i) / SR).toFixed(3)} s.`);
      const g = Math.tan((Math.PI * clamp(fc, 12, SR * 0.46)) / SR);
      a1 = 1 / (1 + g * (g + k));
      a2 = g * a1;
      a3 = g * a2;
    }
    const v3 = x[i] - ic2;
    const v1 = a1 * ic1 + a2 * v3;
    const v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    x[i] = m === 0 ? v2 : m === 1 ? k * v1 : x[i] - k * v1 - v2;
  }
  return x;
}

function normalize(x, peak = 1) {
  let max = 0;
  for (let i = 0; i < x.length; i += 1) max = Math.max(max, Math.abs(x[i]));
  if (max > 0) for (let i = 0; i < x.length; i += 1) x[i] *= peak / max;
  return x;
}

/* --------------------------------------------------------------- oscillators */

/** Band-limited sawtooth (PolyBLEP) added into one or two channels with control-rate pitch and level. */
function saw(outL, outR, gl, gr, s0, s1, freqAt, ampAt, phase = 0) {
  const end = Math.min(s1, outL.length);
  for (let b = Math.max(0, s0); b < end; b += CTRL) {
    const e = Math.min(end, b + CTRL);
    const n = e - b;
    const ta = (b - s0) / SR;
    const tb = (e - s0) / SR;
    const fa = freqAt(ta);
    const fb = freqAt(tb);
    const aa = ampAt(ta);
    const ab = ampAt(tb);
    for (let i = 0; i < n; i += 1) {
      const x = i / n;
      const dt = (fa + (fb - fa) * x) / SR;
      phase += dt;
      if (phase >= 1) phase -= 1;
      let v = 2 * phase - 1;
      if (phase < dt) {
        const u = phase / dt;
        v -= u + u - u * u - 1;
      } else if (phase > 1 - dt) {
        const u = (phase - 1) / dt;
        v -= u * u + u + u + 1;
      }
      v *= aa + (ab - aa) * x;
      outL[b + i] += v * gl;
      if (outR) outR[b + i] += v * gr;
    }
  }
  return phase;
}

/** A pitch-dropping sine with an exponential tail: the body of every drum and boom in the piece. */
function addDrum(buf, s0, { f0, f1, bend = 0.03, tau, attack = 0.002, amp = 1, drive = 0, len }) {
  const n = Math.min(buf.length - s0, Math.ceil((len ?? tau * 7) * SR));
  const dB = Math.exp(-1 / (bend * SR));
  const dT = Math.exp(-1 / (tau * SR));
  const dA = Math.exp(-1 / (attack * SR));
  const norm = drive ? Math.tanh(drive) : 1;
  let ph = 0;
  let eb = 1;
  let et = 1;
  let ea = 1;
  for (let i = 0; i < n; i += 1) {
    ph += (TAU * (f1 + (f0 - f1) * eb)) / SR;
    let y = Math.sin(ph) * et * (1 - ea);
    if (drive) y = Math.tanh(y * drive) / norm;
    buf[s0 + i] += y * amp;
    eb *= dB;
    et *= dT;
    ea *= dA;
  }
}

/** A filtered noise burst, normalised so `amp` is its true peak. */
function addBurst(buf, s0, rand, { tau, attack = 0.0006, amp = 1, filters = [], len }) {
  const n = Math.min(buf.length - s0, Math.ceil((len ?? tau * 7) * SR));
  if (n <= 0) return;
  const tmp = new Float32Array(n);
  const dT = Math.exp(-1 / (tau * SR));
  const dA = Math.exp(-1 / (attack * SR));
  let et = 1;
  let ea = 1;
  for (let i = 0; i < n; i += 1) {
    tmp[i] = (rand() * 2 - 1) * et * (1 - ea);
    et *= dT;
    ea *= dA;
  }
  for (const f of filters) filt(tmp, f);
  normalize(tmp);
  for (let i = 0; i < n; i += 1) buf[s0 + i] += tmp[i] * amp;
}

/* --------------------------------------------------------------- instruments */

/**
 * Bowed string section: several detuned saws per note, each with its own vibrato, bow pressure
 * drift and entry time, through a dynamic low-pass and a little body resonance.
 * note: { note, t0, t1, amp, atk, rel, pan, dyn(absT), glide: { to, t0, t1, shape } }
 */
function strings(notes, o = {}) {
  const { voices = 6, detune = 9, spread = 0.5, vibrato = 5, tremolo = 0, seed = 11, lp = 3200, q = 0.62, hp = 0, air = 0.02 } = o;
  const [from, to] = span(notes, (n) => n.rel ?? 1.4);
  const clip = new Clip(from, to - from);
  const rand = prng(seed);
  for (const n of notes) {
    const f0 = hz(n.note);
    const dur = n.t1 - n.t0;
    const atk = n.atk ?? 1;
    const rel = n.rel ?? 1.4;
    const fTo = n.glide ? hz(n.glide.to) : f0;
    const s0 = Math.round((n.t0 - from) * SR);
    const s1 = Math.round((n.t1 + rel - from) * SR);
    for (let v = 0; v < voices; v += 1) {
      const ratio = 2 ** (((rand() * 2 - 1) * detune) / 1200);
      const vibRate = 4.7 + rand() * 1.4;
      const vibPhase = rand() * TAU;
      const vibDepth = vibrato * (0.6 + rand() * 0.8) * 0.00057779;
      const driftRate = 0.11 + rand() * 0.25;
      const driftPhase = rand() * TAU;
      const bowRate = 0.17 + rand() * 0.4;
      const bowPhase = rand() * TAU;
      const tremRate = 10.5 + rand() * 3.5;
      const tremPhase = rand() * TAU;
      const late = rand() * Math.min(0.035, atk * 0.1);
      const [gl, gr] = pan(((n.pan ?? 0) + (voices > 1 ? v / (voices - 1) - 0.5 : 0) * spread) * stageWidth(f0));
      const gain = (n.amp ?? 1) / Math.sqrt(voices);
      const freqAt = (t) => {
        let f = f0;
        if (n.glide) {
          const x = clamp((n.t0 + t - n.glide.t0) / (n.glide.t1 - n.glide.t0), 0, 1);
          f = f0 * (fTo / f0) ** (n.glide.shape ? x ** n.glide.shape : x);
        }
        const vib = clamp((t - 0.25) / 0.9, 0, 1) * vibDepth * Math.sin(TAU * vibRate * t + vibPhase);
        return f * ratio * (1 + vib + 0.0009 * Math.sin(TAU * driftRate * t + driftPhase));
      };
      const ampAt = (t) => {
        const tt = t - late;
        if (tt <= 0) return 0;
        let a = tt < atk ? 0.5 - 0.5 * Math.cos((Math.PI * tt) / atk) : 1;
        if (t > dur) {
          const r = (t - dur) / rel;
          a *= r >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * r);
        }
        a *= 1 + 0.09 * Math.sin(TAU * bowRate * t + bowPhase);
        if (tremolo) a *= 1 - tremolo * (0.5 + 0.5 * Math.sin(TAU * tremRate * t + tremPhase));
        if (n.dyn) a *= n.dyn(n.t0 + t);
        return a * gain;
      };
      saw(clip.L, clip.R, gl, gr, s0, s1, freqAt, ampAt, rand());
    }
  }
  const lpAt = typeof lp === "function" ? lp : () => lp;
  for (const ch of [clip.L, clip.R]) {
    svf(ch, lpAt, q, "lp", clip.start);
    filt(ch, biquad("peak", 290, 1.6, 2.5));
    filt(ch, biquad("peak", 1150, 1.2, -2));
    filt(ch, biquad("peak", 2700, 1.4, 2));
    if (air > 0) {
      // Rosin and air: noise that follows the section's own level.
      const noise = new Float32Array(ch.length);
      const coef = Math.exp(-1 / (0.03 * SR));
      let env = 0;
      for (let i = 0; i < ch.length; i += 1) {
        const a = Math.abs(ch[i]);
        env = a > env ? a : a + (env - a) * coef;
        noise[i] = (rand() * 2 - 1) * env;
      }
      filt(noise, biquad("hp", 2600, 0.7));
      filt(noise, biquad("lp", 7500, 0.7));
      for (let i = 0; i < ch.length; i += 1) ch[i] += noise[i] * air * 4;
    }
    filt(ch, biquad("lp", 9500, 0.7));
    if (hp) filt(ch, biquad("hp", hp, 0.7));
  }
  return clip;
}

/**
 * Brass: saws through a low-pass that opens with the player's level, so loud is bright and soft is round.
 * note: { note, t0, t1, amp, atk, rel, pan, env: [[relT, level], ...], dyn(absT) }
 */
function brass(notes, o = {}) {
  const { voices = 3, detune = 6, spread = 0.22, seed = 23, lo = 2, hi = 8.5, maxHz = 3000, q = 0.8, drive = 1.15 } = o;
  const [from, to] = span(notes, (n) => n.rel ?? 0.45);
  const clip = new Clip(from, to - from);
  const rand = prng(seed);
  const norm = Math.tanh(drive);
  for (const n of notes) {
    const f0 = hz(n.note);
    const dur = n.t1 - n.t0;
    const atk = n.atk ?? 0.11;
    const rel = n.rel ?? 0.45;
    const shape = n.env ? curve(n.env) : null;
    const total = Math.ceil((dur + rel) * SR);
    const level = table((t) => {
      let a = shape ? shape(t) : t < atk ? 0.5 - 0.5 * Math.cos((Math.PI * t) / atk) : 1 - 0.1 * clamp((t - atk) / 2, 0, 1);
      if (t > dur) a *= (1 - clamp((t - dur) / rel, 0, 1)) ** 2;
      return a * (n.dyn ? n.dyn(n.t0 + t) : 1);
    }, total);
    const s0 = Math.round((n.t0 - from) * SR);
    for (let v = 0; v < voices; v += 1) {
      const mono = new Float32Array(total);
      const ratio = 2 ** (((rand() * 2 - 1) * detune) / 1200);
      const wobRate = 4.5 + rand() * 2.5;
      const wobPhase = rand() * TAU;
      const freqAt = (t) => f0 * ratio * (1 - 0.014 * Math.exp(-t / 0.05)) * (1 + 0.0013 * Math.sin(TAU * wobRate * t + wobPhase));
      saw(mono, null, 1, 0, 0, total, freqAt, () => 1, rand());
      svf(mono, (t) => Math.min(maxHz, f0 * (lo + (hi - lo) * level[Math.min(total - 1, (t * SR) | 0)] ** 1.25)), q);
      const [gl, gr] = pan(((n.pan ?? 0) + (voices > 1 ? v / (voices - 1) - 0.5 : 0) * spread) * stageWidth(f0));
      const g = (n.amp ?? 1) / Math.sqrt(voices);
      for (let i = 0; i < total; i += 1) {
        const idx = s0 + i;
        if (idx >= clip.length) break;
        const y = (Math.tanh(mono[i] * level[i] * drive) / norm) * g;
        clip.L[idx] += y * gl;
        clip.R[idx] += y * gr;
      }
    }
  }
  for (const ch of [clip.L, clip.R]) {
    filt(ch, biquad("peak", 460, 1.1, 3));
    filt(ch, biquad("lp", 6000, 0.7));
  }
  return clip;
}

/**
 * Felt piano: inharmonic partials with a two-stage decay, two slightly mistuned strings per note,
 * a soft hammer and the thud of the key. event: { note, t, vel, pan, dur }
 */
function piano(events, o = {}) {
  const { seed = 31, tail = 9, bright = 1 } = o;
  const from = Math.min(...events.map((e) => e.t)) - 0.01;
  const to = Math.max(...events.map((e) => e.t)) + tail;
  const clip = new Clip(from, to - from);
  const rand = prng(seed);
  for (const e of events) {
    const f0 = hz(e.note);
    const vel = e.vel ?? 0.5;
    const s0 = Math.round((e.t - from) * SR);
    const B = 0.00025 * (1 + (f0 / 440) ** 1.2);
    const cut = (700 + 3800 * vel ** 1.5) * bright;
    const base = clamp(7.5 - 2.2 * Math.log2(f0 / 110), 1.8, 11);
    const count = Math.min(36, Math.floor(8000 / f0));
    const len = Math.min(clip.length - s0, Math.ceil(Math.min(tail, base * 2.2) * SR));
    // Low strings would still be ringing when the buffer ends, so the damper comes down before it does.
    const damp = Math.min(e.dur ? Math.round(e.dur * SR) : Infinity, len - Math.round(1.6 * SR));
    const dDamp = Math.exp(-1 / (0.22 * SR));
    for (let k = 1; k <= count; k += 1) {
      const fk = k * f0 * Math.sqrt(1 + B * k * k);
      if (fk > 10000) break;
      const strike = Math.abs(Math.sin((k * Math.PI) / 7.3));
      const ak = ((strike / k ** 1.1) / (1 + (fk / cut) ** 2)) * vel;
      const slow = base / (1 + 0.28 * (k - 1));
      const dSlow = Math.exp(-1 / (slow * SR));
      const dFast = Math.exp(-1 / (slow * 0.16 * SR));
      const dAtk = Math.exp(-1 / (0.0035 * SR));
      const [gl, gr] = pan((e.pan ?? 0) + (k % 2 ? -0.14 : 0.14));
      for (const [cents, weight] of [
        [-0.45, 1],
        [0.5, 0.85],
      ]) {
        const w = (TAU * fk * 2 ** (cents / 1200)) / SR;
        const k2 = 2 * Math.cos(w);
        const ph = rand() * TAU;
        let y1 = Math.sin(ph - w);
        let y2 = Math.sin(ph - 2 * w);
        let eSlow = 1;
        let eFast = 1;
        let eAtk = 1;
        let eDamp = 1;
        const a = ak * weight;
        for (let i = 0; i < len; i += 1) {
          const y = k2 * y1 - y2;
          y2 = y1;
          y1 = y;
          const out = y * a * (0.6 * eFast + 0.4 * eSlow) * (1 - eAtk) * eDamp;
          clip.L[s0 + i] += out * gl;
          clip.R[s0 + i] += out * gr;
          eSlow *= dSlow;
          eFast *= dFast;
          eAtk *= dAtk;
          if (i > damp) eDamp *= dDamp;
        }
      }
    }
    const [gl, gr] = pan(e.pan ?? 0);
    const mono = new Float32Array(Math.ceil(0.5 * SR));
    addBurst(mono, 0, rand, { tau: 0.012, attack: 0.001, amp: 0.05 * vel, filters: [biquad("lp", 1400, 0.7)] });
    addDrum(mono, 0, { f0: 110, f1: 82, bend: 0.02, tau: 0.035, attack: 0.002, amp: 0.045 * vel });
    for (let i = 0; i < mono.length && s0 + i < clip.length; i += 1) {
      clip.L[s0 + i] += mono[i] * gl;
      clip.R[s0 + i] += mono[i] * gr;
    }
  }
  return clip;
}

/**
 * Sustained glass / harmonic tones: near-pure partials with a slow tremor. The pitch is never quite
 * still (it wanders by a hertz or two, without a pattern), which stops a long note from locking into
 * the resonances of the reverb and leaning to one side. The phase between the two channels sways at
 * the tone's `beat` rate, so the image shimmers and nothing cancels when the channels are summed to mono.
 * tone: { note, t0, t1, atk, rel, amp, pan, beat, trem, dyn(absT) }
 */
function glass(tones, o = {}) {
  const { seed = 41, partials = [1, 0.1], vibrato = 0 } = o;
  const [from, to] = span(tones, (n) => n.rel ?? 4);
  const clip = new Clip(from, to - from);
  const rand = prng(seed);
  for (const n of tones) {
    const f = hz(n.note);
    const dur = n.t1 - n.t0;
    const atk = n.atk ?? 3;
    const rel = n.rel ?? 4;
    const total = Math.ceil((dur + rel) * SR);
    const s0 = Math.round((n.t0 - from) * SR);
    const tremRate = 0.15 + rand() * 0.3;
    const tremPhase = rand() * TAU;
    const trem = n.trem ?? 0.35;
    const level = table((t) => {
      let a = t < atk ? 0.5 - 0.5 * Math.cos((Math.PI * t) / atk) : 1;
      if (t > dur) a *= 0.5 + 0.5 * Math.cos(Math.PI * clamp((t - dur) / rel, 0, 1));
      a *= 1 - trem * (0.5 + 0.5 * Math.sin(TAU * tremRate * t + tremPhase));
      return a * (n.amp ?? 1) * (n.dyn ? n.dyn(n.t0 + t) : 1);
    }, total);
    const [bl, br] = pan(n.pan ?? 0).map((g) => g * Math.SQRT2);
    const vibRate = 5 + rand() * 0.8;
    const vibDepth = vibrato * 0.00057779;
    const vibPhase = rand() * TAU;
    // Three slow, unrelated wanders: together they smear the tone over a few hertz, with no steady line left.
    const wander = [
      [0.19, 1.3],
      [0.37, 1.0],
      [0.71, 0.8],
    ].map(([rate, depth]) => ({ w: TAU * rate * (0.8 + rand() * 0.4), depth, phase: rand() * TAU }));
    const pitch = table((t) => {
      let now = f;
      for (const part of wander) now += part.depth * Math.sin(part.w * t + part.phase);
      if (vibDepth) now *= 1 + vibDepth * clamp((t - 0.6) / 1.5, 0, 1) * Math.sin(TAU * vibRate * t + vibPhase);
      return now;
    }, total);
    const swayRate = n.beat ?? 0.7;
    const swayPhase = rand() * TAU;
    const slowRate = 0.07 + rand() * 0.09;
    const slowPhase = rand() * TAU;
    // Half the phase difference between the channels, in radians: at most about three quarters of a radian.
    const lean = table((t) => 0.5 * Math.sin(TAU * swayRate * t + swayPhase) + 0.25 * Math.sin(TAU * slowRate * t + slowPhase), total);
    let p = rand() * TAU;
    for (let i = 0; i < total; i += 1) {
      const idx = s0 + i;
      if (idx >= clip.length) break;
      p += (TAU * pitch[i]) / SR;
      let l = 0;
      let r = 0;
      for (let h = 0; h < partials.length; h += 1) {
        const angle = p * (h + 1);
        l += partials[h] * Math.sin(angle - lean[i]);
        r += partials[h] * Math.sin(angle + lean[i]);
      }
      clip.L[idx] += l * level[i] * bl;
      clip.R[idx] += r * level[i] * br;
    }
  }
  return clip;
}

/** Sub-bass tones: a sine with a little second and third harmonic so small speakers still hear the pitch. */
function sub(notes, o = {}) {
  const { seed = 37, harmonics = [1, 0.3, 0.1], drive = 1.3 } = o;
  const [from, to] = span(notes, (n) => n.rel ?? 1.5);
  const clip = new Clip(from, to - from);
  const rand = prng(seed);
  const norm = Math.tanh(drive);
  for (const n of notes) {
    const f0 = hz(n.note);
    const dur = n.t1 - n.t0;
    const atk = n.atk ?? 1.2;
    const rel = n.rel ?? 1.5;
    const total = Math.ceil((dur + rel) * SR);
    const s0 = Math.round((n.t0 - from) * SR);
    const breathe = 0.05 + rand() * 0.06;
    const phase = rand() * TAU;
    const level = table((t) => {
      let a = t < atk ? 0.5 - 0.5 * Math.cos((Math.PI * t) / atk) : 1;
      if (t > dur) a *= 0.5 + 0.5 * Math.cos(Math.PI * clamp((t - dur) / rel, 0, 1));
      return a * (1 + 0.1 * Math.sin(TAU * breathe * t + phase)) * (n.dyn ? n.dyn(n.t0 + t) : 1) * (n.amp ?? 1);
    }, total);
    const w = (TAU * f0) / SR;
    let p = 0;
    for (let i = 0; i < total; i += 1) {
      const idx = s0 + i;
      if (idx >= clip.length) break;
      p += w;
      let y = 0;
      for (let h = 0; h < harmonics.length; h += 1) y += harmonics[h] * Math.sin(p * (h + 1));
      y = Math.tanh(y * level[i] * drive) / norm;
      clip.L[idx] += y;
      clip.R[idx] += y;
    }
  }
  return clip;
}

/** Shaped noise: rumble, wind and air. `band` sweeps a band-pass, `level` is an absolute-time curve. */
function noiseBed({ t0, t1, color = "white", level, lp, hp, band, width = 0.6, seed = 51 }) {
  const clip = new Clip(t0, t1 - t0);
  const rand = prng(seed);
  const n = clip.length;
  const mid = new Float32Array(n);
  const side = new Float32Array(n);
  for (const target of [mid, side]) {
    let last = 0;
    for (let i = 0; i < n; i += 1) {
      const white = rand() * 2 - 1;
      if (color === "brown") {
        last = (last + 0.02 * white) / 1.02;
        target[i] = last * 3.5;
      } else target[i] = white;
    }
  }
  const gain = table(level, n, t0);
  [clip.L, clip.R].forEach((ch, channel) => {
    const sign = channel === 0 ? 1 : -1;
    for (let i = 0; i < n; i += 1) ch[i] = mid[i] * (1 - width * 0.5) + sign * side[i] * width * 0.5;
    if (band) svf(ch, (t) => band.f(t) * (channel === 0 ? 1 : band.skew ?? 1.07), band.q ?? 2, "bp", clip.start);
    if (lp) {
      filt(ch, biquad("lp", lp, 0.7));
      filt(ch, biquad("lp", lp, 0.7));
    }
    if (hp) filt(ch, biquad("hp", hp, 0.7));
    for (let i = 0; i < n; i += 1) ch[i] *= gain[i];
  });
  return clip;
}

/** Lub-dub. beat: { t, vel } */
function heartbeat(beats) {
  const from = beats[0].t - 0.01;
  const clip = new Clip(from, beats[beats.length - 1].t + 1.2 - from);
  const rand = prng(53);
  const mono = new Float32Array(clip.length);
  for (const b of beats) {
    const s = Math.round((b.t - from) * SR);
    const v = b.vel ?? 0.6;
    addDrum(mono, s, { f0: 98, f1: 47, bend: 0.02, tau: 0.085, attack: 0.003, amp: v, drive: 2.2 });
    addBurst(mono, s, rand, { tau: 0.04, amp: 0.25 * v, filters: [biquad("lp", 170, 0.7)] });
    // A soft thud a few hundred hertz up, so the beat is still there on speakers that have no bass.
    addBurst(mono, s, rand, { tau: 0.028, attack: 0.002, amp: 0.3 * v, filters: [biquad("bp", 310, 1.1)] });
    const d = s + Math.round(0.27 * SR);
    addDrum(mono, d, { f0: 86, f1: 52, bend: 0.018, tau: 0.065, attack: 0.003, amp: v * 0.62, drive: 2.2 });
    addBurst(mono, d, rand, { tau: 0.03, amp: 0.15 * v, filters: [biquad("lp", 190, 0.7)] });
    addBurst(mono, d, rand, { tau: 0.022, attack: 0.002, amp: 0.2 * v, filters: [biquad("bp", 340, 1.1)] });
  }
  clip.L.set(mono);
  clip.R.set(mono);
  return clip;
}

/** Large skin drums. hit: { t, vel, f, pan, size } */
function taiko(hits, o = {}) {
  const { seed = 61 } = o;
  // The body rings for seven time constants, by which point it is 60 dB down.
  const ring = (h) => 0.42 * (h.size ?? 1) * 7 + 0.05;
  const from = Math.min(...hits.map((h) => h.t)) - 0.005;
  const to = Math.max(...hits.map((h) => h.t + ring(h))) + 0.05;
  const clip = new Clip(from, to - from);
  const rand = prng(seed);
  for (const h of hits) {
    const vel = h.vel ?? 0.8;
    const f = (h.f ?? 56) * (1 + (rand() - 0.5) * 0.02);
    const size = h.size ?? 1;
    const hard = vel ** 1.5;
    const mono = new Float32Array(Math.ceil(ring(h) * SR));
    addDrum(mono, 0, { f0: f * (2.1 + 0.9 * hard), f1: f, bend: 0.022, tau: 0.42 * size, attack: 0.0015, amp: 1, drive: 1.6 });
    addDrum(mono, 0, { f0: f * 1.58 * 1.6, f1: f * 1.58, bend: 0.03, tau: 0.16 * size, amp: 0.34 });
    addDrum(mono, 0, { f0: f * 2.3 * 1.3, f1: f * 2.3, bend: 0.02, tau: 0.09 * size, amp: 0.16 });
    // The knock of the stick, the wood of the shell and the slap of the skin: what is left of a big
    // drum on small speakers, so these carry a real share of the hit rather than a trace of it.
    addDrum(mono, 0, { f0: f * 5.4, f1: f * 3.9, bend: 0.012, tau: 0.085 * size, amp: 0.3 + 0.4 * hard });
    addDrum(mono, 0, { f0: f * 9.1, f1: f * 7.3, bend: 0.01, tau: 0.045 * size, amp: 0.12 + 0.22 * hard });
    addBurst(mono, 0, rand, { tau: 0.065, amp: 0.4 + 0.6 * hard, filters: [biquad("bp", 430, 0.8)] });
    addBurst(mono, 0, rand, { tau: 0.016, amp: 0.2 + 0.45 * hard, filters: [biquad("hp", 1800, 0.7), biquad("lp", 6500, 0.7)] });
    const [gl, gr] = pan(h.pan ?? 0);
    const s0 = Math.round((h.t - from) * SR);
    const len = Math.min(mono.length, clip.length - s0);
    for (let i = 0; i < len; i += 1) {
      clip.L[s0 + i] += mono[i] * vel * gl;
      clip.R[s0 + i] += mono[i] * vel * gr;
    }
  }
  return clip;
}

/** Three drums struck almost together. */
const ens = (t, vel) => [
  { t, vel, f: 50, pan: -0.3, size: 1.25 },
  { t: t + 0.007, vel: vel * 0.9, f: 58, pan: 0.28, size: 1.1 },
  { t: t + 0.013, vel: vel * 0.78, f: 69, pan: 0.04, size: 0.95 },
];

/** An accelerating roll on two smaller drums. */
function roll(t0, t1, rate0, rate1, v0, v1) {
  const hits = [];
  let t = t0;
  let i = 0;
  while (t < t1) {
    const x = (t - t0) / (t1 - t0);
    hits.push({ t, vel: v0 + (v1 - v0) * x ** 1.4, f: i % 2 ? 92 : 80, pan: i % 2 ? 0.42 : -0.42, size: 0.55 });
    t += 1 / (rate0 + (rate1 - rate0) * x);
    i += 1;
  }
  return hits;
}

/** The trailer hit: sub drop, boom, punch, crack, struck metal and falling debris. */
function impact(t, o = {}) {
  const { subFrom = 96, subTo = 31, subTau = 1.7, boom = 1, crack = 0.6, metal = 0.5, metalBase = 147, metalTau = 3.2, debris = 0.4, punch = 0.8, seed = 71, len = 7 } = o;
  const clip = new Clip(t, len);
  const rand = prng(seed);
  const mono = new Float32Array(clip.length);
  addDrum(mono, 0, { f0: subFrom, f1: subTo, bend: 0.14, tau: subTau, attack: 0.003, amp: 0.95, drive: 1.8, len: len - 0.05 });
  if (punch) addDrum(mono, 0, { f0: 210, f1: 52, bend: 0.028, tau: 0.11, attack: 0.001, amp: punch });
  addBurst(mono, 0, rand, { tau: 0.55, attack: 0.004, amp: boom, filters: [biquad("lp", 95, 0.7), biquad("lp", 140, 0.7)] });
  if (punch) addBurst(mono, 0, rand, { tau: 0.09, amp: 0.7 * punch, filters: [biquad("bp", 330, 0.7)] });
  for (let i = 0; i < clip.length; i += 1) {
    clip.L[i] = mono[i] * Math.SQRT1_2;
    clip.R[i] = mono[i] * Math.SQRT1_2;
  }
  for (const ch of [clip.L, clip.R]) {
    if (crack) {
      addBurst(ch, 0, rand, { tau: 0.022, amp: 0.5 * crack, filters: [biquad("hp", 1400, 0.7), biquad("lp", 7500, 0.7)] });
      addBurst(ch, 0, rand, { tau: 0.25, attack: 0.002, amp: 0.11 * crack, filters: [biquad("hp", 2500, 0.7), biquad("lp", 9000, 0.7)] });
    }
    if (debris) {
      const n = Math.min(clip.length, Math.ceil(3.2 * SR));
      const tmp = new Float32Array(n);
      for (let i = 0; i < n; i += 1) {
        const s = i / SR;
        tmp[i] = (rand() * 2 - 1) * (1 - Math.exp(-s / 0.03)) * Math.exp(-s / 0.7);
      }
      svf(tmp, (s) => 220 + 3200 * 2 ** (-s * 2.2), 1.3, "bp");
      normalize(tmp);
      for (let i = 0; i < n; i += 1) ch[i] += tmp[i] * 0.16 * debris;
    }
  }
  if (metal) {
    const ratios = [1, 1.47, 2.09, 2.56, 3.21, 3.89, 4.62, 5.43, 6.71, 8.14, 9.6];
    const sheet = new Clip(t, len);
    ratios.forEach((ratio, k) => {
      const f = metalBase * ratio * (1 + (rand() - 0.5) * 0.012);
      if (f > 7000) return;
      const a = (metal * 0.3) / (1 + k * 0.55);
      const tau = metalTau / (1 + 0.42 * k);
      const [gl, gr] = pan((rand() * 2 - 1) * 0.75);
      for (const detune of [0, 0.4 + rand() * 1.1]) {
        const w = (TAU * (f + detune)) / SR;
        const dT = Math.exp(-1 / (tau * SR));
        const dA = Math.exp(-1 / (0.002 * SR));
        let p = rand() * TAU;
        let et = 1;
        let ea = 1;
        for (let i = 0; i < sheet.length; i += 1) {
          p += w;
          const y = Math.sin(p) * a * et * (1 - ea) * 0.6;
          sheet.L[i] += y * gl;
          sheet.R[i] += y * gr;
          et *= dT;
          ea *= dA;
        }
      }
    });
    for (const [ch, out] of [
      [sheet.L, clip.L],
      [sheet.R, clip.R],
    ]) {
      filt(ch, biquad("lp", 5500, 0.7));
      for (let i = 0; i < ch.length; i += 1) out[i] += ch[i];
    }
  }
  return clip;
}

/** Rising filtered noise that stops dead at t1. */
function noiseRiser({ t0, t1, f0 = 300, f1 = 8000, q = 1.1, power = 3, seed = 81 }) {
  const clip = new Clip(t0, t1 - t0);
  const rand = prng(seed);
  const n = clip.length;
  const fade = Math.round(0.012 * SR);
  for (const ch of [clip.L, clip.R]) {
    for (let i = 0; i < n; i += 1) ch[i] = rand() * 2 - 1;
    svf(ch, (s) => f0 * (f1 / f0) ** (clamp(s / (t1 - t0), 0, 1) ** 1.3), q, "bp");
    let wob = rand() * TAU;
    for (let i = 0; i < n; i += 1) {
      const x = i / n;
      wob += (TAU * (3 + 12 * x * x)) / SR;
      ch[i] *= x ** power * (1 - 0.28 * (0.5 + 0.5 * Math.sin(wob))) * (i > n - fade ? (n - i) / fade : 1);
    }
  }
  return clip;
}

/** A struck-metal sound played backwards: swells to t1, then nothing. */
function metalSwell({ t1, len = 1.6, base = 420, seed = 91 }) {
  const clip = new Clip(t1 - len, len);
  const rand = prng(seed);
  const n = clip.length;
  const fade = Math.round(0.006 * SR);
  const ratios = [1, 1.34, 1.71, 2.23, 2.87, 3.41, 4.12, 5.37, 6.2, 7.7, 9.1, 11.3];
  const rise = table((s) => Math.exp((s - len) / (len / 4.5)), n);
  ratios.forEach((ratio, k) => {
    const f = base * ratio * (1 + (rand() - 0.5) * 0.02);
    if (f > 9000) return;
    const [gl, gr] = pan((rand() * 2 - 1) * 0.8);
    const a = 0.3 / (1 + 0.3 * k);
    for (const detune of [0, 0.6 + rand() * 2]) {
      const w = (TAU * (f + detune)) / SR;
      let p = rand() * TAU;
      for (let i = 0; i < n; i += 1) {
        p += w;
        const y = Math.sin(p) * a * rise[i];
        clip.L[i] += y * gl;
        clip.R[i] += y * gr;
      }
    }
  });
  for (const ch of [clip.L, clip.R]) {
    const hiss = new Float32Array(n);
    for (let i = 0; i < n; i += 1) hiss[i] = (rand() * 2 - 1) * rise[i];
    filt(hiss, biquad("hp", 4000, 0.7));
    for (let i = 0; i < n; i += 1) ch[i] = (ch[i] + hiss[i] * 0.25) * (i > n - fade ? (n - i) / fade : 1);
  }
  return clip;
}

/** Plucked low synth pulse. event: { t, note, vel, len }. `cutoff` is an absolute-time curve. */
function pulse(events, o = {}) {
  const { cutoff = () => 400, q = 1.3, seed = 101 } = o;
  const from = Math.min(...events.map((e) => e.t)) - 0.01;
  const to = Math.max(...events.map((e) => e.t + (e.len ?? 0.25))) + 0.3;
  const clip = new Clip(from, to - from);
  const rand = prng(seed);
  const mono = new Float32Array(clip.length);
  for (const e of events) {
    const f = hz(e.note);
    const len = e.len ?? 0.25;
    const s0 = Math.round((e.t - from) * SR);
    const s1 = s0 + Math.ceil((len + 0.25) * SR);
    const tau = len * 0.55;
    const ampAt = (t) => (1 - Math.exp(-t / 0.004)) * Math.exp(-t / tau) * (e.vel ?? 0.7) * 0.6;
    for (const cents of [-7, 6]) saw(mono, null, 1, 0, s0, s1, () => f * 2 ** (cents / 1200), ampAt, rand());
  }
  svf(mono, cutoff, q, "lp", clip.start);
  clip.L.set(mono);
  clip.R.set(mono);
  return clip;
}

/** A clock that should not be in space. tick: { t, vel } */
function ticks(events) {
  const from = events[0].t - 0.005;
  const clip = new Clip(from, events[events.length - 1].t + 0.2 - from);
  const rand = prng(111);
  events.forEach((e, index) => {
    const f = index % 2 ? 1850 : 2350;
    const [gl, gr] = pan(index % 2 ? 0.32 : -0.32);
    const s0 = Math.round((e.t - from) * SR);
    const n = Math.ceil(0.06 * SR);
    for (let i = 0; i < n && s0 + i < clip.length; i += 1) {
      const s = i / SR;
      const y = (Math.sin(TAU * f * s) * Math.exp(-s / 0.006) + (rand() * 2 - 1) * 0.3 * Math.exp(-s / 0.0012)) * (1 - Math.exp(-s / 0.0003)) * (e.vel ?? 0.6);
      clip.L[s0 + i] += y * gl;
      clip.R[s0 + i] += y * gr;
    }
  });
  return clip;
}

/** The red signal: a small bell with a minor second inside it. ping: { t, vel, f } */
function beacon(events, o = {}) {
  const { partials = [1, 1.0595, 1.4983], amps = [1, 0.6, 0.35], taus = [0.3, 0.24, 0.17], base = hz("D6") } = o;
  const from = events[0].t - 0.005;
  const clip = new Clip(from, Math.max(...events.map((e) => e.t)) + 2.2 - from);
  for (const e of events) {
    const s0 = Math.round((e.t - from) * SR);
    const n = Math.ceil(2.1 * SR);
    partials.forEach((ratio, k) => {
      [clip.L, clip.R].forEach((ch, channel) => {
        const f = (e.f ?? base) * ratio + (channel ? 0.8 : 0);
        for (let i = 0; i < n && s0 + i < clip.length; i += 1) {
          const s = i / SR;
          ch[s0 + i] += Math.sin(TAU * f * s) * amps[k] * Math.exp(-s / taus[k]) * (1 - Math.exp(-s / 0.008)) * (e.vel ?? 1) * 0.5;
        }
      });
    });
  }
  return clip;
}

/** Bowed metal: noise through a set of narrow, inharmonic resonances that slowly breathe. */
function scrape({ t0, t1, level, freqs = [437, 911, 1543, 2287, 3391, 4513], q = 30, seed = 121 }) {
  const clip = new Clip(t0, t1 - t0);
  const rand = prng(seed);
  const n = clip.length;
  const gain = table(level, n, t0);
  for (const f of freqs) {
    const band = new Float32Array(n);
    for (let i = 0; i < n; i += 1) band[i] = rand() * 2 - 1;
    const wander = 0.07 + rand() * 0.2;
    const phase = rand() * TAU;
    svf(band, (s) => f * (1 + 0.015 * Math.sin(TAU * wander * s + phase)), q, "bp");
    normalize(band, 0.5);
    const lfo = 0.1 + rand() * 0.35;
    const lfoPhase = rand() * TAU;
    const [gl, gr] = pan((rand() * 2 - 1) * 0.8);
    for (let i = 0; i < n; i += 1) {
      const y = band[i] * gain[i] * (0.55 + 0.45 * Math.sin(TAU * lfo * (i / SR) + lfoPhase));
      clip.L[i] += y * gl;
      clip.R[i] += y * gr;
    }
  }
  return clip;
}

/* ---------------------------------------------------------------- reverb */

const plans = new Map();
function plan(n) {
  let p = plans.get(n);
  if (p) return p;
  const bits = Math.log2(n);
  const rev = new Uint32Array(n);
  for (let i = 0; i < n; i += 1) {
    let r = 0;
    for (let b = 0; b < bits; b += 1) r |= ((i >>> b) & 1) << (bits - 1 - b);
    rev[i] = r >>> 0;
  }
  const cos = new Float64Array(n / 2);
  const sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i += 1) {
    cos[i] = Math.cos((TAU * i) / n);
    sin[i] = Math.sin((TAU * i) / n);
  }
  p = { rev, cos, sin };
  plans.set(n, p);
  return p;
}

function fft(re, im, inverse = false) {
  const n = re.length;
  const { rev, cos, sin } = plan(n);
  for (let i = 0; i < n; i += 1) {
    const j = rev[i];
    if (j > i) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const step = n / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0, idx = 0; k < half; k += 1, idx += step) {
        const wr = cos[idx];
        const wi = inverse ? sin[idx] : -sin[idx];
        const a = start + k;
        const b = a + half;
        const xr = re[b] * wr - im[b] * wi;
        const xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
      }
    }
  }
  if (inverse) {
    const s = 1 / n;
    for (let i = 0; i < n; i += 1) {
      re[i] *= s;
      im[i] *= s;
    }
  }
}

/** Returns a function that convolves any signal with the impulse response `h` (block overlap-add). */
function convolver(h) {
  const m = h.length;
  let size = 1;
  while (size < 2 * m) size <<= 1;
  const block = size - m + 1;
  const hr = new Float64Array(size);
  const hi = new Float64Array(size);
  hr.set(h);
  fft(hr, hi);
  const xr = new Float64Array(size);
  const xi = new Float64Array(size);
  return (x) => {
    const out = new Float32Array(x.length + m - 1);
    for (let pos = 0; pos < x.length; pos += block) {
      const len = Math.min(block, x.length - pos);
      let silent = true;
      for (let i = 0; i < len; i += 1) {
        if (x[pos + i] !== 0) {
          silent = false;
          break;
        }
      }
      if (silent) continue;
      xr.fill(0);
      xi.fill(0);
      for (let i = 0; i < len; i += 1) xr[i] = x[pos + i];
      fft(xr, xi);
      for (let i = 0; i < size; i += 1) {
        const a = xr[i];
        const b = xi[i];
        xr[i] = a * hr[i] - b * hi[i];
        xi[i] = a * hi[i] + b * hr[i];
      }
      fft(xr, xi, true);
      const end = Math.min(len + m - 1, out.length - pos);
      for (let i = 0; i < end; i += 1) out[pos + i] += xr[i];
    }
    return out;
  };
}

/**
 * A room made of decaying noise: each frequency band has its own reverberation time and the two
 * channels are independent. The response is scaled to unit gain across `ref`, the range the room's
 * instruments live in, so a send of 0.5 returns a sustained sound 6 dB under itself in every room.
 */
function makeRoom({ seconds, predelay, attack, bands, seed, ref }) {
  const n = Math.ceil(seconds * SR);
  const pd = Math.round(predelay * SR);
  const rand = prng(seed);
  const make = () => {
    const ir = new Float32Array(n);
    for (const band of bands) {
      const noise = new Float32Array(n - pd);
      for (let i = 0; i < noise.length; i += 1) noise[i] = rand() * 2 - 1;
      if (band.lo > 0) filt(noise, biquad("hp", band.lo));
      if (band.hi < SR / 2) filt(noise, biquad("lp", band.hi));
      const dT = Math.exp(-6.9078 / (band.rt * SR));
      const dA = Math.exp(-1 / (attack * SR));
      let et = 1;
      let ea = 1;
      for (let i = 0; i < noise.length; i += 1) {
        ir[pd + i] += noise[i] * et * (1 - ea) * band.gain;
        et *= dT;
        ea *= dA;
      }
    }
    const fade = Math.round(n * 0.08);
    for (let i = n - fade; i < n; i += 1) ir[i] *= (n - i) / fade;
    return ir;
  };
  const L = make();
  const R = make();
  const size = 2 ** Math.ceil(Math.log2(n));
  const k0 = Math.round((ref[0] * size) / SR);
  const k1 = Math.round((ref[1] * size) / SR);
  let power = 0;
  for (const ir of [L, R]) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    re.set(ir);
    fft(re, im);
    for (let k = k0; k < k1; k += 1) power += re[k] * re[k] + im[k] * im[k];
  }
  const scale = 1 / Math.sqrt(power / (2 * (k1 - k0)));
  for (let i = 0; i < n; i += 1) {
    L[i] *= scale;
    R[i] *= scale;
  }
  return { L: convolver(L), R: convolver(R) };
}

const ROOMS = {
  // A large hall for strings, brass and piano.
  hall: {
    seconds: 6.5,
    predelay: 0.032,
    attack: 0.014,
    seed: 201,
    returnHp: 110,
    ref: [200, 2000],
    bands: [
      { lo: 0, hi: 160, rt: 5.0, gain: 0.7 },
      { lo: 160, hi: 600, rt: 5.6, gain: 1 },
      { lo: 600, hi: 2400, rt: 4.8, gain: 0.9 },
      { lo: 2400, hi: 7000, rt: 3.0, gain: 0.55 },
      { lo: 7000, hi: SR, rt: 1.5, gain: 0.3 },
    ],
  },
  // A darker, heavier room for drums and impacts: the low end rings longest.
  dark: {
    seconds: 4.6,
    predelay: 0.018,
    attack: 0.008,
    seed: 202,
    returnHp: 38,
    ref: [50, 500],
    bands: [
      { lo: 0, hi: 120, rt: 4.0, gain: 1 },
      { lo: 120, hi: 500, rt: 3.5, gain: 1 },
      { lo: 500, hi: 2000, rt: 2.5, gain: 0.7 },
      { lo: 2000, hi: 6000, rt: 1.5, gain: 0.35 },
      { lo: 6000, hi: SR, rt: 0.8, gain: 0.15 },
    ],
  },
  // A very long, thin wash for the things that should sound far away.
  space: {
    seconds: 11,
    predelay: 0.055,
    attack: 0.03,
    seed: 203,
    returnHp: 180,
    ref: [300, 3000],
    bands: [
      { lo: 0, hi: 200, rt: 6, gain: 0.3 },
      { lo: 200, hi: 800, rt: 10, gain: 0.8 },
      { lo: 800, hi: 3000, rt: 10.5, gain: 1 },
      { lo: 3000, hi: 8000, rt: 7, gain: 0.7 },
      { lo: 8000, hi: SR, rt: 3.5, gain: 0.4 },
    ],
  },
};

/* ------------------------------------------------------------------- mixer */

const mix = isMainThread || workerData.job === "phase" ? { L: new Float32Array(N), R: new Float32Array(N) } : null;
const stems = {};

/**
 * The piece is cut twice: the Earth music is choked at the interruption, and everything is pulled
 * into a vacuum before the court appears. Each section has its own reverb sends so the tails can be
 * choked with it.
 */
const SECTIONS = {
  A: { from: 0, to: T.cut + 0.02, cut: [T.cut - 0.015, T.cut + 0.012], wetCut: [T.cut, T.cut + 0.5] },
  B: { from: T.cut, to: T.vacuum + 0.03, cut: [T.vacuum - 0.04, T.vacuum], wetCut: [T.vacuum - 0.04, T.vacuum + 0.02] },
  C: { from: T.vacuum + 0.1, to: END, cut: null, wetCut: null },
};
for (const section of Object.values(SECTIONS)) {
  section.i0 = Math.round(section.from * SR);
  section.len = Math.round((section.to - section.from) * SR);
  section.sends = {};
}

/** The send bus of one room in one section, created the first time something is sent to it. */
function sendOf(section, room) {
  return (section.sends[room] ??= { L: new Float32Array(section.len), R: new Float32Array(section.len) });
}

/** Trims in dB for balancing whole families, whole phases and the whole piece without touching the arrangement. */
const TRIM = { strings: 0, brass: 0, piano: 0, perc: -1, impact: 0, sub: 0, pulse: 0, atmos: 0, fx: 0 };
const PHASE_TRIM = [0, 0, 0, 0, 0];
const MASTER_TRIM = -1;
let phaseTrim = 0;

function place(clip, { section, group, gain = 1, hall = 0, dark = 0, space = 0 }) {
  const sec = SECTIONS[section];
  const cut0 = sec.cut ? Math.round(sec.cut[0] * SR) : Infinity;
  const cut1 = sec.cut ? Math.round(sec.cut[1] * SR) : Infinity;
  const level = gain * db((TRIM[group] ?? 0) + phaseTrim + MASTER_TRIM);
  const energy = (stems[group] ??= new Float64Array(END));
  const sh = hall ? sendOf(sec, "hall") : null;
  const sd = dark ? sendOf(sec, "dark") : null;
  const ss = space ? sendOf(sec, "space") : null;
  for (let i = 0; i < clip.length; i += 1) {
    const idx = clip.start + i;
    if (idx < 0) continue;
    if (idx >= N || idx >= cut1) break;
    const g = idx > cut0 ? level * (1 - (idx - cut0) / (cut1 - cut0)) : level;
    const l = clip.L[i] * g;
    const r = clip.R[i] * g;
    // NaN or Infinity anywhere would silence the whole render, so name the culprit instead.
    if (l - l !== 0 || r - r !== 0) throw new Error(`Non-finite sample in a "${group}" clip at ${(idx / SR).toFixed(3)} s.`);
    mix.L[idx] += l;
    mix.R[idx] += r;
    const j = idx - sec.i0;
    if (j >= 0 && j < sec.len) {
      if (hall) {
        sh.L[j] += l * hall;
        sh.R[j] += r * hall;
      }
      if (dark) {
        sd.L[j] += l * dark;
        sd.R[j] += r * dark;
      }
      if (space) {
        ss.L[j] += l * space;
        ss.R[j] += r * space;
      }
    }
    energy[(idx / SR) | 0] += l * l + r * r;
  }
}

const RETURN_FOLD = 0.16;
const RETURN_FOLD_NORM = 1 / Math.sqrt(1 + RETURN_FOLD * RETURN_FOLD);

/** One room's return for every section that sent to it: [{ section, L, R }]. Runs on its own thread. */
function renderRoom(roomName, sends) {
  const spec = ROOMS[roomName];
  const room = makeRoom(spec);
  return sends.map((send) => {
    const len = send.L.length;
    const inL = new Float32Array(len);
    const inR = new Float32Array(len);
    for (let i = 0; i < len; i += 1) {
      inL[i] = 0.8 * send.L[i] + 0.2 * send.R[i];
      inR[i] = 0.8 * send.R[i] + 0.2 * send.L[i];
    }
    const L = filt(room.L(inL), biquad("hp", spec.returnHp));
    const R = filt(room.R(inR), biquad("hp", spec.returnHp));
    // The two returns are unrelated. A little of each is folded into the other, so that the wash is
    // still wide after the master widens it, but never wider on the sides than it is in the middle.
    for (let i = 0; i < L.length; i += 1) {
      const l = L[i];
      L[i] = (l + RETURN_FOLD * R[i]) * RETURN_FOLD_NORM;
      R[i] = (R[i] + RETURN_FOLD * l) * RETURN_FOLD_NORM;
    }
    return { section: send.section, L, R };
  });
}

/** Adds a room's return to the mix, choking its tail where the section is cut. */
function addWet(wet) {
  const section = SECTIONS[wet.section];
  const energy = (stems.reverb ??= new Float64Array(END));
  const cut0 = section.wetCut ? Math.round(section.wetCut[0] * SR) : Infinity;
  const cut1 = section.wetCut ? Math.round(section.wetCut[1] * SR) : Infinity;
  [wet.L, wet.R].forEach((ch, channel) => {
    const out = channel === 0 ? mix.L : mix.R;
    for (let i = 0; i < ch.length; i += 1) {
      const idx = section.i0 + i;
      if (idx >= N || idx >= cut1) break;
      let y = ch[i];
      if (idx > cut0) {
        const x = 1 - (idx - cut0) / (cut1 - cut0);
        y *= x * x;
      }
      out[idx] += y;
      energy[(idx / SR) | 0] += y * y;
    }
  });
}

/* ------------------------------------------------------------ the composition */

/*
 * D minor. One idea runs through the whole piece: a rising fifth, a sigh from the flat sixth, and
 * a last note that does not come home.
 *
 *   question   D . . A | Bb . A F | G . . A | E . . .
 *   answer     D . . A | C  . Bb A | F . E . | (E, held, unresolved)
 *
 * The piano spells the first four notes one at a time in the dark, a horn sings the question over
 * the Earth, low brass states it before the court, and the full orchestra gives the answer under
 * the title, ending on the second degree over an open fifth: a question nobody has answered yet.
 */

/** PHASE 1 · 0–14 s · The unknown universe. Almost nothing, and something waking under it. */
function unknownUniverse() {
  const S = "A";
  place(
    sub([
      {
        note: "D1",
        t0: 0.3,
        t1: 30,
        atk: 6,
        rel: 3,
        dyn: curve([
          [0, 0.55],
          [9, 0.7],
          [13.9, 1.3, "s"],
          [17, 0.7, "s"],
          [25, 0.6],
          [30, 0.4],
        ]),
      },
    ]),
    { section: S, group: "sub", gain: db(-21) },
  );
  // The same drone an octave and more higher, barely there: what small speakers hear of it.
  place(
    strings(
      [
        { note: "D2", t0: 3, t1: 14.6, atk: 6, rel: 2.5, pan: -0.2 },
        { note: "A2", t0: 6.5, t1: 14.6, atk: 5, rel: 2.5, pan: 0.25, amp: 0.7 },
      ],
      { voices: 4, detune: 7, spread: 0.3, vibrato: 1.5, lp: (t) => 260 + 16 * t, air: 0, seed: 10 },
    ),
    { section: S, group: "strings", gain: db(-29), hall: 0.4, space: 0.3 },
  );
  place(
    noiseBed({
      t0: 0,
      t1: T.cut + 0.05,
      color: "brown",
      lp: 120,
      width: 0.45,
      seed: 3,
      level: curve([
        [0, 0],
        [3.5, 0.55, "s"],
        [12, 0.8],
        [14, 1, "s"],
        [17, 0.6],
        [34, 0.55],
        [39.9, 0.9],
      ]),
    }),
    { section: S, group: "atmos", gain: db(-21), dark: 0.2 },
  );
  place(
    noiseBed({
      t0: 0.5,
      t1: T.cut + 0.05,
      band: { f: (t) => 620 * 2 ** (0.9 * Math.sin(t * 0.21) + 0.4 * Math.sin(t * 0.083 + 1)), q: 2.2 },
      width: 0.7,
      seed: 5,
      level: curve([
        [0.5, 0],
        [5, 0.5, "s"],
        [13, 1],
        [15.5, 0.35, "s"],
        [33, 0.25],
        [39.9, 0.8, 2],
      ]),
    }),
    { section: S, group: "atmos", gain: db(-31), space: 0.8 },
  );
  place(
    glass([
      { note: "A6", t0: 1.6, t1: 15, atk: 3.5, rel: 5, pan: -0.4, beat: 0.6 },
      { note: "E7", t0: 5.2, t1: 14, atk: 3, rel: 4.5, amp: 0.6, pan: 0.45, beat: 0.9 },
      { note: "D7", t0: 8.8, t1: 16, atk: 3, rel: 5, amp: 0.7, pan: 0.1, beat: 0.5 },
    ]),
    { section: S, group: "atmos", gain: db(-31), space: 1.2, hall: 0.4 },
  );
  // Far-off points of light.
  const rand = prng(7);
  const stars = [];
  for (let t = 2.4; t < 13; t += 1.1 + rand() * 1.9) stars.push({ t, vel: 0.35 + rand() * 0.5, f: 2600 + rand() * 3400 });
  place(beacon(stars, { partials: [1, 2.76], amps: [1, 0.2], taus: [0.09, 0.04] }), { section: S, group: "atmos", gain: db(-29), space: 1.4 });
  // The first four notes of the question, one at a time, answering each line of the narrator.
  place(
    piano([
      { note: "D4", t: 1.0, vel: 0.36, pan: -0.1 },
      { note: "A4", t: 4.45, vel: 0.4, pan: 0.1 },
      { note: "Bb4", t: 8.45, vel: 0.44, pan: 0.05 },
      { note: "A4", t: 12.25, vel: 0.38, pan: 0.1 },
      { note: "D3", t: 12.3, vel: 0.36, pan: -0.15 },
    ]),
    { section: S, group: "piano", gain: db(-9), hall: 0.6, space: 0.55 },
  );
  // Something ancient draws breath.
  place(
    brass(
      [
        { note: "D2", t0: 11.4, t1: 14.1, env: [[0, 0], [2.7, 0.55, 2]], rel: 1.5, pan: -0.1 },
        { note: "A2", t0: 12.0, t1: 14.1, env: [[0, 0], [2.1, 0.5, 2]], rel: 1.4, pan: 0.15 },
      ],
      { lo: 1.5, hi: 4, maxHz: 900, seed: 24 },
    ),
    { section: S, group: "brass", gain: db(-14), hall: 0.5 },
  );
}

/** PHASE 2 · 14–40 s · The Earth reveal. Beautiful, with a pulse under it that is getting faster. */
function earthReveal() {
  const S = "A";
  // The swell is held back until the narrator has finished ("...arose humanity." ends at 32.9 s).
  const dyn = curve([
    [10, 0.16],
    [14, 0.3, "s"],
    [20, 0.4],
    [26, 0.45],
    [30, 0.4],
    [33, 0.44],
    [36, 0.72],
    [38, 0.92],
    [40, 1.08],
  ]);
  // The two singing lines lean back a little further while "And upon it... arose humanity." is spoken.
  const under = curve([
    [29.8, 1],
    [30.4, 0.76, "s"],
    [32.6, 0.76],
    [33.3, 1, "s"],
  ]);
  const sung = (t) => dyn(t) * under(t);
  const bright = (t) => 1300 + 2700 * dyn(t);
  // i · VI6 · III64 · iv7 · V7b9: the last chord never resolves.
  const violins = { atk: 0.9, rel: 0.9, pan: -0.32, dyn: sung };
  place(
    strings(
      [
        { note: "F5", t0: 14.5, t1: 18, ...violins, atk: 2.2 },
        { note: "E5", t0: 18, t1: 20, ...violins },
        { note: "D5", t0: 20, t1: 23, ...violins },
        { note: "F5", t0: 23, t1: 26, ...violins },
        { note: "A5", t0: 26, t1: 29, ...violins },
        { note: "G5", t0: 29, t1: 32, ...violins },
        { note: "F5", t0: 32, t1: 34, ...violins },
        { note: "G5", t0: 34, t1: 36, ...violins },
        { note: "Bb5", t0: 36, t1: 38, ...violins },
        { note: "A5", t0: 38, t1: 39, ...violins, atk: 0.5 },
        { note: "Bb5", t0: 39, t1: 40.2, ...violins, atk: 0.5 },
      ],
      { voices: 7, detune: 11, spread: 0.45, lp: (t) => bright(t) + 500, seed: 12 },
    ),
    { section: S, group: "strings", gain: db(-19), hall: 0.5, space: 0.12 },
  );
  const inner = (names, t0, t1) => names.map((note, i) => ({ note, t0: t0 - 0.2, t1, atk: 1.3, rel: 1.1, pan: -0.18 + i * 0.1, dyn, amp: 0.8 }));
  place(
    strings(
      [
        ...inner(["A3", "D4", "F4", "A4"], 14.2, 20).map((n) => ({ ...n, atk: 2.4 })),
        ...inner(["Bb3", "D4", "F4", "A4"], 20, 26),
        ...inner(["A3", "C4", "F4", "G4", "C5"], 26, 32),
        ...inner(["Bb3", "D4", "F4", "G4"], 32, 38),
        ...inner(["A3", "C#4", "E4", "G4", "Bb4"], 38, 40.2).map((n) => ({ ...n, atk: 0.7 })),
      ],
      { voices: 5, detune: 9, spread: 0.3, lp: bright, seed: 13 },
    ),
    { section: S, group: "strings", gain: db(-22.5), hall: 0.5 },
  );
  const low = (names, t0, t1, extra = {}) => names.map((note) => ({ note, t0: t0 - 0.2, t1, atk: 1.4, rel: 1.3, pan: 0.42, dyn, ...extra }));
  place(
    strings(
      [
        ...low(["D3", "A2"], 11.6, 20, { atk: 3 }),
        ...low(["D3", "F3"], 20, 26),
        ...low(["C3", "F3"], 26, 32),
        ...low(["G2", "D3"], 32, 38),
        ...low(["A2", "E3"], 38, 40.2, { atk: 0.7 }),
      ],
      { voices: 5, detune: 7, spread: 0.25, vibrato: 4, lp: (t) => bright(t) * 0.7, seed: 14 },
    ),
    { section: S, group: "strings", gain: db(-21), hall: 0.4 },
  );
  const roots = [
    { note: "D2", t0: 10.6, t1: 26, atk: 3.6 },
    { note: "C2", t0: 25.8, t1: 32 },
    { note: "G1", t0: 31.8, t1: 38 },
    { note: "A1", t0: 37.8, t1: 40.2, atk: 0.6 },
  ];
  place(strings(roots.map((n) => ({ atk: 1.2, rel: 1.2, dyn, ...n })), { voices: 4, detune: 6, spread: 0.12, vibrato: 2, lp: (t) => 420 + 700 * dyn(t), seed: 15, air: 0 }), {
    section: S,
    group: "strings",
    gain: db(-19),
    hall: 0.25,
  });
  place(sub(roots.slice(1).map((n) => ({ atk: 0.9, rel: 1, dyn, ...n }))), { section: S, group: "sub", gain: db(-23.5) });

  // The reveal itself: a soft low bloom, not a hit.
  place(taiko([{ t: 14.0, vel: 0.42, f: 41, size: 1.7 }]), { section: S, group: "perc", gain: db(-12), dark: 0.6 });
  place(piano([{ note: "D2", t: 14.02, vel: 0.4 }, { note: "A5", t: 14.05, vel: 0.3, pan: 0.2 }]), { section: S, group: "piano", gain: db(-11), hall: 0.6, space: 0.4 });
  place(glass([{ note: "A6", t0: 15, t1: 33, atk: 4, rel: 5, amp: 0.6, pan: 0.3, beat: 0.5 }]), { section: S, group: "atmos", gain: db(-34), space: 1.2 });

  // Warm brass under the last two chords, and a horn singing the question.
  const pad = (names, t0, t1, amp) => names.map((note, i) => ({ note, t0, t1, atk: 1.2, rel: 0.9, amp, pan: -0.15 + i * 0.15, dyn }));
  place(
    brass([...pad(["F3", "A3", "C4"], 26, 32, 0.8), ...pad(["G3", "Bb3", "D4"], 32, 38, 0.95), ...pad(["A3", "C#4", "E4"], 38, 40.2, 1.1)], {
      lo: 1.6,
      hi: 4.2,
      maxHz: 1300,
      seed: 25,
    }),
    { section: S, group: "brass", gain: db(-22), hall: 0.5 },
  );
  // The horn sits just right of centre, across from the violins: when the two melodies lean back
  // under the narrator, they leave both sides of the picture together.
  const horn = { atk: 0.35, rel: 0.6, pan: 0.1, dyn: sung };
  place(
    brass(
      [
        { note: "D4", t0: 26.4, t1: 29, ...horn, atk: 0.7 },
        { note: "A4", t0: 29, t1: 31.8, ...horn },
        { note: "Bb4", t0: 32, t1: 34.4, ...horn },
        { note: "A4", t0: 34.4, t1: 36, ...horn },
        { note: "F4", t0: 36, t1: 37.9, ...horn },
        { note: "E4", t0: 38, t1: 40.2, ...horn },
      ],
      { voices: 2, detune: 4, lo: 1.8, hi: 5, maxHz: 1900, seed: 26 },
    ),
    { section: S, group: "brass", gain: db(-17.5), hall: 0.55, space: 0.1 },
  );

  // Deep pulses on the roots, and a heartbeat that starts at rest and does not stay there.
  const pulses = [];
  for (let t = 20; t < 40; t += 2) pulses.push({ t, note: t < 26 ? "D2" : t < 32 ? "C2" : t < 38 ? "G1" : "A1", vel: 0.45 + 0.55 * dyn(t), len: 0.9 });
  pulses.push({ t: 39, note: "A1", vel: 1, len: 0.6 });
  place(pulse(pulses, { cutoff: (t) => 170 + 260 * dyn(t), q: 1.1 }), { section: S, group: "pulse", gain: db(-13), dark: 0.25 });
  const beats = [];
  let t = 17;
  while (t < 39.6) {
    beats.push({ t, vel: 0.25 + 0.75 * clamp((t - 17) / 22, 0, 1) ** 1.2 });
    t += t < 34 ? 1 : Math.max(0.52, 1 - (t - 34) * 0.085);
  }
  place(heartbeat(beats), { section: S, group: "perc", gain: db(-14.5), dark: 0.18 });

  // The danger: two high notes a semitone apart, and a breath drawn before the cut.
  place(
    glass([
      { note: "A6", t0: 33, t1: 40.2, atk: 5, rel: 0.3, pan: -0.5, beat: 1.4, trem: 0.2 },
      { note: "Bb6", t0: 35, t1: 40.2, atk: 4.5, rel: 0.3, amp: 0.8, pan: 0.5, beat: 1.9, trem: 0.2 },
    ]),
    { section: S, group: "atmos", gain: db(-31), space: 0.8 },
  );
  place(metalSwell({ t1: T.cut - 0.01, len: 1.8, base: 380, seed: 92 }), { section: S, group: "fx", gain: db(-22), hall: 0.3 });
}

/** PHASE 3 · 40–62 s · The warning. The music is cut off, and what replaces it is counting down. */
function theWarning() {
  const S = "B";
  // 40.08 — the interruption: everything stops, one strike, and the room it leaves behind.
  place(impact(T.strike, { subFrom: 92, subTo: 34, subTau: 1.3, crack: 1, metal: 1.3, metalBase: 185, metalTau: 2.6, debris: 0.6, seed: 72 }), {
    section: S,
    group: "impact",
    gain: db(-9.5),
    dark: 0.5,
    space: 0.25,
  });
  place(taiko(ens(T.strike, 0.95)), { section: S, group: "perc", gain: db(-10), dark: 0.55 });
  // The brass carries the blow where the drums cannot: an open fifth with a flat ninth inside it, over two octaves.
  place(
    brass(
      [
        { note: "D2", t0: T.strike, t1: T.strike + 0.35, atk: 0.02, rel: 1.9, pan: -0.2 },
        { note: "A2", t0: T.strike, t1: T.strike + 0.35, atk: 0.02, rel: 1.7, pan: 0.2, amp: 0.8 },
        { note: "Eb3", t0: T.strike, t1: T.strike + 0.35, atk: 0.02, rel: 1.5, amp: 0.7 },
        { note: "D3", t0: T.strike, t1: T.strike + 0.35, atk: 0.02, rel: 1.4, pan: 0.12, amp: 0.7 },
        { note: "A3", t0: T.strike, t1: T.strike + 0.35, atk: 0.02, rel: 1.2, pan: -0.12, amp: 0.55 },
      ],
      { lo: 2, hi: 7, maxHz: 2500, seed: 27 },
    ),
    { section: S, group: "brass", gain: db(-11.5), hall: 0.45, dark: 0.3 },
  );
  // Near-silence: thin air, and the red signal pulsing in time with the ring on screen.
  place(
    glass([
      { note: "D6", t0: 40.7, t1: 46.5, atk: 1.6, rel: 2.5, pan: -0.3, beat: 1.3 },
      { note: "Eb6", t0: 41.2, t1: 46.5, atk: 2, rel: 2.5, amp: 0.8, pan: 0.3, beat: 0.8 },
    ]),
    { section: S, group: "atmos", gain: db(-34), space: 1 },
  );
  place(
    beacon([
      { t: 41.0, vel: 1 },
      { t: 43.6, vel: 0.9 },
      { t: 46.2, vel: 0.6 },
      { t: 48.8, vel: 0.5 },
      { t: 51.4, vel: 0.4 },
      { t: 54.0, vel: 0.7 },
    ]),
    { section: S, group: "fx", gain: db(-22), space: 0.9, hall: 0.3 },
  );

  // 44 — the court speaks over a drone, a clock, and strings that will not sit still.
  place(
    sub([
      { note: "D1", t0: 43.6, t1: 52.2, atk: 2.5, rel: 0.5, dyn: curve([[43.6, 0.6], [47, 0.8], [52, 1.2]]) },
      { note: "D1", t0: 53, t1: 61.7, atk: 2, rel: 0.05, dyn: curve([[53, 0.5], [56, 0.9], [61.7, 1.5]]) },
    ]),
    { section: S, group: "sub", gain: db(-20) },
  );
  const clock = [];
  for (let t = 44; t < 52; t += 0.5) clock.push({ t, vel: 0.5 + 0.3 * ((t - 44) / 8) });
  for (let t = 56; t < 61.7; t += 0.25) clock.push({ t, vel: 0.5 + 0.5 * ((t - 56) / 5.7) });
  place(ticks(clock), { section: S, group: "fx", gain: db(-17), space: 0.7, hall: 0.2 });

  const rise1 = curve([[44, 0.3], [47, 0.5], [52.2, 1]]);
  place(
    strings(
      [
        { note: "D2", t0: 44, t1: 52.22, atk: 2, rel: 0.12, pan: -0.3, dyn: rise1 },
        { note: "A2", t0: 44.5, t1: 52.22, atk: 2, rel: 0.12, pan: 0.3, dyn: rise1 },
        { note: "Eb3", t0: 47, t1: 52.22, atk: 1.5, rel: 0.12, pan: 0, dyn: rise1, amp: 0.85 },
        { note: "Ab3", t0: 49.5, t1: 52.22, atk: 1.2, rel: 0.12, pan: 0.15, dyn: rise1, amp: 0.8 },
        { note: "D4", t0: 47, t1: 52.22, atk: 2, rel: 0.12, pan: -0.4, dyn: rise1, amp: 0.7, glide: { to: "G4", t0: 47.5, t1: 52.2, shape: 1.6 } },
        { note: "A4", t0: 48, t1: 52.22, atk: 2, rel: 0.12, pan: 0.4, dyn: rise1, amp: 0.6, glide: { to: "D5", t0: 48.5, t1: 52.2, shape: 1.6 } },
      ],
      { voices: 6, detune: 14, tremolo: 0.78, vibrato: 2, lp: (t) => 800 + 2400 * rise1(t), seed: 16 },
    ),
    { section: S, group: "strings", gain: db(-14), hall: 0.5 },
  );
  const tension1 = [];
  for (let t = 47; t < 52; t += 0.25) tension1.push({ t, note: (t * 4) % 4 === 0 ? "D1" : "D2", vel: 0.4 + 0.5 * ((t - 47) / 5), len: 0.22 });
  place(pulse(tension1, { cutoff: (t) => 180 + 620 * clamp((t - 47) / 5, 0, 1) ** 1.5, q: 1.6 }), { section: S, group: "pulse", gain: db(-15), hall: 0.15 });
  place(
    taiko([
      ...ens(47, 0.8),
      { t: 48.5, vel: 0.45, f: 62 },
      { t: 49, vel: 0.7, f: 54 },
      { t: 50, vel: 0.4, f: 70, pan: 0.3 },
      { t: 50.25, vel: 0.45, f: 70, pan: -0.3 },
      { t: 50.5, vel: 0.55, f: 62 },
      ...ens(51, 0.85),
      { t: 51.5, vel: 0.5, f: 70, pan: 0.3 },
      { t: 51.75, vel: 0.6, f: 70, pan: -0.3 },
      ...ens(52, 1),
    ]),
    { section: S, group: "perc", gain: db(-10), dark: 0.5 },
  );
  place(scrape({ t0: 47.5, t1: 52.25, seed: 122, level: curve([[47.5, 0], [51.8, 1, 2], [52.2, 1], [52.25, 0]]) }), { section: S, group: "fx", gain: db(-19), space: 0.6, hall: 0.3 });
  place(
    brass(
      [
        { note: "D2", t0: 52, t1: 52.3, atk: 0.02, rel: 1.3, pan: -0.15 },
        { note: "Eb2", t0: 52, t1: 52.3, atk: 0.02, rel: 1.2, pan: 0.15, amp: 0.8 },
      ],
      { lo: 2, hi: 8, maxHz: 2200, seed: 28 },
    ),
    { section: S, group: "brass", gain: db(-14), hall: 0.45, dark: 0.3 },
  );

  // 52.3–56 — held breath. "Humanity is hereby summoned." lands in near-silence.
  place(glass([{ note: "D6", t0: 52.6, t1: 56.5, atk: 1.2, rel: 3, pan: 0.1, beat: 1.1 }]), { section: S, group: "atmos", gain: db(-35), space: 1 });

  // 56–61.76 — the summons: a bass line climbing to the dominant, drums accelerating, everything rising.
  const rise2 = curve([[56, 0.4], [59, 0.65], [61.7, 1]]);
  const climb = [
    ["D2", 56.0, 57.45],
    ["Eb2", 57.5, 58.95],
    ["F2", 59.0, 60.2],
    ["G#2", 60.25, 60.95],
    ["A2", 61.0, 61.8],
  ];
  const swell = (from, to) => [[0, 0.25], [0.12, from], [10, to]];
  place(
    brass(
      climb.flatMap(([note, t0, t1], i) => {
        const upper = hz(note) * 2;
        const env = swell(0.5 + i * 0.06, 0.75 + i * 0.06).map(([x, v]) => [x === 10 ? t1 - t0 : x, v]);
        return [
          { note, t0, t1, env, rel: 0.12, pan: -0.12, dyn: rise2 },
          { note: upper, t0, t1, env, rel: 0.12, pan: 0.12, amp: 0.7, dyn: rise2 },
          ...(i >= 3 ? [{ note: upper * 1.4983, t0, t1, env, rel: 0.12, amp: 0.5, dyn: rise2 }] : []),
        ];
      }),
      { lo: 2.2, hi: 9.5, maxHz: 3000, seed: 29 },
    ),
    { section: S, group: "brass", gain: db(-12.5), hall: 0.4 },
  );
  place(sub(climb.map(([note, t0, t1]) => ({ note: hz(note) / 2, t0, t1, atk: 0.1, rel: 0.1, dyn: rise2 }))), { section: S, group: "sub", gain: db(-20) });
  const cluster = { atk: 1.5, rel: 0.05, dyn: rise2 };
  place(
    strings(
      [
        { note: "D3", t0: 56, t1: 61.78, ...cluster, pan: -0.4, glide: { to: "D4", t0: 57, t1: 61.75, shape: 1.8 } },
        { note: "A3", t0: 56, t1: 61.78, ...cluster, pan: 0.4, glide: { to: "A4", t0: 57, t1: 61.75, shape: 1.8 } },
        { note: "D4", t0: 57, t1: 61.78, ...cluster, pan: -0.2, glide: { to: "D5", t0: 57.5, t1: 61.75, shape: 1.8 } },
        { note: "Eb4", t0: 58, t1: 61.78, ...cluster, pan: 0.2, amp: 0.8, glide: { to: "Eb5", t0: 58.5, t1: 61.75, shape: 1.8 } },
        { note: "A4", t0: 59, t1: 61.78, ...cluster, atk: 1, pan: 0, amp: 0.7, glide: { to: "A5", t0: 59.2, t1: 61.75, shape: 1.8 } },
      ],
      { voices: 7, detune: 16, tremolo: 0.8, vibrato: 2, lp: (t) => 1200 + 5200 * rise2(t) ** 2, seed: 17 },
    ),
    { section: S, group: "strings", gain: db(-12.5), hall: 0.45 },
  );
  const tension2 = [];
  for (let t = 56; t < 61.74; t += t < 60 ? 0.25 : 0.125) tension2.push({ t, note: Math.round(t * 8) % 8 === 0 ? "D1" : "D2", vel: 0.5 + 0.5 * ((t - 56) / 5.7), len: t < 60 ? 0.22 : 0.11 });
  place(pulse(tension2, { cutoff: (t) => 260 + 2100 * clamp((t - 56) / 5.7, 0, 1) ** 2, q: 1.8 }), { section: S, group: "pulse", gain: db(-14), hall: 0.15 });
  place(
    taiko([
      ...ens(56, 0.9),
      { t: 57, vel: 0.7, f: 54 },
      { t: 57.5, vel: 0.5, f: 66 },
      ...ens(58, 0.85),
      { t: 58.5, vel: 0.55, f: 66 },
      { t: 58.75, vel: 0.5, f: 66, pan: 0.3 },
      ...ens(59, 0.9),
      { t: 59.25, vel: 0.55, f: 70, pan: -0.3 },
      { t: 59.5, vel: 0.6, f: 66 },
      { t: 59.75, vel: 0.65, f: 70, pan: 0.3 },
      ...ens(60, 0.95),
      ...ens(61, 0.95),
      ...ens(61.25, 0.85),
      ...ens(61.5, 0.95),
    ]),
    { section: S, group: "perc", gain: db(-11.5), dark: 0.45 },
  );
  // The rolls are texture under the hits, not hits themselves.
  place(taiko([...roll(60.25, 61, 4, 8, 0.5, 0.72), ...roll(61.06, 61.74, 9, 20, 0.55, 0.8)], { seed: 62 }), { section: S, group: "perc", gain: db(-17), dark: 0.4 });
  place(noiseRiser({ t0: 57.4, t1: T.vacuum, f0: 280, f1: 7800, seed: 82 }), { section: S, group: "fx", gain: db(-14.5), hall: 0.3 });
  place(scrape({ t0: 56.5, t1: T.vacuum, seed: 123, freqs: [523, 1087, 1811, 2693, 3767, 5119], level: curve([[56.5, 0], [61.7, 1, 2.2]]) }), { section: S, group: "fx", gain: db(-18), space: 0.4, hall: 0.3 });
  place(metalSwell({ t1: T.vacuum - 0.01, len: 1.5, base: 470, seed: 93 }), { section: S, group: "fx", gain: db(-16), hall: 0.3 });
  place(
    glass([{ note: "A5", t0: 56.2, t1: T.vacuum, atk: 3, rel: 0.02, pan: 0, beat: 2.2, trem: 0.1, dyn: curve([[56, 0.4], [61.7, 1]]) }], { partials: [1, 0.3, 0.12] }),
    { section: S, group: "atmos", gain: db(-32), space: 0.5 },
  );
}

/** PHASE 4 · 62–88 s · The cosmic summons. One blow, a silence, and the court's own music. */
function cosmicSummons() {
  const S = "C";
  // 62.08 — the court appears out of a vacuum.
  place(impact(T.hit, { subFrom: 104, subTo: 30, subTau: 2.2, crack: 0.9, metal: 0.75, metalBase: 110, metalTau: 4.6, debris: 0.8, seed: 73, len: 9 }), {
    section: S,
    group: "impact",
    gain: db(-9.2),
    dark: 0.55,
    space: 0.3,
  });
  place(taiko(ens(T.hit, 1)), { section: S, group: "perc", gain: db(-10.5), dark: 0.6 });
  place(piano([{ note: "D1", t: T.hit, vel: 1 }, { note: "D2", t: T.hit, vel: 1 }, { note: "A2", t: T.hit, vel: 0.8 }], { bright: 1.3 }), { section: S, group: "piano", gain: db(-15), hall: 0.5, dark: 0.3 });
  const stab = { t0: T.hit, t1: T.hit + 0.5, atk: 0.025 };
  place(
    brass(
      [
        { note: "D1", ...stab, rel: 3.2, pan: 0 },
        { note: "D2", ...stab, rel: 3, pan: -0.2 },
        { note: "A2", ...stab, rel: 2.8, pan: 0.2, amp: 0.85 },
        { note: "D3", ...stab, rel: 2.6, pan: 0.05, amp: 0.8 },
      ],
      { lo: 2.2, hi: 9, maxHz: 2600, seed: 30 },
    ),
    { section: S, group: "brass", gain: db(-12.5), hall: 0.5, dark: 0.25 },
  );
  // Octaves and fifths from the bottom of the orchestra to the top, seated so that neither side outweighs the other.
  const tutti = [
    ["D2", 0],
    ["D3", -0.3],
    ["A3", 0.3],
    ["D4", -0.45],
    ["A4", 0.45],
    ["D5", -0.12],
  ];
  place(
    strings(
      tutti.map(([note, pan]) => ({ note, t0: T.hit, t1: T.hit + 0.4, atk: 0.03, rel: 2.6, pan })),
      { voices: 6, detune: 12, lp: 3600, seed: 18 },
    ),
    { section: S, group: "strings", gain: db(-16.5), hall: 0.6 },
  );
  // The short dramatic pause: only the room, and one high note left hanging in it.
  place(
    glass([
      { note: "A6", t0: 62.8, t1: 68, atk: 2, rel: 4, pan: -0.3, beat: 0.7 },
      { note: "D7", t0: 63.6, t1: 67, atk: 2, rel: 4, amp: 0.6, pan: 0.35, beat: 0.5 },
    ]),
    { section: S, group: "atmos", gain: db(-32), space: 1.2 },
  );

  // 64–80 — the question, in low brass, at the pace of a procession. Dm · Bb · Gm · A.
  // The orchestra leans back while the court speaks (68.0–69.8 and 74.0–77.9) and answers in between.
  const dyn = curve([
    [64, 0.5],
    [66.5, 0.72],
    [67.2, 0.74],
    [67.95, 0.32, "s"],
    [69.7, 0.32],
    [70.5, 0.8, "s"],
    [73.4, 0.86],
    [74.1, 0.4, "s"],
    [77.7, 0.42],
    [78.7, 0.86, "s"],
    [80, 0.95],
  ]);
  const theme = [
    ["D3", 64.3, 67, 1.4],
    ["A3", 67, 68],
    ["Bb3", 68, 70],
    ["A3", 70, 71],
    ["F3", 71, 72],
    ["G3", 72, 75],
    ["A3", 75, 76],
    ["E3", 76, 79.8],
  ];
  place(
    brass(
      theme.flatMap(([note, t0, t1, atk = 0.16]) => [
        { note, t0, t1, atk, rel: 0.5, pan: 0.04, dyn },
        { note: hz(note) / 2, t0, t1, atk, rel: 0.5, pan: -0.12, amp: 0.8, dyn },
      ]),
      { lo: 2, hi: 6.5, maxHz: 2200, seed: 32 },
    ),
    { section: S, group: "brass", gain: db(-16), hall: 0.5 },
  );
  const beds = [
    [["D2", "A2", "D3"], ["D4", "F4", "A4"], 64, 68],
    [["Bb1", "F2", "Bb2", "D3"], ["D4", "F4", "Bb4"], 68, 72],
    [["G1", "D2", "G2", "Bb2"], ["D4", "G4", "Bb4"], 72, 76],
    [["A1", "E2", "A2"], ["E4", "A4"], 76, 80],
  ];
  place(
    strings(
      beds.flatMap(([lowNotes, , t0, t1]) => lowNotes.map((note, i) => ({ note, t0: t0 - 0.2, t1, atk: t0 === 64 ? 2 : 1, rel: 1.2, pan: 0.15 + i * 0.1, dyn }))),
      { voices: 5, detune: 8, spread: 0.3, vibrato: 3, lp: (t) => 700 + 1300 * dyn(t), seed: 19 },
    ),
    { section: S, group: "strings", gain: db(-20), hall: 0.4 },
  );
  place(
    strings(
      [
        ...beds.flatMap(([, high, t0, t1]) => high.map((note, i) => ({ note, t0: t0 - 0.2, t1, atk: t0 === 64 ? 2.5 : 1.2, rel: 1.2, pan: -0.4 + i * 0.25, dyn, amp: 0.8 }))),
        // The suspension over the dominant: D falls to C sharp, and the question is asked.
        { note: "D4", t0: 75.8, t1: 78, atk: 1.2, rel: 0.8, pan: -0.2, dyn, amp: 0.8 },
        { note: "C#4", t0: 78, t1: 80, atk: 0.8, rel: 1.2, pan: -0.2, dyn, amp: 0.85 },
      ],
      { voices: 6, detune: 10, spread: 0.35, lp: (t) => 1300 + 1900 * dyn(t), seed: 20 },
    ),
    { section: S, group: "strings", gain: db(-22), hall: 0.5 },
  );
  place(
    sub(
      beds.map(([lowNotes, , t0, t1]) => ({ note: lowNotes[0], t0: t0 - 0.1, t1, atk: t0 === 64 ? 2 : 0.6, rel: 0.8, dyn })),
    ),
    { section: S, group: "sub", gain: db(-21) },
  );
  const march = [];
  for (const [lowNotes, , t0, t1] of beds) for (let t = Math.max(t0, 64.5); t < t1; t += 0.5) march.push({ t, note: hz(lowNotes[0]) * (lowNotes[0].endsWith("1") ? 2 : 1), vel: 0.4 + 0.3 * dyn(t), len: 0.4 });
  place(pulse(march, { cutoff: (t) => 190 + 260 * dyn(t), q: 1.2 }), { section: S, group: "pulse", gain: db(-15), dark: 0.15 });
  place(
    // The drums answer the voice rather than talk over it: soft under the two lines, full in the gaps.
    taiko([
      { t: 66, vel: 0.5, f: 52, size: 1.2 },
      { t: 67.25, vel: 0.3, f: 66 },
      { t: 67.5, vel: 0.36, f: 66, pan: 0.2 },
      ...ens(70, 0.75),
      { t: 71.5, vel: 0.3, f: 66 },
      { t: 71.75, vel: 0.38, f: 66, pan: 0.2 },
      ...ens(72, 0.8),
      { t: 74, vel: 0.26, f: 54, size: 1.1 },
      { t: 76, vel: 0.3, f: 54, size: 1.1 },
      ...ens(78, 0.82),
      { t: 79.5, vel: 0.4, f: 66 },
      { t: 79.75, vel: 0.5, f: 66, pan: 0.2 },
    ]),
    { section: S, group: "perc", gain: db(-12), dark: 0.5 },
  );

  // 80–88 — the crescendo. Bb · C · Asus4 · A, and a violin line that climbs to the leading note.
  const grow = curve([
    [80, 0.72],
    [84, 0.9],
    [88.05, 1.12, 1.5],
  ]);
  const harmony = [
    [["Bb1", "Bb2", "F3", "Bb3"], ["D4", "F4", "Bb4", "D5"], 80, 82],
    [["C2", "C3", "G3", "C4"], ["E4", "G4", "C5", "E5"], 82, 84],
    [["A1", "A2", "E3", "A3"], ["D4", "E4", "A4", "D5"], 84, 86],
    [["A1", "A2", "E3", "A3"], ["C#4", "E4", "A4", "C#5"], 86, 88.1],
  ];
  place(
    brass(
      harmony.flatMap(([lowNotes, , t0, t1]) =>
        lowNotes.map((note, i) => ({ note, t0, t1, env: [[0, 0.3], [0.15, 0.62], [t1 - t0, 1]], rel: 0.25, pan: -0.25 + i * 0.17, amp: i === 0 ? 1 : 0.85, dyn: grow })),
      ),
      { lo: 2.2, hi: 10, maxHz: 3300, seed: 33 },
    ),
    { section: S, group: "brass", gain: db(-15), hall: 0.45 },
  );
  place(sub(harmony.map(([lowNotes, , t0, t1]) => ({ note: lowNotes[0], t0, t1, atk: 0.2, rel: 0.3, dyn: grow }))), { section: S, group: "sub", gain: db(-20) });
  place(
    strings(
      harmony.flatMap(([, high, t0, t1]) => high.map((note, i) => ({ note, t0: t0 - 0.1, t1, atk: 0.5, rel: 0.5, pan: -0.45 + i * 0.3, dyn: grow, amp: 0.85 }))),
      { voices: 6, detune: 11, tremolo: 0.45, lp: (t) => 1800 + 3200 * grow(t), seed: 21 },
    ),
    { section: S, group: "strings", gain: db(-19.5), hall: 0.5 },
  );
  const line = { atk: 0.3, rel: 0.4, dyn: grow };
  const ascent = [
    ["D5", 80, 81],
    ["F5", 81, 82],
    ["E5", 82, 83],
    ["G5", 83, 84],
    ["A5", 84, 86],
    ["Bb5", 86, 87],
    ["C#6", 87, 88.1],
  ];
  place(
    strings(
      ascent.flatMap(([note, t0, t1]) => [
        { note, t0, t1, ...line, pan: -0.3 },
        { note: hz(note) / 2, t0, t1, ...line, pan: 0.2, amp: 0.8 },
      ]),
      { voices: 7, detune: 12, lp: (t) => 2400 + 3600 * grow(t), seed: 22 },
    ),
    { section: S, group: "strings", gain: db(-15.5), hall: 0.5, space: 0.1 },
  );
  const drive = [];
  for (let t = 80; t < 88; t += 0.25) {
    const [lowNotes] = harmony.find(([, , t0, t1]) => t >= t0 && t < t1) ?? harmony[3];
    drive.push({ t, note: hz(lowNotes[0]) * (Math.round(t * 4) % 4 === 0 ? 1 : 2), vel: 0.55 + 0.45 * ((t - 80) / 8), len: 0.22 });
  }
  place(pulse(drive, { cutoff: (t) => 380 + 2300 * clamp((t - 80) / 8, 0, 1) ** 2, q: 1.7 }), { section: S, group: "pulse", gain: db(-13.5), hall: 0.15 });
  place(
    taiko([
      ...ens(80, 0.9),
      { t: 80.5, vel: 0.5, f: 66 },
      { t: 81, vel: 0.7, f: 54 },
      { t: 81.5, vel: 0.5, f: 66 },
      ...ens(82, 0.9),
      { t: 82.5, vel: 0.5, f: 66 },
      { t: 82.75, vel: 0.55, f: 70, pan: 0.3 },
      { t: 83, vel: 0.75, f: 54 },
      { t: 83.5, vel: 0.55, f: 66 },
      { t: 83.75, vel: 0.6, f: 70, pan: -0.3 },
      ...ens(84, 0.95),
      ...ens(85, 0.85),
      ...ens(86, 0.95),
      ...ens(86.5, 0.85),
      ...ens(87, 0.95),
      ...ens(87.25, 0.85),
      ...ens(87.5, 0.9),
      ...ens(87.75, 0.95),
    ]),
    { section: S, group: "perc", gain: db(-12.5), dark: 0.45 },
  );
  place(taiko([...roll(84.25, 86, 4, 6, 0.48, 0.7), ...roll(86.06, 88.02, 8, 18, 0.5, 0.9)], { seed: 63 }), { section: S, group: "perc", gain: db(-18), dark: 0.4 });
  place(noiseRiser({ t0: 84.4, t1: T.title, f0: 320, f1: 8200, seed: 83 }), { section: S, group: "fx", gain: db(-16), hall: 0.3 });
  place(metalSwell({ t1: T.title, len: 2, base: 440, seed: 94 }), { section: S, group: "fx", gain: db(-16), hall: 0.3 });
}

/** PHASE 5 · 88–104 s and out · The title. The answer, stated in full, and then withheld. */
function titleReveal() {
  const S = "C";
  // 88.08 — majestic rather than violent: weight, metal that rings for a long time, and a full chord.
  place(impact(T.title, { subFrom: 84, subTo: 36.7, subTau: 2.4, crack: 0.45, metal: 0.9, metalBase: 98, metalTau: 6, debris: 0.5, punch: 0.6, seed: 74, len: 10 }), {
    section: S,
    group: "impact",
    gain: db(-11),
    dark: 0.5,
    space: 0.35,
  });
  place(taiko([...ens(T.title, 1), { t: 90, vel: 0.6, f: 54, size: 1.1 }, ...ens(92, 0.85), { t: 94, vel: 0.5, f: 54, size: 1.1 }, ...ens(96, 0.7), { t: 98, vel: 0.35, f: 52, size: 1.2 }]), {
    section: S,
    group: "perc",
    gain: db(-12.5),
    dark: 0.55,
  });
  const dyn = curve([
    [88, 1],
    [95, 0.95],
    [98, 0.7, "s"],
    [100.5, 0.4],
    [104, 0.22],
    [108, 0.1],
  ]);
  const answer = [
    ["D4", T.title, 91],
    ["A4", 91, 92],
    ["C5", 92, 94],
    ["Bb4", 94, 95],
    ["A4", 95, 96],
    ["F4", 96, 98],
    ["E4", 98, 100.4],
  ];
  place(
    brass(
      answer.flatMap(([note, t0, t1], i) => [
        { note, t0, t1, atk: i === 0 ? 0.06 : 0.14, rel: i === answer.length - 1 ? 1.6 : 0.4, pan: 0.12, dyn },
        { note: hz(note) / 2, t0, t1, atk: i === 0 ? 0.06 : 0.14, rel: i === answer.length - 1 ? 1.6 : 0.4, pan: -0.14, amp: 0.85, dyn },
      ]),
      { lo: 2.2, hi: 9, maxHz: 3100, seed: 34 },
    ),
    { section: S, group: "brass", gain: db(-16.5), hall: 0.55 },
  );
  const chords = [
    [["D1", "D2", "A2", "D3", "F3"], ["F4", "A4", "D5", "F5"], T.title, 92],
    [["Bb1", "F2", "Bb2", "D3"], ["F4", "Bb4", "D5"], 92, 96],
    [["G1", "D2", "G2", "Bb2", "E3"], ["G4", "Bb4", "E5"], 96, 100],
    [["D2", "A2", "E3"], ["E4", "A4"], 100, 106],
  ];
  place(
    brass(
      chords.slice(0, 3).flatMap(([lowNotes, , t0, t1], c) => lowNotes.map((note, i) => ({ note, t0, t1, atk: c === 0 ? 0.05 : 0.3, rel: 0.8, pan: -0.3 + i * 0.15, amp: i === 0 ? 1 : 0.8, dyn }))),
      { lo: 2, hi: 7.5, maxHz: 2400, seed: 35 },
    ),
    { section: S, group: "brass", gain: db(-19), hall: 0.5 },
  );
  place(sub(chords.map(([lowNotes, , t0, t1], c) => ({ note: lowNotes[0].endsWith("2") ? hz(lowNotes[0]) / 2 : lowNotes[0], t0, t1, atk: c === 0 ? 0.05 : 0.5, rel: c === 3 ? 3 : 0.8, dyn }))), {
    section: S,
    group: "sub",
    gain: db(-20),
  });
  place(
    strings(
      chords.flatMap(([lowNotes, high, t0, t1], c) => [
        ...lowNotes.slice(1).map((note, i) => ({ note, t0: t0 - (c ? 0.15 : 0), t1, atk: c === 0 ? 0.08 : 0.9, rel: c === 3 ? 4 : 1.1, pan: 0.2 + i * 0.1, dyn })),
        ...high.map((note, i) => ({ note, t0: t0 - (c ? 0.15 : 0), t1, atk: c === 0 ? 0.08 : 0.9, rel: c === 3 ? 4 : 1.1, pan: -0.45 + i * 0.25, dyn, amp: 0.85 })),
      ]),
      { voices: 6, detune: 11, spread: 0.35, lp: (t) => 1500 + 3300 * dyn(t), seed: 36 },
    ),
    { section: S, group: "strings", gain: db(-21), hall: 0.55 },
  );
  place(
    strings(
      answer.flatMap(([note, t0, t1], i) => [
        { note: hz(note) * 2, t0, t1, atk: i === 0 ? 0.08 : 0.35, rel: i === answer.length - 1 ? 2.5 : 0.5, pan: -0.3, dyn },
        { note: hz(note) * 4, t0, t1, atk: i === 0 ? 0.08 : 0.35, rel: i === answer.length - 1 ? 2.5 : 0.5, pan: 0.15, amp: 0.45, dyn },
      ]),
      { voices: 7, detune: 12, lp: (t) => 2200 + 3600 * dyn(t), seed: 38 },
    ),
    { section: S, group: "strings", gain: db(-17.5), hall: 0.55, space: 0.12 },
  );
  // Enormous air above everything.
  place(
    strings(
      ["D3", "A3", "D4", "E4", "A4"].map((note, i) => ({ note, t0: T.title, t1: 103, atk: 3, rel: 6, pan: [-0.3, 0.45, -0.6, 0.6, 0][i], dyn: curve([[88, 0.7], [96, 1], [103, 0.8], [109, 0.3]]) })),
      { voices: 8, detune: 18, spread: 0.6, vibrato: 3, lp: 900, air: 0, seed: 39 },
    ),
    { section: S, group: "atmos", gain: db(-26), space: 1.1, hall: 0.3 },
  );
  place(
    glass([
      { note: "A6", t0: 88.5, t1: 102, atk: 3, rel: 5, pan: -0.45, beat: 0.7 },
      { note: "D7", t0: 90, t1: 100, atk: 3, rel: 5, amp: 0.7, pan: 0.4, beat: 0.5 },
      { note: "E7", t0: 96, t1: 106, atk: 4, rel: 6, amp: 0.6, pan: 0.1, beat: 0.9 },
    ]),
    { section: S, group: "atmos", gain: db(-33), space: 1.2 },
  );
  const steps = [];
  for (let t = 89; t < 97; t += 1) steps.push({ t, note: t < 92 ? "D2" : t < 96 ? "Bb1" : "G1", vel: 0.8 * dyn(t), len: 0.7 });
  place(pulse(steps, { cutoff: () => 320, q: 1.1 }), { section: S, group: "pulse", gain: db(-14), dark: 0.2 });

  // The haunting sustained note: the last note of the answer, alone, a ninth above the floor.
  place(
    glass(
      [
        { note: "E6", t0: 98.2, t1: 107.5, atk: 2.6, rel: 5.2, pan: 0, beat: 0.9, trem: 0.12 },
        { note: "E5", t0: 99, t1: 106, atk: 2.5, rel: 5, amp: 0.5, pan: 0, beat: 0.6, trem: 0.12 },
      ],
      { partials: [1, 0.16, 0.05], vibrato: 7, seed: 42 },
    ),
    { section: S, group: "strings", gain: db(-23), hall: 0.7, space: 0.6 },
  );

  // 104.1 — "Your planet is waiting." A controlled, low blow: all weight, no edge.
  place(impact(T.boom, { subFrom: 62, subTo: 30, subTau: 2.6, boom: 1, crack: 0, metal: 0, debris: 0, punch: 0, seed: 75, len: 9.5 }), {
    section: S,
    group: "impact",
    gain: db(-11),
    dark: 0.6,
  });
  place(taiko([{ t: T.boom, vel: 0.6, f: 40, size: 2.2 }]), { section: S, group: "perc", gain: db(-10), dark: 0.6 });
  place(piano([{ note: "D1", t: T.boom, vel: 0.55 }, { note: "D2", t: T.boom + 0.01, vel: 0.5 }]), { section: S, group: "piano", gain: db(-11), hall: 0.6, space: 0.3 });
}

/* ------------------------------------------------------------------ mastering */

function slidingMin(x, window) {
  const out = new Float32Array(x.length);
  const queue = new Int32Array(x.length);
  let head = 0;
  let tail = 0;
  // Forward-looking minimum over [i, i + window).
  for (let i = x.length - 1; i >= 0; i -= 1) {
    while (tail > head && x[queue[tail - 1]] >= x[i]) tail -= 1;
    queue[tail] = i;
    tail += 1;
    if (queue[head] >= i + window) head += 1;
    out[i] = x[queue[head]];
  }
  return out;
}

/** Look-ahead peak limiter. Returns the deepest gain reduction in each second, in dB. */
function limit(L, R, ceiling, lookahead = 0.008, release = 0.25) {
  const n = L.length;
  const la = Math.round(lookahead * SR);
  const need = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const peak = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    need[i] = peak > ceiling ? ceiling / peak : 1;
  }
  const held = slidingMin(need, la + 1);
  const rc = 1 - Math.exp(-1 / (release * SR));
  const deepest = new Float64Array(Math.ceil(n / SR)).fill(1);
  let sum = 0;
  let g = 1;
  for (let i = 0; i < n; i += 1) {
    sum += held[i];
    if (i >= la) sum -= held[i - la];
    const target = Math.min(held[i], sum / Math.min(i + 1, la));
    g = Math.min(target, g + (1 - g) * rc);
    const second = (i / SR) | 0;
    if (g < deepest[second]) deepest[second] = g;
    L[i] *= g;
    R[i] *= g;
  }
  return Array.from(deepest, toDb);
}

/**
 * Rounds off the few samples that tower over everything else (the first milliseconds of the big
 * hits), so the limiter after it barely has to move and nothing pumps. Below the knee it does nothing.
 */
function softClip(L, R, knee, ceiling) {
  const range = ceiling - knee;
  for (const ch of [L, R]) {
    for (let i = 0; i < ch.length; i += 1) {
      const a = Math.abs(ch[i]);
      if (a > knee) ch[i] = Math.sign(ch[i]) * (knee + range * Math.tanh((a - knee) / range));
    }
  }
}

/**
 * Returns, for each second: the peak before mastering (dB), the share of samples the soft clipper
 * reshapes (%), and the limiter's deepest gain reduction (dB).
 */
function master() {
  for (const ch of [mix.L, mix.R]) {
    filt(ch, biquad("hp", 24));
    // A little air on top: the instruments here are darker than their acoustic counterparts.
    filt(ch, biquad("hs", 4800, 0.7, 3.5));
  }
  // Width: the difference between the channels is lifted above the bass. The image opens, the mono sum does not change.
  const side = new Float32Array(N);
  for (let i = 0; i < N; i += 1) side[i] = (mix.L[i] - mix.R[i]) * 0.5;
  filt(side, biquad("hp", 250, 0.5));
  for (let i = 0; i < N; i += 1) {
    mix.L[i] += side[i] * 0.4;
    mix.R[i] -= side[i] * 0.4;
  }
  const knee = db(-4.5);
  const peaks = new Float64Array(END);
  const shaped = new Float64Array(END);
  for (let i = 0; i < N; i += 1) {
    const a = Math.max(Math.abs(mix.L[i]), Math.abs(mix.R[i]));
    const second = (i / SR) | 0;
    if (a > peaks[second]) peaks[second] = a;
    if (a > knee) shaped[second] += 1;
  }
  // The ceiling leaves room for the MP3 encoder, which overshoots the sample peak by about a decibel.
  softClip(mix.L, mix.R, knee, db(-1.8));
  const reduction = limit(mix.L, mix.R, db(-2.3));
  const fade = Math.round(1.4 * SR);
  for (let i = 0; i < fade; i += 1) {
    const g = 0.5 - 0.5 * Math.cos((Math.PI * i) / fade);
    mix.L[N - 1 - i] *= g;
    mix.R[N - 1 - i] *= g;
  }
  return { peaks: Array.from(peaks, toDb), shaped: Array.from(shaped, (count) => (100 * count) / SR), reduction };
}

/* -------------------------------------------------------------------- analysis */

const PHASES = [
  ["1 unknown universe", 0, 14],
  ["2 earth reveal", 14, 40],
  ["3 the warning", 40, 62],
  ["4 cosmic summons", 62, 88],
  ["5 title reveal", 88, 104],
  ["  tail", 104, END],
];
const BANDS = [
  ["sub", 20, 60],
  ["bass", 60, 250],
  ["lowmid", 250, 500],
  ["mid", 500, 2000],
  ["himid", 2000, 6000],
  ["air", 6000, 16000],
];

function describe() {
  const size = 16384;
  const window = new Float64Array(size);
  for (let i = 0; i < size; i += 1) window[i] = 0.5 - 0.5 * Math.cos((TAU * i) / size);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  // Bass is mono by design, so the width of the image is read above it.
  const upperL = filt(Float32Array.from(mix.L), biquad("hp", 300));
  const upperR = filt(Float32Array.from(mix.R), biquad("hp", 300));
  const rows = [];
  for (const [name, from, to] of PHASES) {
    const a = from * SR;
    const b = Math.min(N, to * SR);
    let sq = 0;
    let peak = 0;
    let lr = 0;
    let ll = 0;
    let rr = 0;
    let ulr = 0;
    let ull = 0;
    let urr = 0;
    for (let i = a; i < b; i += 1) {
      const l = mix.L[i];
      const r = mix.R[i];
      sq += l * l + r * r;
      peak = Math.max(peak, Math.abs(l), Math.abs(r));
      lr += l * r;
      ll += l * l;
      rr += r * r;
      ulr += upperL[i] * upperR[i];
      ull += upperL[i] * upperL[i];
      urr += upperR[i] * upperR[i];
    }
    const bands = BANDS.map(() => 0);
    for (let pos = a; pos + size <= b; pos += size / 2) {
      for (let i = 0; i < size; i += 1) {
        re[i] = (mix.L[pos + i] + mix.R[pos + i]) * 0.5 * window[i];
        im[i] = 0;
      }
      fft(re, im);
      BANDS.forEach(([, lo, hi], k) => {
        const k0 = Math.round((lo * size) / SR);
        const k1 = Math.round((hi * size) / SR);
        for (let bin = k0; bin < k1; bin += 1) bands[k] += re[bin] * re[bin] + im[bin] * im[bin];
      });
    }
    const total = bands.reduce((x, y) => x + y, 0) || 1;
    rows.push({
      phase: name,
      rms: toDb(Math.sqrt(sq / (2 * (b - a)))).toFixed(1),
      peak: toDb(peak).toFixed(1),
      corr: (lr / Math.sqrt(ll * rr || 1)).toFixed(2),
      "corr>300Hz": (ulr / Math.sqrt(ull * urr || 1)).toFixed(2),
      "L/R dB": (10 * Math.log10((ull || 1e-12) / (urr || 1e-12))).toFixed(1),
      ...Object.fromEntries(BANDS.map(([band], k) => [band, (10 * Math.log10(bands[k] / total || 1e-12)).toFixed(0)])),
    });
  }
  return rows;
}

/** The passages of the piece, for reading the balance: what each family is doing while the picture does something. */
const PASSAGES = [0, 7, 14, 20, 26, 33, 40, 44, 52, 56, 62, 64, 72, 80, 88, 98, 104, END];

/**
 * One row per passage: loudness of the finished mix (mean and loudest moment), the same through
 * small speakers, the peak before mastering, the limiter's work, and the RMS level (dBFS) of every
 * family before mastering.
 */
function passageTable(measured, small, { peaks, shaped, reduction }) {
  const mean = (source, from, to) => {
    let power = 0;
    let count = 0;
    for (let s = from; s < to; s += 1) {
      const value = source.momentaryMean.get(s);
      if (value !== undefined && Number.isFinite(value)) {
        power += 10 ** (value / 10);
        count += 1;
      }
    }
    return count ? (10 * Math.log10(power / count)).toFixed(1) : "—";
  };
  const rows = [];
  for (let p = 0; p + 1 < PASSAGES.length; p += 1) {
    const from = PASSAGES[p];
    const to = PASSAGES[p + 1];
    let loudest = -Infinity;
    let peak = -Infinity;
    let deepest = 0;
    let clipped = 0;
    for (let s = from; s < to; s += 1) {
      loudest = Math.max(loudest, measured.momentaryPeak.get(s) ?? -Infinity);
      peak = Math.max(peak, peaks[s] ?? -Infinity);
      deepest = Math.min(deepest, reduction[s] ?? 0);
      clipped = Math.max(clipped, shaped[s] ?? 0);
    }
    const row = {
      seconds: `${from}-${to}`,
      LUFS: mean(measured, from, to),
      max: Number.isFinite(loudest) ? loudest.toFixed(1) : "—",
      small: mean(small, from, to),
      peak: peak.toFixed(1),
      "clip%": clipped.toFixed(1),
      limit: deepest.toFixed(1),
    };
    for (const [group, energy] of Object.entries(stems)) {
      let sum = 0;
      for (let s = from; s < to; s += 1) sum += energy[s];
      row[group] = sum > 0 ? toDb(Math.sqrt(sum / (2 * SR * (to - from)))).toFixed(0) : "";
    }
    rows.push(row);
  }
  return rows;
}

/* ---------------------------------------------------------------------- output */

function wavBytes() {
  const data = Buffer.alloc(44 + N * 8);
  data.write("RIFF", 0);
  data.writeUInt32LE(36 + N * 8, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(3, 20);
  data.writeUInt16LE(2, 22);
  data.writeUInt32LE(SR, 24);
  data.writeUInt32LE(SR * 8, 28);
  data.writeUInt16LE(8, 32);
  data.writeUInt16LE(32, 34);
  data.write("data", 36);
  data.writeUInt32LE(N * 8, 40);
  for (let i = 0; i < N; i += 1) {
    data.writeFloatLE(mix.L[i], 44 + i * 8);
    data.writeFloatLE(mix.R[i], 48 + i * 8);
  }
  return data;
}

function ffmpeg(argv) {
  const result = spawnSync("ffmpeg", ["-hide_banner", ...argv], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (result.error) throw new Error(`ffmpeg is required and was not found on the PATH (${result.error.message}).`);
  if (result.status !== 0) throw new Error(`ffmpeg failed: ${result.stderr.slice(-600)}`);
  return result.stderr;
}

/** Length of an audio file in seconds, or null when ffprobe cannot tell. */
function probeSeconds(file) {
  const result = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" });
  const seconds = Number(result.stdout?.trim());
  return result.status === 0 && Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

/**
 * What a listener hears under each line at the default mix: the music bus sits at 0.8 * 0.62 and is
 * ducked to 30 % while a voice plays; dialogue plays at 0.8 * 0.9.
 */
async function voiceTable(dialogue, measured) {
  const duck = toDb(0.8 * 0.62 * 0.3);
  const speech = toDb(0.8 * 0.9);
  let lines = {};
  try {
    lines = JSON.parse(await readFile(path.join(root, "src", "data", "voice-manifest.json"), "utf8")).lines ?? {};
  } catch {
    /* no recorded lines: the table falls back to the written windows */
  }
  return dialogue.introCues.map((cue) => {
    const [from, to] = SPOKEN[cue.id] ?? [cue.start, cue.end];
    const file = lines[`intro-${cue.id}`]?.file;
    const recorded = file ? path.join(root, "public", file) : null;
    const length = recorded ? probeSeconds(recorded) : null;
    const level = recorded && length ? loudness(recorded).integrated : NaN;
    const voice = (Number.isFinite(level) ? level : -23) + speech;
    let power = 0;
    let count = 0;
    let loudest = -Infinity;
    // A momentary reading at time t covers the 400 ms before it.
    for (const [t, m] of measured.frames) {
      if (t < from + 0.2 || t > to + 0.2 || !Number.isFinite(m) || m < -100) continue;
      power += 10 ** (m / 10);
      count += 1;
      loudest = Math.max(loudest, m);
    }
    const music = count ? 10 * Math.log10(power / count) : -Infinity;
    const moved = length && (Math.abs(cue.start - from) > 0.05 || Math.abs(cue.start + length - to) > 0.3);
    return {
      line: cue.id,
      written: `${from}-${to}`,
      recorded: length ? `${cue.start}-${(cue.start + length).toFixed(1)}${moved ? " !" : ""}` : "—",
      "score LUFS": music.toFixed(1),
      loudest: loudest.toFixed(1),
      "ducked to": (music + duck).toFixed(1),
      voice: voice.toFixed(1),
      "voice above": (voice - music - duck).toFixed(1),
    };
  });
}

/** What a laptop or a phone reproduces: nothing much below 200 Hz. */
const SMALL_SPEAKER = "highpass=f=200:poles=2,highpass=f=200:poles=2,";

function loudness(file, before = "") {
  const log = ffmpeg(["-nostats", "-i", file, "-af", `${before}ebur128=peak=true`, "-f", "null", "-"]);
  const seconds = new Map();
  const frames = [];
  for (const match of log.matchAll(/t:\s*([\d.]+)\s+TARGET:.*?M:\s*(-?[\d.]+)\s+S:\s*(-?[\d.]+)/g)) {
    frames.push([Number(match[1]), Number(match[2])]);
    const second = Math.floor(Number(match[1]));
    const entry = seconds.get(second) ?? { m: -Infinity, sum: 0, count: 0 };
    entry.m = Math.max(entry.m, Number(match[2]));
    entry.sum += 10 ** (Number(match[2]) / 10);
    entry.count += 1;
    seconds.set(second, entry);
  }
  const summary = log.slice(log.lastIndexOf("Summary:"));
  const pick = (pattern) => Number(pattern.exec(summary)?.[1] ?? NaN);
  return {
    integrated: pick(/I:\s*(-?[\d.]+) LUFS/),
    range: pick(/LRA:\s*(-?[\d.]+) LU/),
    truePeak: pick(/Peak:\s*(-?[\d.]+) dBFS/),
    frames,
    momentaryPeak: new Map([...seconds.entries()].map(([second, entry]) => [second, entry.m])),
    momentaryMean: new Map([...seconds.entries()].map(([second, entry]) => [second, 10 * Math.log10(entry.sum / entry.count)])),
  };
}

/* --------------------------------------------------------------------- threads */

const PHASE_JOBS = [
  ["phase 1 · the unknown universe", unknownUniverse],
  ["phase 2 · the earth reveal", earthReveal],
  ["phase 3 · the warning", theWarning],
  ["phase 4 · the cosmic summons", cosmicSummons],
  ["phase 5 · the title reveal", titleReveal],
];

/** Runs this same file on another thread with `data` as its job, and resolves with what it posts back. */
function runWorker(data, transferList = []) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: data, transferList, argv: args });
    let answered = false;
    worker.once("message", (message) => {
      answered = true;
      resolve(message);
    });
    worker.once("error", reject);
    worker.once("exit", (code) => {
      if (!answered) reject(new Error(`A render thread stopped without a result (exit code ${code}).`));
    });
  });
}

if (!isMainThread) {
  if (workerData.job === "phase") {
    phaseTrim = PHASE_TRIM[workerData.index];
    PHASE_JOBS[workerData.index][1]();
    const sends = [];
    const transfer = [mix.L.buffer, mix.R.buffer];
    for (const [name, section] of Object.entries(SECTIONS)) {
      for (const [room, send] of Object.entries(section.sends)) {
        sends.push({ section: name, room, L: send.L, R: send.R });
        transfer.push(send.L.buffer, send.R.buffer);
      }
    }
    parentPort.postMessage({ L: mix.L, R: mix.R, sends, stems }, transfer);
  } else {
    const wet = renderRoom(workerData.room, workerData.sends);
    parentPort.postMessage(wet, wet.flatMap((part) => [part.L.buffer, part.R.buffer]));
  }
} else {
  await main();
}

/* ------------------------------------------------------------------------ main */

async function main() {
  // The scene clock and the voice cues come from the application's own data, so the score cannot drift from them.
  const dialogue = await import("../src/data/dialogue.ts");
  const found = sceneStarts(dialogue);
  if (JSON.stringify(found) !== JSON.stringify(SCENE_STARTS) && !has("--force")) {
    console.error(`The prologue's scenes now start at ${found.join(", ")} s, but this score is written for ${SCENE_STARTS.join(", ")} s.`);
    console.error("Move the music with the scenes (the T table and the phase functions), or pass --force to render anyway.");
    process.exit(2);
  }

  const started = Date.now();
  const step = (label) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(6)}s  ${label}`);

  step(`composing ${PHASE_JOBS.length} phases on ${Math.min(PHASE_JOBS.length, os.availableParallelism())} threads`);
  const phases = await Promise.all(
    PHASE_JOBS.map(([label], index) =>
      runWorker({ job: "phase", index }).then((result) => {
        step(label);
        return result;
      }),
    ),
  );
  for (const phase of phases) {
    for (let i = 0; i < N; i += 1) {
      mix.L[i] += phase.L[i];
      mix.R[i] += phase.R[i];
    }
    for (const send of phase.sends) {
      const bus = sendOf(SECTIONS[send.section], send.room);
      for (let i = 0; i < bus.L.length; i += 1) {
        bus.L[i] += send.L[i];
        bus.R[i] += send.R[i];
      }
    }
    for (const [group, energy] of Object.entries(phase.stems)) {
      const total = (stems[group] ??= new Float64Array(END));
      for (let s = 0; s < END; s += 1) total[s] += energy[s];
    }
  }

  step("rooms (convolution reverb)");
  const rooms = await Promise.all(
    Object.keys(ROOMS).map((room) => {
      const sends = [];
      for (const [name, section] of Object.entries(SECTIONS)) {
        const send = section.sends[room];
        if (send) sends.push({ section: name, L: send.L, R: send.R });
      }
      if (!sends.length) return [];
      return runWorker(
        { job: "room", room, sends },
        sends.flatMap((send) => [send.L.buffer, send.R.buffer]),
      ).then((wet) => {
        step(`room · ${room}`);
        return wet;
      });
    }),
  );
  for (const wet of rooms.flat()) addWet(wet);

  step("mastering");
  const mastered = master();

  await mkdir(scoreDir, { recursive: true });
  const wavPath = path.join(os.tmpdir(), has("--wav") ? `nexora-${outName}.wav` : `nexora-${outName}-${process.pid}.wav`);
  const mp3Path = path.join(scoreDir, `${outName}.mp3`);
  await writeFile(wavPath, wavBytes());
  step("encoding mp3");
  ffmpeg([
    "-loglevel",
    "error",
    "-y",
    "-i",
    wavPath,
    "-c:a",
    "libmp3lame",
    "-q:a",
    "2",
    "-map_metadata",
    "-1",
    "-id3v2_version",
    "3",
    "-metadata",
    "title=The Cosmic Tribunal: The Last Audit of Humanity (Opening Score)",
    "-metadata",
    "artist=Nexora",
    "-metadata",
    "comment=Original composition, synthesized by scripts/compose-score.mjs",
    mp3Path,
  ]);
  step("measuring");
  const measured = loudness(mp3Path);
  const bytes = (await stat(mp3Path)).size;

  if (has("--pictures")) {
    const spectrogram = path.join(os.tmpdir(), `nexora-${outName}-spectrogram.png`);
    const waveform = path.join(os.tmpdir(), `nexora-${outName}-waveform.png`);
    ffmpeg(["-loglevel", "error", "-y", "-i", wavPath, "-lavfi", "showspectrumpic=s=1710x720:legend=1:scale=log:fscale=log", spectrogram]);
    ffmpeg(["-loglevel", "error", "-y", "-i", wavPath, "-lavfi", "showwavespic=s=1710x360:split_channels=1:colors=0xd9b46a|0x8fb8d9", waveform]);
    console.log(`spectrogram ${spectrogram}\nwaveform    ${waveform}`);
  }
  if (has("--wav")) console.log(`wav         ${wavPath}`);
  else await rm(wavPath, { force: true });

  console.log("");
  console.table(describe());
  if (has("--analyze")) {
    console.log(
      "Passages: loudness of the mix (LUFS: mean, loudest moment, mean through small speakers), peak before mastering (dBFS), samples reshaped by the clipper in the busiest second (%), limiter (dB), and each family's RMS level before mastering (dBFS):",
    );
    console.table(passageTable(measured, loudness(mp3Path, SMALL_SPEAKER), mastered));
    console.log("Momentary loudness, loudest value in each second (LUFS):");
    const cells = [...measured.momentaryPeak.entries()].map(([second, value]) => `${String(second).padStart(3)}:${value <= -100 ? "  -inf" : value.toFixed(1).padStart(6)}`);
    for (let i = 0; i < cells.length; i += 10) console.log(cells.slice(i, i + 10).join("  "));
    console.log("\nUnder each voice line (default mix, music ducked; ! marks a line whose recording no longer matches the written window):");
    console.table(await voiceTable(dialogue, measured));
  }

  const manifest = {
    file: `/audio/score/${outName}.mp3`,
    source: "procedural",
    generator: "scripts/compose-score.mjs",
    instrumental: true,
    seconds: END,
    sampleRate: SR,
    bytes,
    integratedLufs: measured.integrated,
    loudnessRangeLu: measured.range,
    truePeakDbfs: measured.truePeak,
    sceneStarts: SCENE_STARTS,
    moments: T,
  };
  await writeFile(path.join(scoreDir, `${outName}.json`), `${JSON.stringify(manifest, null, 2)}\n`);

  console.log(
    `\nok /audio/score/${outName}.mp3 · ${END} s · ${(bytes / 1048576).toFixed(2)} MB · integrated ${measured.integrated} LUFS · range ${measured.range} LU · true peak ${measured.truePeak} dBFS · peak before mastering ${Math.max(...mastered.peaks).toFixed(1)} dBFS · limiter ${Math.min(...mastered.reduction).toFixed(1)} dB · rendered in ${((Date.now() - started) / 1000).toFixed(0)} s`,
  );
}
