import type { BedId, Mix } from "@/types/audio";
import type { VoiceProfile } from "@/types/characters";

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
  webkitOfflineAudioContext?: typeof OfflineAudioContext;
};

type Voice = {
  oscillators: OscillatorNode[];
  sources: AudioBufferSourceNode[];
  gain: GainNode;
  timers: number[];
};

export type ScoreOptions = {
  /** Where the picture is, in seconds. Used when the recording is ready late and has to join mid-scene. */
  position?: () => number;
  /** The bed that rises under the last seconds of the score and remains when it has ended. */
  thenBed?: BedId;
};

type ScoreVoice = {
  buffer: AudioBuffer;
  source: AudioBufferSourceNode;
  gain: GainNode;
  /** Context time at which `offset` seconds of the recording were sent to the output. */
  startedAt: number;
  offset: number;
  thenBed: BedId | null;
  watch: number;
};

/** A recorded score is mastered hot. This seats its loud passages a few decibels above the voices at the default mix. */
const SCORE_LEVEL = 0.8;
/** How long before the end of a score its follow-on bed starts to rise, in seconds. */
const SCORE_HANDOFF = 5;

export type DialogueHooks = {
  onstart?: () => void;
  onend?: () => void;
};

export type DialogueSource = "studio" | "browser" | "silent";

const DEFAULT_MIX: Mix = {
  master: 0.8,
  music: 0.62,
  dialogue: 0.9,
  sfx: 0.75,
  muted: false,
};

/** Chord progressions (Hz) for the beds that behave like a score rather than a room tone. */
const PROGRESSIONS: Partial<Record<BedId, number[][]>> = {
  redemption: [
    [261.63, 329.63, 392.0, 523.25],
    [293.66, 369.99, 440.0, 587.33],
    [329.63, 415.3, 493.88, 659.26],
    [349.23, 440.0, 523.25, 698.46],
  ],
  probation: [
    [220.0, 277.18, 329.63, 440.0],
    [196.0, 246.94, 293.66, 392.0],
    [174.61, 220.0, 261.63, 349.23],
    [196.0, 246.94, 311.13, 392.0],
  ],
  warning: [
    [55.0, 110.0, 130.81, 164.81],
    [51.91, 103.83, 123.47, 155.56],
    [49.0, 98.0, 116.54, 146.83],
    [55.0, 110.0, 138.59, 164.81],
  ],
  court: [
    [98.0, 146.83, 196.0, 246.94],
    [87.31, 130.81, 174.61, 220.0],
    [98.0, 146.83, 196.0, 261.63],
    [110.0, 164.81, 220.0, 277.18],
  ],
  earth: [
    [220.0, 277.18, 329.63, 440.0],
    [246.94, 293.66, 369.99, 493.88],
    [196.0, 246.94, 293.66, 392.0],
    [220.0, 277.18, 349.23, 440.0],
  ],
};

function brownNoise(ctx: AudioContext) {
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  return buffer;
}

function splitSentences(text: string) {
  const parts = text.match(/[^.!?…]+[.!?…]+["”']?|[^.!?…]+$/g) ?? [text];
  return parts.map((part) => part.trim()).filter(Boolean);
}

export class AudioEngine {
  private prefs: Mix = { ...DEFAULT_MIX };
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private music: GainNode | null = null;
  private sfx: GainNode | null = null;
  private bed: Voice | null = null;
  private bedId: BedId | null = null;
  private scoreVoice: ScoreVoice | null = null;
  private scoreBuffers = new Map<string, AudioBuffer>();
  private scoreLoads = new Map<string, Promise<boolean>>();
  private scoreRequest = 0;
  private noise: AudioBuffer | null = null;
  private ducked = false;
  private dialogueEl: HTMLAudioElement | null = null;
  private dialogueUrl: string | null = null;
  private dialogueHooks: DialogueHooks | null = null;
  private utteranceQueue: SpeechSynthesisUtterance[] = [];
  private speechActive = false;
  private pausedByVisibility = false;
  private voicesCache: SpeechSynthesisVoice[] = [];
  private generation = 0;

  constructor() {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      const refresh = () => {
        this.voicesCache = window.speechSynthesis.getVoices();
      };
      refresh();
      window.speechSynthesis.addEventListener?.("voiceschanged", refresh);
    }
  }

  /* ------------------------------------------------------------------ mix */

  setMix(prefs: Mix) {
    this.prefs = { ...prefs };
    this.applyGains();
    if (this.dialogueEl) this.dialogueEl.volume = this.dialogueLevel();
    if (prefs.muted || prefs.dialogue <= 0.01 || prefs.master <= 0.01) this.stopSpeech();
    // A context that was left asleep while muted has to wake when the sound comes back.
    if (!prefs.muted && this.ctx?.state === "suspended" && typeof document !== "undefined" && !document.hidden) void this.ctx.resume();
  }

  get mix() {
    return { ...this.prefs };
  }

  unlock() {
    const ctx = this.context();
    if (ctx && ctx.state === "suspended") void ctx.resume();
    // Priming a silent utterance lets some mobile browsers speak later without a fresh gesture.
    if (typeof window !== "undefined" && window.speechSynthesis && this.voicesCache.length === 0) {
      this.voicesCache = window.speechSynthesis.getVoices();
    }
  }

  suspend() {
    if (this.ctx && this.ctx.state === "running") void this.ctx.suspend();
    if (this.isDialogueActive()) {
      this.pausedByVisibility = true;
      this.pauseDialogue();
    }
  }

  resumeIfAudible() {
    // A playing score is also the clock of its scene, so it resumes even when the sound is muted.
    if ((!this.prefs.muted || this.scoreVoice) && this.ctx && this.ctx.state === "suspended") void this.ctx.resume();
    if (this.pausedByVisibility) {
      this.pausedByVisibility = false;
      this.resumeDialogue();
    }
  }

  /* ------------------------------------------------------------------ beds */

  playBed(id: BedId) {
    if (id === this.bedId && (id === "silence" || id === "verdict" || this.bed)) return;
    this.stopBed(id === "silence" || id === "verdict" ? 0.15 : 0.9);
    this.bedId = id;
    if (id === "silence" || id === "verdict") return;
    const ctx = this.context();
    if (!ctx || !this.music) return;
    if (ctx.state === "suspended") void ctx.resume();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.connect(this.music);
    const voice: Voice = { oscillators: [], sources: [], gain, timers: [] };
    this.bed = voice;
    gain.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 2.2);
    this.shapeBed(id, ctx, voice);
  }

  get currentBed() {
    return this.bedId;
  }

  stopBed(fade = 0.6) {
    const ctx = this.ctx;
    const voice = this.bed;
    this.bed = null;
    if (!ctx || !voice) return;
    const stopAt = ctx.currentTime + fade;
    voice.gain.gain.cancelScheduledValues(ctx.currentTime);
    voice.gain.gain.setValueAtTime(voice.gain.gain.value, ctx.currentTime);
    voice.gain.gain.linearRampToValueAtTime(0, stopAt);
    for (const timer of voice.timers) window.clearInterval(timer);
    for (const osc of voice.oscillators) {
      try {
        osc.stop(stopAt + 0.05);
      } catch {
        /* already stopped */
      }
    }
    for (const source of voice.sources) {
      try {
        source.stop(stopAt + 0.05);
      } catch {
        /* already stopped */
      }
    }
    window.setTimeout(() => voice.gain.disconnect(), fade * 1000 + 80);
  }

  /* ---------------------------------------------------------------- score */

  /**
   * Fetches and decodes a recorded score ahead of time, so it can start on the frame it is asked for.
   * Safe before the first gesture: decoding needs no sound card, so the real context stays asleep.
   * Resolves to false when the recording cannot be used; the synthesized beds carry the scene then.
   */
  preloadScore(url: string) {
    if (typeof window === "undefined") return Promise.resolve(false);
    let load = this.scoreLoads.get(url);
    if (!load) {
      load = this.loadScore(url);
      this.scoreLoads.set(url, load);
    }
    return load;
  }

  /**
   * Plays a recorded score through the music bus, so voices duck it like any bed. Returns true when it
   * started at once. A recording that is still loading joins when it is ready, at the place `position`
   * reports, and replaces whatever bed was standing in for it.
   */
  playScore(url: string, options: ScoreOptions = {}) {
    this.stopScore(0.4);
    const ctx = this.context();
    if (!ctx || !this.music) return false;
    if (ctx.state === "suspended") void ctx.resume();
    const request = this.scoreRequest;
    const thenBed = options.thenBed ?? null;
    const ready = this.scoreBuffers.get(url);
    if (ready) {
      this.replaceBedWithScore(0.6);
      this.launchScore(ready, 0, thenBed, 0.03);
      return true;
    }
    void this.preloadScore(url).then(() => {
      const buffer = this.scoreBuffers.get(url);
      if (!buffer || this.scoreRequest !== request) return;
      const at = Math.max(0, options.position?.() ?? 0);
      if (at >= buffer.duration - SCORE_HANDOFF) return;
      this.replaceBedWithScore(1.4);
      this.launchScore(buffer, at, thenBed, at < 0.5 ? 0.05 : 1.2);
    });
    return false;
  }

  stopScore(fade = 0.8) {
    // Also withdraws a recording that was asked for and has not arrived yet.
    this.scoreRequest += 1;
    const voice = this.scoreVoice;
    this.scoreVoice = null;
    if (voice) this.retireScore(voice, fade);
  }

  /** Frees a decoded recording. A minute of stereo sound is tens of megabytes; the next preload fetches it again. */
  releaseScore(url: string) {
    this.scoreBuffers.delete(url);
    this.scoreLoads.delete(url);
  }

  get scoreActive() {
    return this.scoreVoice !== null;
  }

  /**
   * Where the score is, in seconds, as it is being heard. Null when no score is running (none
   * playing, or the context asleep), in which case the picture keeps its own time.
   */
  scoreTime() {
    const voice = this.scoreVoice;
    if (!voice || !this.ctx || this.ctx.state !== "running") return null;
    return this.scorePosition(voice);
  }

  /** Moves a playing score to another place, with a crossfade too short to hear as one. */
  seekScore(seconds: number) {
    const voice = this.scoreVoice;
    if (!voice || !this.ctx) return;
    this.scoreVoice = null;
    this.retireScore(voice, 0.08);
    if (seconds >= voice.buffer.duration - 0.1) {
      if (voice.thenBed) this.playBed(voice.thenBed);
      return;
    }
    this.launchScore(voice.buffer, Math.max(0, seconds), voice.thenBed, 0.08);
  }

  private async loadScore(url: string) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`The score could not be fetched (${response.status}).`);
      const bytes = await response.arrayBuffer();
      const Offline = window.OfflineAudioContext || (window as AudioWindow).webkitOfflineAudioContext;
      const decoder: BaseAudioContext | null = this.ctx ?? (Offline ? new Offline(2, 1, 44100) : null);
      if (!decoder) throw new Error("This browser cannot decode audio.");
      this.scoreBuffers.set(url, await decoder.decodeAudioData(bytes));
      return true;
    } catch {
      // Forget the attempt, so a later request can try again.
      this.scoreLoads.delete(url);
      return false;
    }
  }

  private replaceBedWithScore(fade: number) {
    this.stopBed(fade);
    this.bedId = null;
  }

  /** Starts the recording so that `position` seconds of it are what is heard now. */
  private launchScore(buffer: AudioBuffer, position: number, thenBed: BedId | null, fadeIn: number) {
    const ctx = this.ctx;
    if (!ctx || !this.music) return;
    const now = ctx.currentTime;
    // What is scheduled now reaches the loudspeaker a moment later, so the recording starts that far in.
    const offset = Math.min(buffer.duration - 0.05, position + this.outputDelay());
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(SCORE_LEVEL, now + fadeIn);
    gain.connect(this.music);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    const voice: ScoreVoice = { buffer, source, gain, startedAt: now, offset, thenBed, watch: 0 };
    source.onended = () => {
      if (this.scoreVoice !== voice) return;
      this.scoreVoice = null;
      window.clearInterval(voice.watch);
      gain.disconnect();
      if (voice.thenBed) this.playBed(voice.thenBed);
    };
    source.start(now, offset);
    if (thenBed) {
      // The hand-off follows the audio clock, not a timer: a hidden tab pauses the score, and the bed waits with it.
      voice.watch = window.setInterval(() => {
        if (this.scoreVoice !== voice) {
          window.clearInterval(voice.watch);
          return;
        }
        if (this.scorePosition(voice) < buffer.duration - SCORE_HANDOFF) return;
        window.clearInterval(voice.watch);
        voice.thenBed = null;
        this.playBed(thenBed);
      }, 400);
    }
    this.scoreVoice = voice;
  }

  private retireScore(voice: ScoreVoice, fade: number) {
    window.clearInterval(voice.watch);
    voice.source.onended = null;
    const ctx = this.ctx;
    if (!ctx) return;
    const stopAt = ctx.currentTime + fade;
    voice.gain.gain.cancelScheduledValues(ctx.currentTime);
    voice.gain.gain.setValueAtTime(voice.gain.gain.value, ctx.currentTime);
    voice.gain.gain.linearRampToValueAtTime(0, stopAt);
    try {
      voice.source.stop(stopAt + 0.05);
    } catch {
      /* already stopped */
    }
    window.setTimeout(() => voice.gain.disconnect(), fade * 1000 + 200);
  }

  /**
   * The context's clock runs ahead of the loudspeaker by the output latency: a few hundredths of a
   * second, far more over Bluetooth. What is heard is what the picture has to follow.
   */
  private outputDelay() {
    const ctx = this.ctx;
    if (!ctx) return 0;
    return Math.min(0.4, Math.max(0, ctx.outputLatency || ctx.baseLatency || 0));
  }

  private scorePosition(voice: ScoreVoice) {
    const ctx = this.ctx;
    if (!ctx) return 0;
    return Math.min(voice.buffer.duration, Math.max(0, ctx.currentTime - voice.startedAt + voice.offset - this.outputDelay()));
  }

  /* ------------------------------------------------------------------ sfx */

  impact() {
    const ctx = this.context();
    if (!ctx || !this.sfx || this.prefs.muted) return;
    const time = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(180, time);
    filter.frequency.exponentialRampToValueAtTime(48, time + 1.1);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.85, time + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 1.6);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfx);
    noise.start(time);
    noise.stop(time + 1.7);

    const tone = ctx.createOscillator();
    tone.type = "sine";
    tone.frequency.setValueAtTime(92, time);
    tone.frequency.exponentialRampToValueAtTime(34, time + 1.3);
    const toneGain = ctx.createGain();
    toneGain.gain.setValueAtTime(0.0001, time);
    toneGain.gain.exponentialRampToValueAtTime(0.45, time + 0.05);
    toneGain.gain.exponentialRampToValueAtTime(0.0001, time + 1.8);
    tone.connect(toneGain);
    toneGain.connect(this.sfx);
    tone.start(time);
    tone.stop(time + 1.9);
  }

  tick() {
    const ctx = this.context();
    if (!ctx || !this.sfx || this.prefs.muted) return;
    const time = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = 1400;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
    osc.connect(gain);
    gain.connect(this.sfx);
    osc.start(time);
    osc.stop(time + 0.07);
  }

  /** A soft two-note confirmation, used when a choice is sealed. */
  chime() {
    const ctx = this.context();
    if (!ctx || !this.sfx || this.prefs.muted) return;
    const time = ctx.currentTime;
    [523.25, 783.99].forEach((frequency, index) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = frequency;
      const gain = ctx.createGain();
      const start = time + index * 0.09;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.1);
      osc.connect(gain);
      gain.connect(this.sfx!);
      osc.start(start);
      osc.stop(start + 1.2);
    });
  }

  /** A filtered sweep for scene transitions and hologram activation. */
  sweep(direction: "up" | "down" = "up") {
    const ctx = this.context();
    if (!ctx || !this.sfx || this.prefs.muted) return;
    const time = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer();
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 2.2;
    filter.frequency.setValueAtTime(direction === "up" ? 220 : 2400, time);
    filter.frequency.exponentialRampToValueAtTime(direction === "up" ? 2400 : 220, time + 0.9);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.22, time + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 1.0);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfx);
    source.start(time);
    source.stop(time + 1.1);
  }

  /** Urgent red-signal alert pulses for the interruption scene. */
  alert() {
    const ctx = this.context();
    if (!ctx || !this.sfx || this.prefs.muted) return;
    const time = ctx.currentTime;
    [0, 0.46, 0.92].forEach((offset) => {
      const start = time + offset;
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(780, start);
      osc.frequency.linearRampToValueAtTime(660, start + 0.26);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 920;
      filter.Q.value = 6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.26, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfx!);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  /** A rising swell with a warm chord sting for the title reveal. */
  reveal() {
    const ctx = this.context();
    if (!ctx || !this.sfx || this.prefs.muted) return;
    const time = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer();
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(200, time);
    filter.frequency.exponentialRampToValueAtTime(3200, time + 1.4);
    const swell = ctx.createGain();
    swell.gain.setValueAtTime(0.0001, time);
    swell.gain.exponentialRampToValueAtTime(0.14, time + 1.1);
    swell.gain.exponentialRampToValueAtTime(0.0001, time + 1.9);
    source.connect(filter);
    filter.connect(swell);
    swell.connect(this.sfx);
    source.start(time);
    source.stop(time + 2.0);
    [261.63, 392.0, 523.25].forEach((frequency, index) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = frequency;
      const gain = ctx.createGain();
      const start = time + 0.7 + index * 0.05;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.5);
      osc.connect(gain);
      gain.connect(this.sfx!);
      osc.start(start);
      osc.stop(start + 1.6);
    });
  }

  /* -------------------------------------------------------------- dialogue */

  /** Plays a pre-generated line. Returns false when the engine will not produce sound. */
  playFile(url: string, hooks?: DialogueHooks) {
    if (typeof window === "undefined") return false;
    if (this.prefs.muted || this.prefs.master <= 0.01 || this.prefs.dialogue <= 0.01) {
      hooks?.onend?.();
      return false;
    }
    this.stopSpeech();
    const generation = ++this.generation;
    const audio = new Audio(url);
    audio.preload = "auto";
    audio.volume = this.dialogueLevel();
    this.dialogueEl = audio;
    this.dialogueUrl = url;
    this.dialogueHooks = hooks ?? null;
    const finish = () => {
      if (this.generation !== generation) return;
      this.dialogueEl = null;
      this.dialogueUrl = null;
      this.dialogueHooks = null;
      this.duck(false);
      hooks?.onend?.();
    };
    audio.onplaying = () => {
      if (this.generation !== generation) return;
      this.duck(true);
      hooks?.onstart?.();
    };
    audio.onended = finish;
    audio.onerror = finish;
    audio.onabort = finish;
    void audio.play().catch(finish);
    return true;
  }

  speak(text: string, profile: VoiceProfile, hooks?: DialogueHooks) {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      hooks?.onend?.();
      return false;
    }
    if (this.prefs.muted || this.prefs.master <= 0.01 || this.prefs.dialogue <= 0.01) {
      hooks?.onend?.();
      return false;
    }
    this.stopSpeech();
    const generation = ++this.generation;
    const synth = window.speechSynthesis;
    const voice = this.pickVoice(profile);
    const chunks = splitSentences(text);
    let started = false;
    const finish = () => {
      if (this.generation !== generation) return;
      this.speechActive = false;
      this.utteranceQueue = [];
      this.duck(false);
      hooks?.onend?.();
    };
    this.utteranceQueue = chunks.map((chunk, index) => {
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.rate = profile.rate;
      utterance.pitch = profile.pitch;
      utterance.volume = this.dialogueLevel();
      utterance.lang = voice?.lang ?? "en-GB";
      if (voice) utterance.voice = voice;
      utterance.onstart = () => {
        if (this.generation !== generation || started) return;
        started = true;
        this.duck(true);
        hooks?.onstart?.();
      };
      utterance.onerror = (event) => {
        if (event.error === "interrupted" || event.error === "canceled") return;
        finish();
      };
      if (index === chunks.length - 1) utterance.onend = finish;
      return utterance;
    });
    this.speechActive = true;
    for (const utterance of this.utteranceQueue) synth.speak(utterance);
    return true;
  }

  /** Plays an already prepared element, for example studio speech fetched from the voice route. */
  speakWithAudio(audio: HTMLAudioElement, hooks?: DialogueHooks) {
    this.stopSpeech();
    const generation = ++this.generation;
    this.dialogueEl = audio;
    this.dialogueHooks = hooks ?? null;
    audio.volume = this.dialogueLevel();
    const finish = () => {
      if (this.generation !== generation) return;
      this.dialogueEl = null;
      this.duck(false);
      hooks?.onend?.();
    };
    audio.onplaying = () => {
      if (this.generation !== generation) return;
      this.duck(true);
      hooks?.onstart?.();
    };
    audio.onended = finish;
    audio.onerror = finish;
    void audio.play().catch(finish);
  }

  stopSpeech() {
    this.generation += 1;
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    this.speechActive = false;
    this.utteranceQueue = [];
    if (this.dialogueEl) {
      const element = this.dialogueEl;
      this.dialogueEl = null;
      element.onended = null;
      element.onerror = null;
      element.onplaying = null;
      element.pause();
      element.removeAttribute("src");
      element.load();
    }
    if (this.dialogueUrl?.startsWith("blob:")) URL.revokeObjectURL(this.dialogueUrl);
    this.dialogueUrl = null;
    this.dialogueHooks = null;
    this.duck(false);
  }

  pauseDialogue() {
    if (this.dialogueEl && !this.dialogueEl.paused) this.dialogueEl.pause();
    if (this.speechActive && typeof window !== "undefined" && window.speechSynthesis?.speaking) window.speechSynthesis.pause();
  }

  resumeDialogue() {
    if (this.dialogueEl && this.dialogueEl.paused && this.dialogueEl.currentTime > 0) void this.dialogueEl.play().catch(() => {});
    if (this.speechActive && typeof window !== "undefined" && window.speechSynthesis?.paused) window.speechSynthesis.resume();
  }

  isDialogueActive() {
    return Boolean(this.dialogueEl) || this.speechActive;
  }

  /* -------------------------------------------------------------- internals */

  private dialogueLevel() {
    return this.prefs.muted ? 0 : Math.min(1, this.prefs.master * this.prefs.dialogue);
  }

  private pickVoice(profile: VoiceProfile) {
    if (typeof window === "undefined" || !window.speechSynthesis) return null;
    if (this.voicesCache.length === 0) this.voicesCache = window.speechSynthesis.getVoices();
    const voices = this.voicesCache.filter((voice) => voice.lang.toLowerCase().startsWith("en"));
    const pattern =
      profile.gender === "female"
        ? /female|woman|zira|samantha|victoria|fiona|hazel|susan|libby|sonia|google uk english female/i
        : profile.gender === "male"
          ? /\bmale\b|david|daniel|george|rishi|ryan|thomas|mark|google uk english male/i
          : /google uk english|english/i;
    const preferred = voices.find((voice) => pattern.test(`${voice.name} ${voice.voiceURI}`));
    return preferred ?? voices.find((voice) => voice.default) ?? voices[0] ?? null;
  }

  private duck(active: boolean) {
    if (this.ducked === active) return;
    this.ducked = active;
    this.applyGains();
  }

  private context() {
    if (typeof window === "undefined") return null;
    if (this.ctx) return this.ctx;
    const ctor = window.AudioContext || (window as AudioWindow).webkitAudioContext;
    if (!ctor) return null;
    const ctx = new ctor();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.music = ctx.createGain();
    this.sfx = ctx.createGain();
    this.music.connect(this.master);
    this.sfx.connect(this.master);
    this.master.connect(ctx.destination);
    this.applyGains();
    return ctx;
  }

  private applyGains() {
    if (!this.ctx || !this.master || !this.music || !this.sfx) return;
    const now = this.ctx.currentTime;
    const audible = this.prefs.muted ? 0 : this.prefs.master;
    const musicLevel = audible * this.prefs.music * (this.ducked ? 0.3 : 1);
    this.master.gain.cancelScheduledValues(now);
    this.music.gain.cancelScheduledValues(now);
    this.sfx.gain.cancelScheduledValues(now);
    this.master.gain.linearRampToValueAtTime(audible, now + 0.08);
    this.music.gain.linearRampToValueAtTime(musicLevel, now + (this.ducked ? 0.25 : 0.9));
    this.sfx.gain.linearRampToValueAtTime(audible * this.prefs.sfx, now + 0.08);
  }

  private noiseBuffer() {
    if (!this.ctx) throw new Error("Audio context is not ready.");
    if (!this.noise) this.noise = brownNoise(this.ctx);
    return this.noise;
  }

  private tone(ctx: AudioContext, voice: Voice, frequency: number, type: OscillatorType, level: number, detune = 0) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    osc.detune.value = detune;
    const gain = ctx.createGain();
    gain.gain.value = level;
    osc.connect(gain);
    gain.connect(voice.gain);
    osc.start();
    voice.oscillators.push(osc);
    return osc;
  }

  /** Slow amplitude movement so a sustained tone breathes instead of droning. */
  private breathe(ctx: AudioContext, voice: Voice, target: GainNode, rate: number, depth: number) {
    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = rate;
    const amount = ctx.createGain();
    amount.gain.value = depth;
    lfo.connect(amount);
    amount.connect(target.gain);
    lfo.start();
    voice.oscillators.push(lfo);
  }

  private air(ctx: AudioContext, voice: Voice, level: number, cutoff: number) {
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer();
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.value = level;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(voice.gain);
    source.start();
    voice.sources.push(source);
    this.breathe(ctx, voice, gain, 0.07, level * 0.35);
  }

  /** Four sustained voices stepping through a chord progression. */
  private score(ctx: AudioContext, voice: Voice, id: BedId, level: number, type: OscillatorType, period = 7000) {
    const chords = PROGRESSIONS[id];
    if (!chords) return;
    const oscillators = chords[0].map((frequency, index) =>
      this.tone(ctx, voice, frequency, index === 0 ? "sine" : type, level * (index === 0 ? 1.3 : 0.75), index * 3 - 4),
    );
    let step = 0;
    const timer = window.setInterval(() => {
      step = (step + 1) % chords.length;
      chords[step].forEach((frequency, index) => {
        oscillators[index]?.frequency.setTargetAtTime(frequency, ctx.currentTime, 1.4);
      });
    }, period);
    voice.timers.push(timer);
  }

  private shapeBed(id: BedId, ctx: AudioContext, voice: Voice) {
    switch (id) {
      case "void":
        this.air(ctx, voice, 0.22, 180);
        this.tone(ctx, voice, 55, "sine", 0.08);
        this.tone(ctx, voice, 82.5, "sine", 0.03, 6);
        break;
      case "earth":
        this.air(ctx, voice, 0.07, 900);
        this.score(ctx, voice, "earth", 0.022, "triangle", 8000);
        break;
      case "court":
        this.air(ctx, voice, 0.05, 500);
        this.score(ctx, voice, "court", 0.03, "triangle", 9000);
        break;
      case "witness":
        this.air(ctx, voice, 0.07, 700);
        this.tone(ctx, voice, 174.61, "sine", 0.035);
        this.tone(ctx, voice, 220, "triangle", 0.02);
        this.tone(ctx, voice, 261.63, "sine", 0.012, 5);
        break;
      case "prosecution": {
        this.air(ctx, voice, 0.06, 240);
        this.tone(ctx, voice, 73.42, "sawtooth", 0.015);
        this.tone(ctx, voice, 110, "sine", 0.04);
        const pulse = window.setInterval(() => {
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          osc.type = "sine";
          osc.frequency.setValueAtTime(70, now);
          osc.frequency.exponentialRampToValueAtTime(40, now + 0.35);
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(0.5, now + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
          osc.connect(gain);
          gain.connect(voice.gain);
          osc.start(now);
          osc.stop(now + 0.55);
        }, 2400);
        voice.timers.push(pulse);
        break;
      }
      case "defence":
        this.air(ctx, voice, 0.04, 1200);
        this.tone(ctx, voice, 261.63, "triangle", 0.03);
        this.tone(ctx, voice, 329.63, "sine", 0.02);
        this.tone(ctx, voice, 392, "sine", 0.012, -4);
        break;
      case "time": {
        this.tone(ctx, voice, 130.81, "sine", 0.03);
        this.tone(ctx, voice, 196, "triangle", 0.015, -8);
        const timer = window.setInterval(() => this.tick(), 900);
        voice.timers.push(timer);
        break;
      }
      case "chronos":
        this.air(ctx, voice, 0.03, 1800);
        this.tone(ctx, voice, 440, "sine", 0.015);
        this.tone(ctx, voice, 444, "sine", 0.012);
        this.tone(ctx, voice, 880, "sine", 0.004, 7);
        break;
      case "redemption":
        this.air(ctx, voice, 0.04, 1400);
        this.score(ctx, voice, "redemption", 0.03, "triangle", 6500);
        break;
      case "probation":
        this.air(ctx, voice, 0.045, 800);
        this.score(ctx, voice, "probation", 0.028, "sine", 7500);
        break;
      case "warning":
        this.air(ctx, voice, 0.08, 220);
        this.score(ctx, voice, "warning", 0.045, "triangle", 8500);
        break;
      default:
        break;
    }
  }
}

let engine: AudioEngine | null = null;

export function getAudioEngine() {
  if (!engine) engine = new AudioEngine();
  return engine;
}
