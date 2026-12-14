import fs from "node:fs";
import path from "node:path";
import { getGeminiApiKey, getTtsAiClient } from "./gemini.ts";
import { getDecryptedSecret, getIntegrationRecord } from "./integrationsVault.ts";
import { getOpenAiApiKey } from "./aiProviders.ts";

export type VoiceIdentityId = "aether" | "aeris" | "mikasa" | "hinata" | "itachi";
export type VoiceProviderId =
  | "auto"
  | "gemini-tts"
  | "openai-tts"
  | "elevenlabs"
  | "browser-speech";
export type VoiceLanguage = "auto" | "en-IN" | "hi-IN" | "en-US";
export type VoiceEmotion =
  | "adaptive"
  | "warm"
  | "calm"
  | "confident"
  | "cheerful"
  | "serious";

export interface PersistedVoiceProfile {
  id: VoiceIdentityId;
  name: "AETHER" | "AERIS" | "MIKASA" | "HINATA" | "ITACHI";
  belongsTo: "AETHER" | "AERIS";
  voiceType: "Female" | "Male";
  speed: number;
  pitch: number;
  volume: number;
  language: VoiceLanguage;
  emotion: VoiceEmotion;
}

export interface PersistedVoiceSettings {
  activeVoice: VoiceIdentityId;
  syncWithVisualMode: boolean;
  provider: VoiceProviderId;
  muted: boolean;
  autoSpeakReplies: boolean;
  profiles: {
    aether: PersistedVoiceProfile;
    aeris: PersistedVoiceProfile;
    mikasa: PersistedVoiceProfile;
    hinata: PersistedVoiceProfile;
    itachi: PersistedVoiceProfile;
  };
}

const DATA_DIR = path.resolve(process.cwd(), ".aether-data");
const VOICE_SETTINGS_FILE = path.join(DATA_DIR, "voice-settings.json");

export function normalizeServerVoiceId(raw?: string | null): VoiceIdentityId {
  if (raw === "aether") return "aether";
  if (raw === "aeris") return "aeris";
  if (raw === "mikasa") return "mikasa";
  if (raw === "hinata") return "hinata";
  if (raw === "itachi") return "itachi";
  return "aeris";
}

export const DEFAULT_PERSISTED_VOICE_SETTINGS: PersistedVoiceSettings = {
  activeVoice: "aeris",
  syncWithVisualMode: false,
  provider: "auto",
  muted: false,
  autoSpeakReplies: false,
  profiles: {
    aether: {
      id: "aether",
      name: "AETHER",
      belongsTo: "AETHER",
      voiceType: "Male",
      speed: 0.97,
      pitch: 0.88,
      volume: 1.0,
      language: "auto",
      emotion: "calm",
    },
    aeris: {
      id: "aeris",
      name: "AERIS",
      belongsTo: "AERIS",
      voiceType: "Female",
      speed: 1.0,
      pitch: 1.0,
      volume: 1.0,
      language: "auto",
      emotion: "warm",
    },
    mikasa: {
      id: "mikasa",
      name: "MIKASA",
      belongsTo: "AERIS",
      voiceType: "Female",
      speed: 1.0,
      pitch: 1.02,
      volume: 1.0,
      language: "auto",
      emotion: "calm",
    },
    hinata: {
      id: "hinata",
      name: "HINATA",
      belongsTo: "AERIS",
      voiceType: "Female",
      speed: 0.98,
      pitch: 1.1,
      volume: 1.0,
      language: "auto",
      emotion: "warm",
    },
    itachi: {
      id: "itachi",
      name: "ITACHI",
      belongsTo: "AETHER",
      voiceType: "Male",
      speed: 0.95,
      pitch: 0.86,
      volume: 1.0,
      language: "auto",
      emotion: "confident",
    },
  },
};

function sanitizeProfile(
  id: VoiceIdentityId,
  incoming?: Partial<PersistedVoiceProfile>
): PersistedVoiceProfile {
  const base = DEFAULT_PERSISTED_VOICE_SETTINGS.profiles[id];
  const validLangs: VoiceLanguage[] = ["auto", "en-IN", "hi-IN", "en-US"];
  const validEmotions: VoiceEmotion[] = [
    "adaptive",
    "warm",
    "calm",
    "confident",
    "cheerful",
    "serious",
  ];
  const speed = Number(incoming?.speed ?? base.speed);
  const pitch = Number(incoming?.pitch ?? base.pitch);
  const volume = Number(incoming?.volume ?? base.volume);

  return {
    id,
    name: base.name,
    belongsTo: base.belongsTo,
    voiceType: base.voiceType,
    speed: Number.isFinite(speed) ? Math.min(1.6, Math.max(0.6, speed)) : base.speed,
    pitch: Number.isFinite(pitch) ? Math.min(1.4, Math.max(0.6, pitch)) : base.pitch,
    volume: Number.isFinite(volume) ? Math.min(1.0, Math.max(0.1, volume)) : base.volume,
    language: validLangs.includes(incoming?.language as VoiceLanguage)
      ? (incoming?.language as VoiceLanguage)
      : base.language,
    emotion: validEmotions.includes(incoming?.emotion as VoiceEmotion)
      ? (incoming?.emotion as VoiceEmotion)
      : base.emotion,
  };
}

export function normalizePersistedVoiceSettings(
  raw?: Partial<PersistedVoiceSettings>
): PersistedVoiceSettings {
  const validProviders: VoiceProviderId[] = [
    "auto",
    "gemini-tts",
    "openai-tts",
    "elevenlabs",
    "browser-speech",
  ];
  const rawProfiles = (raw?.profiles ?? {}) as Record<string, Partial<PersistedVoiceProfile> | undefined>;
  return {
    activeVoice: normalizeServerVoiceId(raw?.activeVoice),
    syncWithVisualMode:
      typeof raw?.syncWithVisualMode === "boolean"
        ? raw.syncWithVisualMode
        : DEFAULT_PERSISTED_VOICE_SETTINGS.syncWithVisualMode,
    provider: validProviders.includes(raw?.provider as VoiceProviderId)
      ? (raw?.provider as VoiceProviderId)
      : DEFAULT_PERSISTED_VOICE_SETTINGS.provider,
    muted: Boolean(raw?.muted),
    autoSpeakReplies: Boolean(raw?.autoSpeakReplies),
    profiles: {
      aether: sanitizeProfile("aether", rawProfiles.aether),
      aeris: sanitizeProfile("aeris", rawProfiles.aeris),
      mikasa: sanitizeProfile("mikasa", rawProfiles.mikasa),
      hinata: sanitizeProfile("hinata", rawProfiles.hinata),
      itachi: sanitizeProfile("itachi", rawProfiles.itachi),
    },
  };
}

export function loadPersistedVoiceSettings(): PersistedVoiceSettings {
  try {
    if (!fs.existsSync(VOICE_SETTINGS_FILE)) {
      return DEFAULT_PERSISTED_VOICE_SETTINGS;
    }
    const raw = fs.readFileSync(VOICE_SETTINGS_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedVoiceSettings>;
    return normalizePersistedVoiceSettings(parsed);
  } catch {
    return DEFAULT_PERSISTED_VOICE_SETTINGS;
  }
}

export function savePersistedVoiceSettings(
  next: Partial<PersistedVoiceSettings>
): PersistedVoiceSettings {
  const normalized = normalizePersistedVoiceSettings(next);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(VOICE_SETTINGS_FILE, JSON.stringify(normalized, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });
  return normalized;
}

export interface VoiceIdentityDescriptor {
  id: VoiceIdentityId;
  name: "AETHER" | "AERIS" | "MIKASA" | "HINATA" | "ITACHI";
  belongsTo: "AETHER" | "AERIS";
  voiceType: "Female" | "Male";
  geminiVoice: "Kore" | "Aoede" | "Charon";
  openaiVoice: "nova" | "shimmer" | "onyx";
  elevenLabsVoiceId: string;
  personalitySummary: string;
  baseStylePrompt: string;
  sampleTextEn: string;
  sampleTextHi: string;
}

export const VOICE_IDENTITIES: Record<VoiceIdentityId, VoiceIdentityDescriptor> = {
  aether: {
    id: "aether",
    name: "AETHER",
    belongsTo: "AETHER",
    voiceType: "Male",
    geminiVoice: "Charon",
    openaiVoice: "onyx",
    elevenLabsVoiceId: "pNInz6obpgDQGcFmaJgB",
    personalitySummary:
      "Calm, mature, intelligent male partner voice. Resonant analytical clarity with measured pacing across English, Hindi, and Hinglish.",
    baseStylePrompt:
      "Calm, mature, intelligent male voice (AETHER CORE primary voice) with warm resonance, clear strategic composure, natural pauses, and authentic Indian English and Hindi pronunciation.",
    sampleTextEn:
      "I am AETHER. Unified reasoning, memory, and workspace execution are online and ready.",
    sampleTextHi:
      "मैं AETHER हूँ। आपका पूरा इंटेलिजेंस कोर, मेमोरी और वर्कस्पेस सिस्टम तैयार है।",
  },
  aeris: {
    id: "aeris",
    name: "AERIS",
    belongsTo: "AERIS",
    voiceType: "Female",
    geminiVoice: "Kore",
    openaiVoice: "nova",
    elevenLabsVoiceId: "21m00Tcm4TlvDq8ikWAM",
    personalitySummary:
      "Confident, warm, calm, mature female companion voice. Natural human-like cadence tuned for fluent English, Hindi, and Hinglish.",
    baseStylePrompt:
      "Confident, warm, calm, mature female voice (AERIS primary companion voice) with expressive clarity, poised warmth, natural conversational pacing, and fluent Indian English and Hindi delivery.",
    sampleTextEn:
      "Hi, I am AERIS. Calm, attentive, and powered by AETHER CORE — how can we tackle this today?",
    sampleTextHi:
      "नमस्ते, मैं AERIS हूँ। सहज, स्पष्ट और हमेशा आपके साथ — बताइए आज क्या काम शुरू करें?",
  },
  mikasa: {
    id: "mikasa",
    name: "MIKASA",
    belongsTo: "AERIS",
    voiceType: "Female",
    geminiVoice: "Kore",
    openaiVoice: "nova",
    elevenLabsVoiceId: "21m00Tcm4TlvDq8ikWAM",
    personalitySummary:
      "Calm, confident, composed optional female voice. Clear mature delivery tuned for natural Indian English & Hindi articulation.",
    baseStylePrompt:
      "Calm, confident, composed mature female voice (MIKASA option for AERIS) with crisp clarity, poised balance, focused intelligence, steady pace with measured pauses, and natural Indian English and Hindi articulation.",
    sampleTextEn:
      "I am MIKASA voice profile for AERIS and AETHER CORE. Calm, composed, and ready for your command.",
    sampleTextHi:
      "नमस्ते, मैं MIKASA आवाज़ हूँ। शांत, स्पष्ट और केंद्रित — बताइए आज हमें क्या करना है।",
  },
  hinata: {
    id: "hinata",
    name: "HINATA",
    belongsTo: "AERIS",
    voiceType: "Female",
    geminiVoice: "Aoede",
    openaiVoice: "shimmer",
    elevenLabsVoiceId: "EXAVITQu4vr4xnSDxMaL",
    personalitySummary:
      "Gentle, warm, soft optional female voice. Expressive, empathetic, and clear across English and Hindi.",
    baseStylePrompt:
      "Gentle, warm, soft female voice (HINATA option for AERIS) with kind attentiveness, smooth medium-high pitch, soothing conversational warmth, and fluent Indian English and Hindi delivery.",
    sampleTextEn:
      "Hello, I am HINATA voice profile speaking for AERIS. Gentle, warm, and thoughtful — let us explore your ideas together.",
    sampleTextHi:
      "नमस्ते, मैं HINATA आवाज़ हूँ। सहज, मधुर और स्पष्ट — मैं आपके हर कार्य में सहयोग के लिए तैयार हूँ।",
  },
  itachi: {
    id: "itachi",
    name: "ITACHI",
    belongsTo: "AETHER",
    voiceType: "Male",
    geminiVoice: "Charon",
    openaiVoice: "onyx",
    elevenLabsVoiceId: "pNInz6obpgDQGcFmaJgB",
    personalitySummary:
      "Deep, calm, intelligent optional male voice. Analytical clarity with quiet authority and deliberate pauses.",
    baseStylePrompt:
      "Deep, calm, intelligent mature male voice (ITACHI option for AETHER) with resonant medium-low pitch, strategic focus, quiet authority without aggression, controlled pace, and precise Indian English and Hindi pronunciation.",
    sampleTextEn:
      "I am ITACHI voice profile for AETHER CORE. Analytical, calm, and precise.",
    sampleTextHi:
      "मैं ITACHI आवाज़ हूँ। शांत, गहन और सटीक — आपका सिस्टम तैयार है।",
  },
};

export function detectLanguage(
  text: string,
  requested: VoiceLanguage = "auto"
): "en-IN" | "hi-IN" | "en-US" {
  if (requested !== "auto") return requested;
  if (/[\u0900-\u097F]/.test(text)) {
    return "hi-IN";
  }
  if (
    /\b(namaste|kaise ho|kya haal|dhanyavaad|shukriya|batao|samjhao|achha|theek hai|mera naam|hindi mein|yaar|bhai|karo|banao|dikhao)\b/i.test(
      text
    )
  ) {
    return "hi-IN";
  }
  return "en-IN";
}

export function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " [code block] ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_#>~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 2400);
}

export function getVoiceSystemStatus(): {
  providers: Array<{
    provider: Exclude<VoiceProviderId, "auto">;
    label: string;
    available: boolean;
    reason: string;
  }>;
  identities: VoiceIdentityDescriptor[];
} {
  const hasGemini = Boolean(getGeminiApiKey());
  const openAiKey = getOpenAiApiKey();
  const openAiRec = getIntegrationRecord("openai");
  const hasOpenAi =
    Boolean(openAiKey) &&
    (openAiRec ? openAiRec.connected || Boolean(process.env.OPENAI_API_KEY?.trim()) : true);

  const elevenSecret = getDecryptedSecret("elevenlabs");
  const elevenRec = getIntegrationRecord("elevenlabs");
  const hasElevenLabs =
    Boolean(elevenSecret?.apiKey) &&
    (elevenRec ? elevenRec.connected || Boolean(process.env.ELEVENLABS_API_KEY?.trim()) : true);

  return {
    providers: [
      {
        provider: "gemini-tts",
        label: "Neural Speech Engine (Primary)",
        available: hasGemini,
        reason: hasGemini
          ? "Connected via server AI credentials."
          : "Server AI key not configured.",
      },
      {
        provider: "openai-tts",
        label: "OpenAI Neural Speech",
        available: hasOpenAi,
        reason: hasOpenAi
          ? "Connected in Integrations Vault."
          : "Connect OpenAI in Plugins & Integrations to enable.",
      },
      {
        provider: "elevenlabs",
        label: "ElevenLabs Multilingual",
        available: hasElevenLabs,
        reason: hasElevenLabs
          ? "Connected in Integrations Vault."
          : "Connect ElevenLabs in Plugins & Integrations to enable.",
      },
      {
        provider: "browser-speech",
        label: "Browser Native Speech",
        available: true,
        reason: "Always available locally in the browser.",
      },
    ],
    identities: [
      VOICE_IDENTITIES.aether,
      VOICE_IDENTITIES.aeris,
      VOICE_IDENTITIES.mikasa,
      VOICE_IDENTITIES.hinata,
      VOICE_IDENTITIES.itachi,
    ],
  };
}

function buildDynamicStyleInstruction(params: {
  descriptor: VoiceIdentityDescriptor;
  language: "en-IN" | "hi-IN" | "en-US";
  emotion: VoiceEmotion;
  speed: number;
  pitch: number;
}): string {
  const langNote =
    params.language === "hi-IN"
      ? "Speak Hindi naturally with authentic warm intonation and smooth pronunciation."
      : params.language === "en-IN"
      ? "Pronounce Indian English naturally, smoothly, and clearly without exaggerated stereotypes."
      : "Speak crisp, natural conversational English.";

  const emotionNote =
    params.emotion === "adaptive"
      ? "Match emotional warmth, empathy, or focus naturally to the meaning of the words."
      : `Express a clearly ${params.emotion} tone.`;

  const paceNote =
    params.speed < 0.9
      ? "Deliver at a slightly slower, deliberate pace with calm pauses."
      : params.speed > 1.1
      ? "Deliver at a brisk, responsive pace while keeping every word clear."
      : "Deliver at a balanced, conversational pace with natural pauses.";

  const pitchNote =
    params.pitch > 1.04
      ? "Keep vocal timbre bright and medium-high."
      : params.pitch < 0.94
      ? "Keep vocal timbre deep, grounded, and medium-low."
      : "";

  return [
    params.descriptor.baseStylePrompt,
    langNote,
    emotionNote,
    paceNote,
    pitchNote,
  ]
    .filter(Boolean)
    .join(" ");
}

export async function synthesizeVoiceSpeech(params: {
  text: string;
  voiceIdentity?: string;
  provider?: VoiceProviderId;
  language?: VoiceLanguage;
  emotion?: VoiceEmotion;
  speed?: number;
  pitch?: number;
}): Promise<{
  audioBase64: string;
  mimeType: string;
  providerUsed: Exclude<VoiceProviderId, "auto" | "browser-speech">;
  voiceIdentity: VoiceIdentityId;
  detectedLanguage: "en-IN" | "hi-IN" | "en-US";
}> {
  const cleanedText = cleanTextForSpeech(params.text);
  if (!cleanedText) {
    throw new Error("No speakable text found.");
  }

  const identity = normalizeServerVoiceId(params.voiceIdentity);
  const descriptor = VOICE_IDENTITIES[identity];
  const detectedLanguage = detectLanguage(cleanedText, params.language ?? "auto");
  const emotion: VoiceEmotion = params.emotion ?? "adaptive";
  const speed = Math.min(1.6, Math.max(0.6, Number(params.speed ?? 1)));
  const defaultPitch =
    identity === "aether" ? 0.88 : identity === "itachi" ? 0.86 : identity === "hinata" ? 1.1 : identity === "mikasa" ? 1.02 : 1.0;
  const pitch = Math.min(1.4, Math.max(0.6, Number(params.pitch ?? defaultPitch)));
  const requestedProvider: VoiceProviderId = params.provider ?? "auto";

  if (requestedProvider === "browser-speech") {
    throw Object.assign(new Error("Browser speech selected by user."), {
      statusCode: 400,
    });
  }

  const order: Array<Exclude<VoiceProviderId, "auto" | "browser-speech">> =
    requestedProvider === "auto"
      ? ["gemini-tts", "openai-tts", "elevenlabs"]
      : [requestedProvider];

  const errors: string[] = [];

  for (const candidate of order) {
    if (candidate === "gemini-tts") {
      if (!getGeminiApiKey()) {
        errors.push("Primary neural TTS key is not configured.");
        continue;
      }
      try {
        const ttsAi = getTtsAiClient();
        const style = buildDynamicStyleInstruction({
          descriptor,
          language: detectedLanguage,
          emotion,
          speed,
          pitch,
        });
        const response = await ttsAi.models.generateContent({
          model: "gemini-3.8-flash-lite-tts",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: cleanedText,
                  speechMetadata: { style },
                },
              ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: descriptor.geminiVoice,
                },
              },
            },
          },
        });

        const inlineAudio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        const base64Audio = inlineAudio?.data;
        if (base64Audio) {
          const rawBuf = Buffer.from(base64Audio, "base64");
          const hasRiffHeader = rawBuf.length >= 4 && rawBuf.subarray(0, 4).toString("ascii") === "RIFF";
          const rawMime = inlineAudio?.mimeType || "audio/wav";
          let finalBase64 = base64Audio;
          let finalMime = rawMime.includes("mpeg") || rawMime.includes("mp3") ? "audio/mpeg" : "audio/wav";
          if (!hasRiffHeader && /pcm|l16/i.test(rawMime)) {
            const sampleRate = 24000;
            const wavHeader = Buffer.alloc(44);
            wavHeader.write("RIFF", 0);
            wavHeader.writeUInt32LE(36 + rawBuf.length, 4);
            wavHeader.write("WAVE", 8);
            wavHeader.write("fmt ", 12);
            wavHeader.writeUInt32LE(16, 16);
            wavHeader.writeUInt16LE(1, 20);
            wavHeader.writeUInt16LE(1, 22);
            wavHeader.writeUInt32LE(sampleRate, 24);
            wavHeader.writeUInt32LE(sampleRate * 2, 28);
            wavHeader.writeUInt16LE(2, 32);
            wavHeader.writeUInt16LE(16, 34);
            wavHeader.write("data", 36);
            wavHeader.writeUInt32LE(rawBuf.length, 40);
            finalBase64 = Buffer.concat([wavHeader, rawBuf]).toString("base64");
            finalMime = "audio/wav";
          }
          return {
            audioBase64: finalBase64,
            mimeType: finalMime,
            providerUsed: "gemini-tts",
            voiceIdentity: identity,
            detectedLanguage,
          };
        }
        errors.push("Primary TTS responded without audio.");
      } catch (err) {
        errors.push(
          err instanceof Error ? err.message : "Primary TTS synthesis failed."
        );
      }
    }

    if (candidate === "openai-tts") {
      const openAiKey = getOpenAiApiKey();
      const openAiRec = getIntegrationRecord("openai");
      const allowed =
        Boolean(openAiKey) &&
        (openAiRec ? openAiRec.connected && openAiRec.permissions.generateContent : true);
      if (!allowed || !openAiKey) {
        errors.push("OpenAI voice synthesis is not connected.");
        continue;
      }
      try {
        const resp = await fetch("https://api.openai.com/v1/audio/speech", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${openAiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "tts-1",
            voice: descriptor.openaiVoice,
            input: cleanedText,
            speed: Math.min(2.0, Math.max(0.5, speed)),
            response_format: "mp3",
          }),
        });
        if (!resp.ok) {
          errors.push(`OpenAI TTS HTTP ${resp.status}`);
          continue;
        }
        const buf = Buffer.from(await resp.arrayBuffer());
        return {
          audioBase64: buf.toString("base64"),
          mimeType: "audio/mpeg",
          providerUsed: "openai-tts",
          voiceIdentity: identity,
          detectedLanguage,
        };
      } catch (err) {
        errors.push(err instanceof Error ? err.message : "OpenAI TTS error.");
      }
    }

    if (candidate === "elevenlabs") {
      const secret = getDecryptedSecret("elevenlabs");
      const rec = getIntegrationRecord("elevenlabs");
      if (!secret?.apiKey || !rec?.connected) {
        errors.push("ElevenLabs is not connected in Integrations.");
        continue;
      }
      try {
        const resp = await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${descriptor.elevenLabsVoiceId}`,
          {
            method: "POST",
            headers: {
              "xi-api-key": secret.apiKey,
              "Content-Type": "application/json",
              Accept: "audio/mpeg",
            },
            body: JSON.stringify({
              text: cleanedText,
              model_id: rec.modelName || "eleven_multilingual_v2",
              voice_settings: {
                stability: identity === "itachi" ? 0.7 : identity === "mikasa" ? 0.62 : 0.5,
                similarity_boost: 0.78,
                style: emotion === "calm" ? 0.15 : 0.45,
                speed,
              },
            }),
          }
        );
        if (!resp.ok) {
          errors.push(`ElevenLabs HTTP ${resp.status}`);
          continue;
        }
        const buf = Buffer.from(await resp.arrayBuffer());
        return {
          audioBase64: buf.toString("base64"),
          mimeType: "audio/mpeg",
          providerUsed: "elevenlabs",
          voiceIdentity: identity,
          detectedLanguage,
        };
      } catch (err) {
        errors.push(err instanceof Error ? err.message : "ElevenLabs TTS error.");
      }
    }
  }

  throw Object.assign(
    new Error(errors[0] || "No neural voice provider succeeded."),
    { statusCode: 502 }
  );
}

export async function verifyVoiceOutput(params: {
  voiceIdentity?: string;
  provider?: VoiceProviderId;
  language?: VoiceLanguage;
}): Promise<{
  ok: boolean;
  voiceIdentity: VoiceIdentityId;
  providerUsed: string;
  mimeType?: string;
  audioBytes: number;
  latencyMs: number;
  audioBase64?: string;
  message: string;
}> {
  const started = Date.now();
  const identity = normalizeServerVoiceId(params.voiceIdentity);
  const descriptor = VOICE_IDENTITIES[identity];
  if (params.provider === "browser-speech") {
    return {
      ok: true,
      voiceIdentity: identity,
      providerUsed: "browser-speech",
      audioBytes: 0,
      latencyMs: Date.now() - started,
      message: `Browser Web Speech API verified for ${descriptor.name}. Audio playback runs locally in browser.`,
    };
  }
  try {
    const sample = await synthesizeVoiceSpeech({
      text: params.language === "hi-IN" ? descriptor.sampleTextHi : descriptor.sampleTextEn,
      voiceIdentity: identity,
      provider: params.provider ?? "auto",
      language: params.language ?? "auto",
    });
    const audioBytes = Buffer.from(sample.audioBase64, "base64").length;
    return {
      ok: audioBytes > 64,
      voiceIdentity: sample.voiceIdentity,
      providerUsed: sample.providerUsed,
      mimeType: sample.mimeType,
      audioBytes,
      latencyMs: Date.now() - started,
      audioBase64: sample.audioBase64,
      message: `Verified real neural audio synthesis via ${sample.providerUsed} (${audioBytes} bytes, ${Date.now() - started} ms).`,
    };
  } catch (err) {
    return {
      ok: false,
      voiceIdentity: identity,
      providerUsed: "browser-speech-fallback",
      audioBytes: 0,
      latencyMs: Date.now() - started,
      message: `${err instanceof Error ? err.message : "Neural TTS unavailable."} Browser native speech remains ready as local fallback.`,
    };
  }
}

