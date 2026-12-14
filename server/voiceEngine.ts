import { getGeminiApiKey, getTtsAiClient } from "./gemini.ts";
import { getDecryptedSecret, getIntegrationRecord } from "./integrationsVault.ts";
import { getOpenAiApiKey } from "./aiProviders.ts";

export type VoiceIdentityId = "aira" | "atlas";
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

export interface VoiceIdentityDescriptor {
  id: VoiceIdentityId;
  name: "AIRA" | "ATLAS";
  belongsTo: "AERIS" | "AETHER Core";
  voiceType: "Female" | "Male";
  geminiVoice: "Kore" | "Charon";
  openaiVoice: "nova" | "onyx";
  elevenLabsVoiceId: string;
  personalitySummary: string;
  baseStylePrompt: string;
  sampleTextEn: string;
  sampleTextHi: string;
}

export const VOICE_IDENTITIES: Record<VoiceIdentityId, VoiceIdentityDescriptor> = {
  aira: {
    id: "aira",
    name: "AIRA",
    belongsTo: "AERIS",
    voiceType: "Female",
    geminiVoice: "Kore",
    openaiVoice: "nova",
    elevenLabsVoiceId: "21m00Tcm4TlvDq8ikWAM",
    personalitySummary:
      "Graceful, loyal, independent, caring, and intelligent. Soft mature female tone with natural Indian English & Hindi pronunciation.",
    baseStylePrompt:
      "Soft, elegant, mature female voice (AIRA, belonging to AERIS) with a medium-high pitch, graceful warmth, loyalty, caring empathy, calm confidence, balanced pace with natural pauses, and natural Indian English and Hindi articulation. Never robotic.",
    sampleTextEn:
      "Hello, I am AIRA, the personal voice of AERIS. Calm, caring, and clear — I am ready to think, plan, and build alongside you.",
    sampleTextHi:
      "नमस्ते, मैं AIRA हूँ, AERIS की आवाज़। मैं हिंदी और इंग्लिश दोनों में स्वाभाविक और स्पष्ट रूप से बात कर सकती हूँ।",
  },
  atlas: {
    id: "atlas",
    name: "ATLAS",
    belongsTo: "AETHER Core",
    voiceType: "Male",
    geminiVoice: "Charon",
    openaiVoice: "onyx",
    elevenLabsVoiceId: "pNInz6obpgDQGcFmaJgB",
    personalitySummary:
      "Powerful, intelligent, strategic, independent, and reliable. Deep mature male voice with authoritative clarity and controlled pauses.",
    baseStylePrompt:
      "Deep, mature male voice (ATLAS, belonging to AETHER Core) with a medium-low pitch, rich resonant smoothness, strategic intelligence, focused authority without aggression, controlled speaking pace with confident pauses, and crisp Indian English and Hindi pronunciation.",
    sampleTextEn:
      "I am ATLAS, voice of the AETHER Core. Strategic, reliable, and precise — all systems are ready for your command.",
    sampleTextHi:
      "मैं ATLAS हूँ, AETHER Core की आवाज़। सटीक, संतुलित और भरोसेमंद — आपका सिस्टम कमांड के लिए तैयार है।",
  },
};

export function detectLanguage(
  text: string,
  requested: VoiceLanguage = "auto"
): "en-IN" | "hi-IN" | "en-US" {
  if (requested !== "auto") return requested;
  // Devanagari Unicode range -> Hindi
  if (/[\u0900-\u097F]/.test(text)) {
    return "hi-IN";
  }
  // Hinglish / Hindi conversational phrases in Latin script
  if (
    /\b(namaste|kaise ho|kya haal|dhanyavaad|shukriya|batao|samjhao|achha|theek hai|mera naam|hindi mein)\b/i.test(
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
    identities: [VOICE_IDENTITIES.aira, VOICE_IDENTITIES.atlas],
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
  voiceIdentity?: VoiceIdentityId;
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

  const identity: VoiceIdentityId = params.voiceIdentity === "atlas" ? "atlas" : "aira";
  const descriptor = VOICE_IDENTITIES[identity];
  const detectedLanguage = detectLanguage(cleanedText, params.language ?? "auto");
  const emotion: VoiceEmotion = params.emotion ?? "adaptive";
  const speed = Math.min(1.6, Math.max(0.6, Number(params.speed ?? 1)));
  const pitch = Math.min(1.4, Math.max(0.6, Number(params.pitch ?? (identity === "aira" ? 1.08 : 0.88))));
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

        const base64Audio =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Audio) {
          return {
            audioBase64: base64Audio,
            mimeType: "audio/wav",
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
                stability: identity === "atlas" ? 0.68 : 0.52,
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
