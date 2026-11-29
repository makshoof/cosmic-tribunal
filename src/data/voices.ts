import type { CharacterId } from "@/types/characters";

/**
 * Studio voice casting for the ElevenLabs text-to-speech integration.
 *
 * These are premade library voice ids. They are not secrets. The API key that
 * authorises their use is read only on the server (ELEVENLABS_API_KEY).
 *
 * The folder is where pre-generated lines are stored under public/audio/dialogue/.
 */
export type StudioVoice = {
  voiceId: string;
  folder: string;
  settings: {
    stability: number;
    similarity_boost: number;
    style: number;
    use_speaker_boost: boolean;
    speed: number;
  };
};

export const STUDIO_MODEL = "eleven_multilingual_v2";

export const studioVoices: Record<CharacterId, StudioVoice> = {
  narrator: {
    voiceId: "JBFqnCBsd6RMkjVDRZzb",
    folder: "narrator",
    settings: { stability: 0.62, similarity_boost: 0.8, style: 0.18, use_speaker_boost: true, speed: 0.88 },
  },
  aurelion: {
    voiceId: "nPczCjzI2devNBz1zQrb",
    folder: "aurelion",
    settings: { stability: 0.66, similarity_boost: 0.85, style: 0.22, use_speaker_boost: true, speed: 0.84 },
  },
  vexar: {
    voiceId: "onwK4e9ZLuTAKqWW03F9",
    folder: "vexar",
    settings: { stability: 0.74, similarity_boost: 0.82, style: 0.1, use_speaker_boost: true, speed: 0.9 },
  },
  elian: {
    voiceId: "CwhRBWXzGAHq8TQ4Fs17",
    folder: "elian",
    settings: { stability: 0.42, similarity_boost: 0.8, style: 0.42, use_speaker_boost: true, speed: 0.98 },
  },
  chronos: {
    voiceId: "SAz9YHcvj6GT2YYXdXww",
    folder: "chronos",
    settings: { stability: 0.92, similarity_boost: 0.7, style: 0, use_speaker_boost: false, speed: 0.96 },
  },
  terra: {
    voiceId: "pFZP5JQG7iQjIQuC4Bku",
    folder: "terra",
    settings: { stability: 0.48, similarity_boost: 0.82, style: 0.32, use_speaker_boost: true, speed: 0.9 },
  },
  future: {
    voiceId: "cgSgspJ2msm6clMCkdW9",
    folder: "future-generation",
    settings: { stability: 0.4, similarity_boost: 0.8, style: 0.5, use_speaker_boost: true, speed: 0.98 },
  },
  forest: {
    voiceId: "pqHfZKP75CvOlQylNhV4",
    folder: "witnesses",
    settings: { stability: 0.6, similarity_boost: 0.8, style: 0.2, use_speaker_boost: true, speed: 0.86 },
  },
  ocean: {
    voiceId: "Xb7hH8MSUJpSbSDYk0k2",
    folder: "witnesses",
    settings: { stability: 0.55, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true, speed: 0.88 },
  },
  atmosphere: {
    voiceId: "EXAVITQu4vr4xnSDxMaL",
    folder: "witnesses",
    settings: { stability: 0.58, similarity_boost: 0.78, style: 0.2, use_speaker_boost: true, speed: 0.92 },
  },
  extinct: {
    voiceId: "cjVigY5qzO86Huf0OWal",
    folder: "witnesses",
    settings: { stability: 0.66, similarity_boost: 0.78, style: 0.14, use_speaker_boost: false, speed: 0.84 },
  },
};
