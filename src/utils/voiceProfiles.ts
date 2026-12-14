import {
  VoiceIdentityId,
  VoiceLanguage,
  VoiceProfileConfig,
  VoiceSettingsState,
} from "../types/aether";

const VOICE_SETTINGS_KEY = "aether-voice-settings-v2";
const LEGACY_VOICE_SETTINGS_KEY = "aether-voice-settings-v1";

export interface VoiceIdentityMetadata {
  id: VoiceIdentityId;
  name: "AETHER" | "AERIS" | "MIKASA" | "HINATA" | "ITACHI";
  belongsTo: "AETHER" | "AERIS";
  voiceType: "Female" | "Male";
  tagline: string;
  personality: string[];
  styleNotes: string[];
  sampleEn: string;
  sampleHi: string;
}

export const VOICE_IDENTITY_METADATA: Record<VoiceIdentityId, VoiceIdentityMetadata> = {
  aether: {
    id: "aether",
    name: "AETHER",
    belongsTo: "AETHER",
    voiceType: "Male",
    tagline: "Grounded, intelligent, authoritative AETHER core voice",
    personality: [
      "Logical, decisive systems architect voice for AETHER",
      "Calm precision during deep reasoning and code orchestration",
      "Clear conversational Hinglish and English pacing",
    ],
    styleNotes: [
      "Deep balanced male timbre with composed studio articulation",
      "Zero robotic stiffness; natural pause cadence",
      "Matches technical, analytical, and casual conversation seamlessly",
    ],
    sampleEn:
      "I am AETHER. All core reasoning engines, memory layers, and workspace tools are online — tell me what we are solving.",
    sampleHi:
      "मैं AETHER हूँ। सभी रीज़निंग इंजन, मेमोरी और वर्कस्पेस टूल्स तैयार हैं — बताइए आज हमें क्या बनाना है।",
  },
  aeris: {
    id: "aeris",
    name: "AERIS",
    belongsTo: "AERIS",
    voiceType: "Female",
    tagline: "Warm, expressive, natural AERIS companion voice",
    personality: [
      "Warm, lively, supportive companion voice for AERIS",
      "Natural conversational cadence across Hinglish, Hindi, and English",
      "Powered by the exact same AETHER CORE intelligence and tools",
    ],
    styleNotes: [
      "Expressive female voice with clear, natural inflection",
      "Responsive emotional pacing for everyday & serious discussions",
      "Tuned for crisp two-way hands-free voice chat",
    ],
    sampleEn:
      "Hey, I am AERIS — connected directly to AETHER CORE. Speak freely in English or Hinglish, I am listening.",
    sampleHi:
      "नमस्ते, मैं AERIS हूँ, AETHER CORE से जुड़ी आपकी साथी। आप हिंदी, हिंग्लिश या इंग्लिश में खुलकर बात कर सकते हैं।",
  },
  mikasa: {
    id: "mikasa",
    name: "MIKASA",
    belongsTo: "AERIS",
    voiceType: "Female",
    tagline: "Calm, confident, composed female voice",
    personality: [
      "Calm, composed, sharp, and decisive under pressure",
      "Loyal, protective, and focused on practical execution",
      "Confident clarity without unnecessary chatter",
    ],
    styleNotes: [
      "Composed mature female voice with balanced clear articulation",
      "Crisp Indian English and natural Hindi cadence",
      "Steady rhythmic pace with measured pauses",
    ],
    sampleEn:
      "I am MIKASA, active voice preset for AERIS and AETHER CORE. Focused, composed, and ready.",
    sampleHi:
      "नमस्ते, मैं MIKASA हूँ। शांत, स्पष्ट और केंद्रित — बताइए आज हमें क्या तैयार करना है।",
  },
  hinata: {
    id: "hinata",
    name: "HINATA",
    belongsTo: "AERIS",
    voiceType: "Female",
    tagline: "Gentle, warm, soft female voice",
    personality: [
      "Gentle, warm, attentive, and deeply encouraging",
      "Patient listener tuned for thoughtful collaboration",
      "Kind, reassuring tone without losing precision",
    ],
    styleNotes: [
      "Soft warm female voice with gentle medium-high timbre",
      "Smooth Indian English and expressive Hindi flow",
      "Fluid conversational pacing with warm pauses",
    ],
    sampleEn:
      "Hello, I am HINATA, speaking for AERIS. Warm, attentive, and thoughtful — let us work through your ideas together.",
    sampleHi:
      "नमस्ते, मैं HINATA हूँ। सहज, मधुर और स्पष्ट — मैं आपके हर सवाल और काम में साथ देने के लिए तैयार हूँ।",
  },
  itachi: {
    id: "itachi",
    name: "ITACHI",
    belongsTo: "AETHER",
    voiceType: "Male",
    tagline: "Deep, calm, intelligent male voice",
    personality: [
      "Deep, calm, analytical, and farsighted",
      "Strategic systems thinker with quiet authority",
      "Deliberate, insightful, and grounded",
    ],
    styleNotes: [
      "Deep, resonant male voice with calm medium-low pitch",
      "Precise Indian English and grounded Hindi delivery",
      "Measured deliberate pace with thoughtful pauses",
    ],
    sampleEn:
      "I am ITACHI, voice preset for AETHER CORE. Analytical, calm, and precise — every system is ready.",
    sampleHi:
      "मैं ITACHI हूँ, AETHER CORE की आवाज़। शांत, गहन और सटीक — आपका सिस्टम निर्देश के लिए तैयार है।",
  },
};

export function normalizeVoiceId(raw?: string | null): VoiceIdentityId {
  if (raw === "aether") return "aether";
  if (raw === "aeris") return "aeris";
  if (raw === "mikasa") return "mikasa";
  if (raw === "hinata") return "hinata";
  if (raw === "itachi") return "itachi";
  return "aeris";
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettingsState = {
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
      speed: 0.98,
      pitch: 0.88,
      volume: 1.0,
      language: "auto",
      emotion: "confident",
    },
    aeris: {
      id: "aeris",
      name: "AERIS",
      belongsTo: "AERIS",
      voiceType: "Female",
      speed: 1.0,
      pitch: 1.04,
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

export function normalizeVoiceSettings(
  parsed?: Partial<VoiceSettingsState>
): VoiceSettingsState {
  const rawProfiles = (parsed?.profiles ?? {}) as Record<string, Partial<VoiceProfileConfig> | undefined>;
  const aether = {
    ...DEFAULT_VOICE_SETTINGS.profiles.aether,
    ...(rawProfiles.aether ?? {}),
    id: "aether" as const,
    name: "AETHER" as const,
    belongsTo: "AETHER" as const,
    voiceType: "Male" as const,
  };
  const aeris = {
    ...DEFAULT_VOICE_SETTINGS.profiles.aeris,
    ...(rawProfiles.aeris ?? {}),
    id: "aeris" as const,
    name: "AERIS" as const,
    belongsTo: "AERIS" as const,
    voiceType: "Female" as const,
  };
  const mikasa = {
    ...DEFAULT_VOICE_SETTINGS.profiles.mikasa,
    ...(rawProfiles.mikasa ?? {}),
    id: "mikasa" as const,
    name: "MIKASA" as const,
    belongsTo: "AERIS" as const,
    voiceType: "Female" as const,
  };
  const hinata = {
    ...DEFAULT_VOICE_SETTINGS.profiles.hinata,
    ...(rawProfiles.hinata ?? {}),
    id: "hinata" as const,
    name: "HINATA" as const,
    belongsTo: "AERIS" as const,
    voiceType: "Female" as const,
  };
  const itachi = {
    ...DEFAULT_VOICE_SETTINGS.profiles.itachi,
    ...(rawProfiles.itachi ?? {}),
    id: "itachi" as const,
    name: "ITACHI" as const,
    belongsTo: "AETHER" as const,
    voiceType: "Male" as const,
  };

  return {
    activeVoice: normalizeVoiceId(parsed?.activeVoice),
    syncWithVisualMode: Boolean(parsed?.syncWithVisualMode ?? false),
    provider: parsed?.provider ?? "auto",
    muted: Boolean(parsed?.muted),
    autoSpeakReplies: Boolean(parsed?.autoSpeakReplies),
    profiles: { aether, aeris, mikasa, hinata, itachi },
  };
}

export function loadVoiceSettings(): VoiceSettingsState {
  try {
    const raw =
      localStorage.getItem(VOICE_SETTINGS_KEY) ||
      localStorage.getItem(LEGACY_VOICE_SETTINGS_KEY);
    if (!raw) return DEFAULT_VOICE_SETTINGS;
    return normalizeVoiceSettings(JSON.parse(raw) as Partial<VoiceSettingsState>);
  } catch {
    return DEFAULT_VOICE_SETTINGS;
  }
}

let pendingSyncTimer: number | null = null;

export function saveVoiceSettings(next: VoiceSettingsState): void {
  const normalized = normalizeVoiceSettings(next);
  try {
    localStorage.setItem(VOICE_SETTINGS_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage error
  }
  if (typeof window !== "undefined") {
    if (pendingSyncTimer !== null) {
      window.clearTimeout(pendingSyncTimer);
    }
    pendingSyncTimer = window.setTimeout(() => {
      pendingSyncTimer = null;
      void fetch("/api/voice/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: normalized }),
      }).catch(() => {
        // Offline / server unavailable; localStorage already cached
      });
    }, 180);
  }
}

export async function hydrateVoiceSettingsFromServer(): Promise<VoiceSettingsState | null> {
  try {
    const resp = await fetch("/api/voice/settings");
    if (!resp.ok) return null;
    const data = (await resp.json()) as { ok?: boolean; settings?: Partial<VoiceSettingsState> };
    if (!data.ok || !data.settings) return null;
    const normalized = normalizeVoiceSettings(data.settings);
    try {
      localStorage.setItem(VOICE_SETTINGS_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage error
    }
    return normalized;
  } catch {
    return null;
  }
}

export function detectClientSpeechLanguage(
  text: string,
  preferred: VoiceLanguage
): "en-IN" | "hi-IN" | "en-US" {
  if (preferred !== "auto") return preferred;
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
  if (
    /\b(namaste|kaise ho|kya haal|dhanyavaad|shukriya|batao|samjhao|achha|theek hai|mera naam|hindi mein|yaar|bhai|karo|banao|dikhao)\b/i.test(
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
  const id = normalizeVoiceId(overrideId ?? settings.activeVoice);
  return settings.profiles[id] ?? settings.profiles.aeris;
}
