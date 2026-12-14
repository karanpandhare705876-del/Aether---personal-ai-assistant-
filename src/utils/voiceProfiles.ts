import {
  VoiceIdentityId,
  VoiceLanguage,
  VoiceProfileConfig,
  VoiceSettingsState,
} from "../types/aether";

const VOICE_SETTINGS_KEY = "aether-voice-settings-v1";

export interface VoiceIdentityMetadata {
  id: VoiceIdentityId;
  name: "AIRA" | "ATLAS";
  belongsTo: "AERIS" | "AETHER Core";
  voiceType: "Female" | "Male";
  tagline: string;
  personality: string[];
  styleNotes: string[];
  sampleEn: string;
  sampleHi: string;
}

export const VOICE_IDENTITY_METADATA: Record<VoiceIdentityId, VoiceIdentityMetadata> = {
  aira: {
    id: "aira",
    name: "AIRA",
    belongsTo: "AERIS",
    voiceType: "Female",
    tagline: "Graceful, warm, loyal & emotionally expressive",
    personality: [
      "Graceful, loyal, independent, caring, and intelligent",
      "Calm, friendly, warm, and emotionally expressive",
      "Confident without sounding arrogant — natural and human-like",
    ],
    styleNotes: [
      "Soft, elegant, mature female voice with medium-high pitch",
      "Natural Indian English and Hindi pronunciation",
      "Balanced speaking speed with smooth conversational pauses",
    ],
    sampleEn:
      "Hello, I am AIRA, the personal voice of AERIS. Calm, caring, and focused — I am ready whenever you want to talk, plan, or create.",
    sampleHi:
      "नमस्ते, मैं AIRA हूँ, AERIS की आवाज़। मैं हिंदी और इंग्लिश दोनों में स्वाभाविक और स्पष्ट रूप से आपके साथ बात कर सकती हूँ।",
  },
  atlas: {
    id: "atlas",
    name: "ATLAS",
    belongsTo: "AETHER Core",
    voiceType: "Male",
    tagline: "Deep, strategic, focused & reliable",
    personality: [
      "Powerful, intelligent, strategic, independent, and reliable",
      "Calm, focused, confident, and professional",
      "Authoritative without sounding aggressive — thoughtful and precise",
    ],
    styleNotes: [
      "Deep, mature male voice with medium-low pitch",
      "Clear Indian English and Hindi pronunciation",
      "Controlled speaking speed with confident pauses",
    ],
    sampleEn:
      "I am ATLAS, voice of the AETHER Core. Strategic, reliable, and precise — all intelligence systems are online for your command.",
    sampleHi:
      "मैं ATLAS हूँ, AETHER Core की आवाज़। सटीक, संतुलित और भरोसेमंद — आपका सिस्टम आपके निर्देशों के लिए तैयार है।",
  },
};

export const DEFAULT_VOICE_SETTINGS: VoiceSettingsState = {
  activeVoice: "aira",
  syncWithVisualMode: true,
  provider: "auto",
  muted: false,
  autoSpeakReplies: false,
  profiles: {
    aira: {
      id: "aira",
      name: "AIRA",
      belongsTo: "AERIS",
      voiceType: "Female",
      speed: 1.0,
      pitch: 1.08,
      volume: 1.0,
      language: "auto",
      emotion: "warm",
    },
    atlas: {
      id: "atlas",
      name: "ATLAS",
      belongsTo: "AETHER Core",
      voiceType: "Male",
      speed: 0.96,
      pitch: 0.88,
      volume: 1.0,
      language: "auto",
      emotion: "confident",
    },
  },
};

export function loadVoiceSettings(): VoiceSettingsState {
  try {
    const raw = localStorage.getItem(VOICE_SETTINGS_KEY);
    if (!raw) return DEFAULT_VOICE_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<VoiceSettingsState>;
    const aira = {
      ...DEFAULT_VOICE_SETTINGS.profiles.aira,
      ...(parsed.profiles?.aira ?? {}),
      id: "aira" as const,
      name: "AIRA" as const,
      belongsTo: "AERIS" as const,
      voiceType: "Female" as const,
    };
    const atlas = {
      ...DEFAULT_VOICE_SETTINGS.profiles.atlas,
      ...(parsed.profiles?.atlas ?? {}),
      id: "atlas" as const,
      name: "ATLAS" as const,
      belongsTo: "AETHER Core" as const,
      voiceType: "Male" as const,
    };
    return {
      activeVoice: parsed.activeVoice === "atlas" ? "atlas" : "aira",
      syncWithVisualMode: parsed.syncWithVisualMode ?? true,
      provider: parsed.provider ?? "auto",
      muted: Boolean(parsed.muted),
      autoSpeakReplies: Boolean(parsed.autoSpeakReplies),
      profiles: { aira, atlas },
    };
  } catch {
    return DEFAULT_VOICE_SETTINGS;
  }
}

export function saveVoiceSettings(next: VoiceSettingsState): void {
  try {
    localStorage.setItem(VOICE_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }
}

export function detectClientSpeechLanguage(
  text: string,
  preferred: VoiceLanguage
): "en-IN" | "hi-IN" | "en-US" {
  if (preferred !== "auto") return preferred;
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
  if (
    /\b(namaste|kaise ho|kya haal|dhanyavaad|shukriya|batao|samjhao|achha|theek hai|mera naam|hindi mein)\b/i.test(
      text
    )
  ) {
    return "hi-IN";
  }
  return "en-IN";
}

export function getActiveVoiceProfile(
  settings: VoiceSettingsState,
  overrideId?: VoiceIdentityId
): VoiceProfileConfig {
  const id = overrideId ?? settings.activeVoice;
  return settings.profiles[id] ?? settings.profiles.aira;
}
