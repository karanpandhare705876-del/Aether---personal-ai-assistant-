import React, { useEffect, useState } from "react";
import {
  Play,
  Square,
  Check,
  Volume2,
  VolumeX,
  Sliders,
  Sparkles,
  Cpu,
  AlertCircle,
  Loader2,
  Languages,
} from "lucide-react";
import {
  VoiceEmotion,
  VoiceIdentityId,
  VoiceLanguage,
  VoiceProfileConfig,
  VoiceProviderId,
  VoiceProviderStatus,
  VoiceSettingsState,
} from "../types/aether";
import { VOICE_IDENTITY_METADATA } from "../utils/voiceProfiles";
import { VoicePlaybackStatus, voiceAudioController } from "../utils/voicePlayer";

interface VoiceSettingsViewProps {
  settings: VoiceSettingsState;
  onUpdateSettings: (next: VoiceSettingsState) => void;
  onAmplitudeChange: (amp: number) => void;
  onActivityChange: (busy: "idle" | "speaking") => void;
  onOpenIntegrations?: () => void;
}

const PROVIDER_LABELS: Record<VoiceProviderId, string> = {
  auto: "Auto (Best Connected Neural Engine)",
  "gemini-tts": "Neural Speech Engine (Primary)",
  "openai-tts": "OpenAI Neural Speech",
  elevenlabs: "ElevenLabs Multilingual",
  "browser-speech": "Browser Native Speech",
};

export const VoiceSettingsView: React.FC<VoiceSettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onAmplitudeChange,
  onActivityChange,
  onOpenIntegrations,
}) => {
  const [providerStatuses, setProviderStatuses] = useState<VoiceProviderStatus[]>([]);
  const [samplingId, setSamplingId] = useState<VoiceIdentityId | null>(null);
  const [playbackStatus, setPlaybackStatus] = useState<VoicePlaybackStatus>("idle");
  const [sampleLang, setSampleLang] = useState<"en" | "hi">("en");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/voice/status")
      .then((r) => r.json())
      .then((data: { providers?: VoiceProviderStatus[] }) => {
        if (active && Array.isArray(data.providers)) {
          setProviderStatuses(data.providers);
        }
      })
      .catch(() => {
        // Ignore transient status fetch failure
      });
    return () => {
      active = false;
    };
  }, []);

  const updateProfile = (
    id: VoiceIdentityId,
    patch: Partial<VoiceProfileConfig>
  ) => {
    const nextProfile = { ...settings.profiles[id], ...patch };
    const nextState: VoiceSettingsState = {
      ...settings,
      profiles: {
        ...settings.profiles,
        [id]: nextProfile,
      },
    };
    onUpdateSettings(nextState);
    if (samplingId === id) {
      voiceAudioController.updateGain(nextProfile.volume, settings.muted);
    }
  };

  const handlePlaySample = async (id: VoiceIdentityId) => {
    if (samplingId === id && playbackStatus !== "idle") {
      voiceAudioController.stop();
      setSamplingId(null);
      setPlaybackStatus("idle");
      onActivityChange("idle");
      onAmplitudeChange(0);
      return;
    }

    setErrorNotice(null);
    setStatusNotice(null);
    setSamplingId(id);

    const meta = VOICE_IDENTITY_METADATA[id];
    const profile = settings.profiles[id];
    const text = sampleLang === "hi" ? meta.sampleHi : meta.sampleEn;

    await voiceAudioController.play({
      text,
      profile,
      provider: settings.provider,
      muted: settings.muted,
      onStatusChange: (status) => {
        setPlaybackStatus(status);
        onActivityChange(status === "playing" || status === "loading" ? "speaking" : "idle");
      },
      onAmplitude: onAmplitudeChange,
      onProviderUsed: (used) => {
        setStatusNotice(`Sample played via ${used} (${meta.name} · ${meta.belongsTo}).`);
      },
      onError: (msg) => {
        setErrorNotice(msg);
      },
      onDone: () => {
        setSamplingId(null);
        setPlaybackStatus("idle");
        onActivityChange("idle");
        onAmplitudeChange(0);
      },
    });
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-6">
      {/* Header & Global Voice System Controls */}
      <section className="rounded-2xl border border-slate-800/80 bg-[#0b1120] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-slate-50">
              Voice Settings
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-400">
              Dual-voice identity system: AIRA belongs exclusively to AERIS, and ATLAS belongs exclusively to AETHER Core.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-slate-800 bg-[#060913] p-1 text-xs">
              <button
                type="button"
                onClick={() => setSampleLang("en")}
                className={`rounded-md px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                  sampleLang === "en" ? "bg-sky-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                English Sample
              </button>
              <button
                type="button"
                onClick={() => setSampleLang("hi")}
                className={`rounded-md px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                  sampleLang === "hi" ? "bg-sky-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                Hindi Sample
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const nextMuted = !settings.muted;
                onUpdateSettings({ ...settings, muted: nextMuted });
                voiceAudioController.updateGain(
                  settings.profiles[settings.activeVoice].volume,
                  nextMuted
                );
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                settings.muted
                  ? "border-rose-500/50 bg-rose-500/15 text-rose-200"
                  : "border-slate-700 bg-[#060913] text-slate-200 hover:border-sky-500/50"
              }`}
            >
              {settings.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-sky-400" />}
              <span>{settings.muted ? "Muted" : "Audio On"}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-slate-800/80 pt-4">
          {/* Voice Service Provider */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">
              Voice Synthesis Provider
            </label>
            <select
              value={settings.provider}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  provider: e.target.value as VoiceProviderId,
                })
              }
              className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              {(Object.keys(PROVIDER_LABELS) as VoiceProviderId[]).map((pid) => (
                <option key={pid} value={pid}>
                  {PROVIDER_LABELS[pid]}
                </option>
              ))}
            </select>
          </div>

          {/* Auto Sync Toggle */}
          <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#060913] px-3.5 py-2.5 cursor-pointer">
            <div>
              <div className="text-xs font-medium text-slate-200">
                Sync Voice with Visual Mode
              </div>
              <div className="text-[11px] text-slate-400">
                AERIS Hologram speaks with AIRA · AI Core speaks with ATLAS
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.syncWithVisualMode}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  syncWithVisualMode: e.target.checked,
                })
              }
              className="accent-sky-500 h-4 w-4 shrink-0"
            />
          </label>

          {/* Auto Speak Replies */}
          <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#060913] px-3.5 py-2.5 cursor-pointer">
            <div>
              <div className="text-xs font-medium text-slate-200">
                Auto-Speak New Responses
              </div>
              <div className="text-[11px] text-slate-400">
                Automatically play replies using the active voice identity
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoSpeakReplies}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  autoSpeakReplies: e.target.checked,
                })
              }
              className="accent-sky-500 h-4 w-4 shrink-0"
            />
          </label>
        </div>

        {/* Connected Voice Provider Status Strip */}
        {providerStatuses.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
            {providerStatuses.map((st) => (
              <span
                key={st.provider}
                title={st.reason}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 ${
                  st.available
                    ? "border-emerald-500/30 bg-emerald-950/20 text-emerald-300"
                    : "border-slate-800 bg-[#060913] text-slate-500"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    st.available ? "bg-emerald-400" : "bg-slate-600"
                  }`}
                />
                <span>{st.label}</span>
              </span>
            ))}
            {onOpenIntegrations && (
              <button
                type="button"
                onClick={onOpenIntegrations}
                className="text-sky-400 hover:text-sky-300 underline-offset-2 hover:underline cursor-pointer ml-1"
              >
                Configure OpenAI / ElevenLabs Keys
              </button>
            )}
          </div>
        )}

        {statusNotice && (
          <div className="rounded-xl border border-sky-500/30 bg-sky-950/25 px-3.5 py-2.5 text-xs text-sky-200">
            {statusNotice}
          </div>
        )}

        {errorNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/25 px-3.5 py-2.5 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
            <span>{errorNotice}</span>
          </div>
        )}
      </section>

      {/* Dual Voice Identity Cards: AIRA & ATLAS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {(["aira", "atlas"] as const).map((id) => {
          const meta = VOICE_IDENTITY_METADATA[id];
          const profile = settings.profiles[id];
          const isSelected = settings.activeVoice === id;
          const isSamplingThis = samplingId === id;
          const isLoadingThis = isSamplingThis && playbackStatus === "loading";
          const isPlayingThis = isSamplingThis && playbackStatus === "playing";

          return (
            <section
              key={id}
              className={`rounded-2xl border p-5 sm:p-6 space-y-5 transition-colors ${
                isSelected
                  ? "border-sky-500/60 bg-[#0b1326]"
                  : "border-slate-800/80 bg-[#0b1120]"
              }`}
            >
              {/* Card Header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl border shrink-0 ${
                      id === "aira"
                        ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-300"
                        : "border-sky-500/40 bg-sky-500/15 text-sky-300"
                    }`}
                  >
                    {id === "aira" ? (
                      <Sparkles className="h-5 w-5" />
                    ) : (
                      <Cpu className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-semibold text-slate-50">
                      {meta.name} – {meta.belongsTo} Voice
                    </h2>
                    <p className="text-xs text-sky-300">
                      Voice Name: {meta.name} · Belongs To: {meta.belongsTo} · Type: {meta.voiceType}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePlaySample(id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#060913] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/60 hover:text-white cursor-pointer"
                  >
                    {isLoadingThis ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
                    ) : isPlayingThis ? (
                      <Square className="h-3.5 w-3.5 text-rose-400 fill-current" />
                    ) : (
                      <Play className="h-3.5 w-3.5 text-sky-400 fill-current" />
                    )}
                    <span>{isPlayingThis ? "Stop" : "Play Sample"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        activeVoice: id,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-sky-600 text-white"
                        : "border border-sky-500/40 bg-sky-500/10 text-sky-200 hover:bg-sky-600 hover:text-white"
                    }`}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5" />}
                    <span>{isSelected ? "Active Voice" : "Select Voice"}</span>
                  </button>
                </div>
              </div>

              {/* Personality & Voice Style */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-800/80 bg-[#060913] p-3.5 text-xs">
                <div className="space-y-1.5">
                  <div className="font-semibold text-slate-200">Personality</div>
                  <ul className="space-y-1 text-slate-400 list-disc pl-4">
                    {meta.personality.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-1.5">
                  <div className="font-semibold text-slate-200">Voice Style</div>
                  <ul className="space-y-1 text-slate-400 list-disc pl-4">
                    {meta.styleNotes.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Controls: Speed, Pitch, Volume, Language, Emotion */}
              <div className="space-y-4 border-t border-slate-800/80 pt-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <Sliders className="h-3.5 w-3.5 text-sky-400" />
                  <span>{meta.name} Acoustic & Expression Controls</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-300">
                      <span>Voice Speed</span>
                      <span className="font-mono text-sky-300">{profile.speed.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.7}
                      max={1.4}
                      step={0.02}
                      value={profile.speed}
                      onChange={(e) =>
                        updateProfile(id, { speed: Number(e.target.value) })
                      }
                      className="w-full accent-sky-500 cursor-pointer"
                    />
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-300">
                      <span>Pitch</span>
                      <span className="font-mono text-sky-300">{profile.pitch.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.7}
                      max={1.35}
                      step={0.02}
                      value={profile.pitch}
                      onChange={(e) =>
                        updateProfile(id, { pitch: Number(e.target.value) })
                      }
                      className="w-full accent-sky-500 cursor-pointer"
                    />
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-300">
                      <span>Volume</span>
                      <span className="font-mono text-sky-300">{Math.round(profile.volume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1.0}
                      step={0.05}
                      value={profile.volume}
                      onChange={(e) =>
                        updateProfile(id, { volume: Number(e.target.value) })
                      }
                      className="w-full accent-sky-500 cursor-pointer"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                      <Languages className="h-3.5 w-3.5 text-sky-400" />
                      <span>Language & Auto-Detection</span>
                    </span>
                    <select
                      value={profile.language}
                      onChange={(e) =>
                        updateProfile(id, {
                          language: e.target.value as VoiceLanguage,
                        })
                      }
                      className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    >
                      <option value="auto">Automatic (English / Hindi Detection)</option>
                      <option value="en-IN">Indian English (en-IN)</option>
                      <option value="hi-IN">Hindi (hi-IN)</option>
                      <option value="en-US">International English (en-US)</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-xs">
                    <span className="text-slate-300 block">
                      Emotion & Expression
                    </span>
                    <select
                      value={profile.emotion}
                      onChange={(e) =>
                        updateProfile(id, {
                          emotion: e.target.value as VoiceEmotion,
                        })
                      }
                      className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    >
                      <option value="adaptive">Adaptive (Matches Conversation)</option>
                      <option value="warm">Warm & Caring</option>
                      <option value="calm">Calm & Composed</option>
                      <option value="confident">Confident & Strategic</option>
                      <option value="cheerful">Friendly & Expressive</option>
                      <option value="serious">Serious & Precise</option>
                    </select>
                  </label>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
