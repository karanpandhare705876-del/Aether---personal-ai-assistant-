import { VoiceProfileConfig, VoiceProviderId } from "../types/aether";
import { detectClientSpeechLanguage } from "./voiceProfiles";

export type VoicePlaybackStatus = "idle" | "loading" | "playing" | "paused";

interface PlayOptions {
  text: string;
  profile: VoiceProfileConfig;
  provider: VoiceProviderId;
  muted: boolean;
  onStatusChange?: (status: VoicePlaybackStatus) => void;
  onAmplitude?: (amp: number) => void;
  onProviderUsed?: (providerLabel: string) => void;
  onError?: (message: string) => void;
  onDone?: () => void;
}

class VoiceAudioController {
  private audioEl: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private rafId: number | null = null;
  private synthFallbackRaf: number | null = null;
  private synthSpeaking = false;
  private synthPaused = false;
  private currentVolume = 1;
  private currentMuted = false;
  private activeDoneCallback: (() => void) | null = null;
  private activeStatusCallback: ((s: VoicePlaybackStatus) => void) | null = null;
  private activeAmpCallback: ((a: number) => void) | null = null;
  private playSeq = 0;

  private stopMeters() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.synthFallbackRaf !== null) {
      cancelAnimationFrame(this.synthFallbackRaf);
      this.synthFallbackRaf = null;
    }
    this.activeAmpCallback?.(0);
  }

  private cleanupAudioNodes() {
    this.stopMeters();
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.sourceNode = null;
    }
    if (this.analyser) {
      try {
        this.analyser.disconnect();
      } catch {
        // Ignore
      }
      this.analyser = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.onended = null;
      this.audioEl.onerror = null;
      this.audioEl.src = "";
      this.audioEl = null;
    }
  }

  public stop(triggerDone = false) {
    this.playSeq += 1;
    this.cleanupAudioNodes();
    if ("speechSynthesis" in window && (this.synthSpeaking || window.speechSynthesis.speaking)) {
      window.speechSynthesis.cancel();
    }
    this.synthSpeaking = false;
    this.synthPaused = false;
    this.activeStatusCallback?.("idle");
    this.activeAmpCallback?.(0);
    const done = this.activeDoneCallback;
    this.activeDoneCallback = null;
    if (triggerDone && done) done();
  }

  public pause() {
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
      this.stopMeters();
      this.activeStatusCallback?.("paused");
    } else if (this.synthSpeaking && "speechSynthesis" in window) {
      window.speechSynthesis.pause();
      this.synthPaused = true;
      this.stopMeters();
      this.activeStatusCallback?.("paused");
    }
  }

  public resume() {
    if (this.audioEl && this.audioEl.paused) {
      void this.audioEl.play();
      this.startAnalyserLoop();
      this.activeStatusCallback?.("playing");
    } else if (this.synthSpeaking && this.synthPaused && "speechSynthesis" in window) {
      window.speechSynthesis.resume();
      this.synthPaused = false;
      this.startSpeechSynthCadenceLoop();
      this.activeStatusCallback?.("playing");
    }
  }

  public updateGain(volume: number, muted: boolean) {
    this.currentVolume = Math.max(0, Math.min(1, volume));
    this.currentMuted = muted;
    if (this.audioEl) {
      this.audioEl.volume = muted ? 0 : this.currentVolume;
    }
  }

  private startAnalyserLoop() {
    if (!this.analyser) return;
    const bins = new Uint8Array(this.analyser.frequencyBinCount);
    const tick = () => {
      if (!this.analyser || !this.audioEl || this.audioEl.paused || this.audioEl.ended) {
        this.activeAmpCallback?.(0);
        return;
      }
      this.analyser.getByteTimeDomainData(bins);
      let sumSq = 0;
      for (let i = 0; i < bins.length; i++) {
        const norm = (bins[i] - 128) / 128;
        sumSq += norm * norm;
      }
      const rms = Math.sqrt(sumSq / bins.length);
      const amp = Math.min(1, rms * 3.8);
      this.activeAmpCallback?.(amp);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private startSpeechSynthCadenceLoop() {
    let phase = 0;
    const tick = () => {
      if (!this.synthSpeaking || this.synthPaused) {
        this.activeAmpCallback?.(0);
        return;
      }
      phase += 0.24;
      const envelope = 0.28 + Math.abs(Math.sin(phase) * Math.cos(phase * 0.43)) * 0.68;
      this.activeAmpCallback?.(envelope);
      this.synthFallbackRaf = requestAnimationFrame(tick);
    };
    this.synthFallbackRaf = requestAnimationFrame(tick);
  }

  private pickBrowserVoice(
    lang: "en-IN" | "hi-IN" | "en-US",
    voiceType: "Female" | "Male"
  ): SpeechSynthesisVoice | undefined {
    if (!("speechSynthesis" in window)) return undefined;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return undefined;

    const femaleHints = /(female|aira|samantha|victoria|karen|veena|heera|neerja|lekha|kalpana|google हिन्दी|zira|aria|jenny)/i;
    const maleHints = /(male|atlas|rishi|prabhat|madhur|daniel|alex|david|guy|ryan|thomas)/i;
    const genderRegex = voiceType === "Female" ? femaleHints : maleHints;

    const exactLangGender = voices.find(
      (v) => v.lang.toLowerCase() === lang.toLowerCase() && genderRegex.test(v.name)
    );
    if (exactLangGender) return exactLangGender;

    const exactLang = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
    if (exactLang) return exactLang;

    const prefix = lang.split("-")[0].toLowerCase();
    const prefixGender = voices.find(
      (v) => v.lang.toLowerCase().startsWith(prefix) && genderRegex.test(v.name)
    );
    if (prefixGender) return prefixGender;

    const prefixMatch = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (prefixMatch) return prefixMatch;

    return voices.find((v) => genderRegex.test(v.name)) ?? voices[0];
  }

  public async play(opts: PlayOptions): Promise<void> {
    this.stop(false);
    const seq = ++this.playSeq;
    const cleaned = opts.text
      .replace(/```[\s\S]*?```/g, " [code block] ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[*_#>~]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (!cleaned) {
      opts.onDone?.();
      return;
    }

    this.currentVolume = opts.profile.volume;
    this.currentMuted = opts.muted;
    this.activeDoneCallback = opts.onDone ?? null;
    this.activeStatusCallback = opts.onStatusChange ?? null;
    this.activeAmpCallback = opts.onAmplitude ?? null;

    opts.onStatusChange?.("loading");

    // Try server neural TTS unless user explicitly chose browser-speech
    if (opts.provider !== "browser-speech") {
      try {
        const resp = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: cleaned,
            voiceIdentity: opts.profile.id,
            provider: opts.provider,
            language: opts.profile.language,
            emotion: opts.profile.emotion,
            speed: opts.profile.speed,
            pitch: opts.profile.pitch,
          }),
        });

        if (seq !== this.playSeq) return;

        if (resp.ok) {
          const data = (await resp.json()) as {
            audioBase64?: string;
            mimeType?: string;
            providerUsed?: string;
          };
          if (data.audioBase64) {
            const mime = data.mimeType || "audio/wav";
            const audio = new Audio(`data:${mime};base64,${data.audioBase64}`);
            audio.volume = this.currentMuted ? 0 : this.currentVolume;
            audio.playbackRate = Math.max(0.65, Math.min(1.6, opts.profile.speed));
            this.audioEl = audio;

            try {
              const AudioContextCtor =
                window.AudioContext ||
                (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
              if (AudioContextCtor) {
                if (!this.audioCtx) {
                  this.audioCtx = new AudioContextCtor();
                }
                if (this.audioCtx.state === "suspended") {
                  await this.audioCtx.resume();
                }
                const analyser = this.audioCtx.createAnalyser();
                analyser.fftSize = 128;
                const src = this.audioCtx.createMediaElementSource(audio);
                src.connect(analyser);
                analyser.connect(this.audioCtx.destination);
                this.analyser = analyser;
                this.sourceNode = src;
              }
            } catch {
              // If Web Audio analyser fails, play raw Audio element without lip meter
            }

            audio.onended = () => {
              if (seq !== this.playSeq) return;
              this.cleanupAudioNodes();
              this.activeStatusCallback?.("idle");
              const done = this.activeDoneCallback;
              this.activeDoneCallback = null;
              done?.();
            };
            audio.onerror = () => {
              if (seq !== this.playSeq) return;
              this.cleanupAudioNodes();
              this.activeStatusCallback?.("idle");
              const done = this.activeDoneCallback;
              this.activeDoneCallback = null;
              done?.();
            };

            opts.onProviderUsed?.(data.providerUsed || "neural-tts");
            opts.onStatusChange?.("playing");
            await audio.play();
            this.startAnalyserLoop();
            return;
          }
        } else {
          const errJson = (await resp.json().catch(() => ({}))) as { error?: string };
          if (opts.provider !== "auto") {
            opts.onError?.(errJson.error || `Selected voice provider failed (${resp.status}).`);
          }
        }
      } catch (err) {
        if (seq !== this.playSeq) return;
        if (opts.provider !== "auto") {
          opts.onError?.(
            err instanceof Error ? err.message : "Voice API unavailable; using browser fallback."
          );
        }
      }
    }

    if (seq !== this.playSeq) return;

    // Real Browser SpeechSynthesis Fallback
    if ("speechSynthesis" in window) {
      const lang = detectClientSpeechLanguage(cleaned, opts.profile.language);
      const utter = new SpeechSynthesisUtterance(cleaned.slice(0, 1800));
      utter.lang = lang;
      utter.rate = Math.max(0.65, Math.min(1.6, opts.profile.speed));
      utter.pitch = Math.max(0.6, Math.min(1.5, opts.profile.pitch));
      utter.volume = this.currentMuted ? 0 : this.currentVolume;
      const chosenVoice = this.pickBrowserVoice(lang, opts.profile.voiceType);
      if (chosenVoice) utter.voice = chosenVoice;

      this.synthSpeaking = true;
      this.synthPaused = false;
      opts.onProviderUsed?.("browser-speech");
      opts.onStatusChange?.("playing");
      this.startSpeechSynthCadenceLoop();

      utter.onend = () => {
        if (seq !== this.playSeq) return;
        this.synthSpeaking = false;
        this.synthPaused = false;
        this.stopMeters();
        this.activeStatusCallback?.("idle");
        const done = this.activeDoneCallback;
        this.activeDoneCallback = null;
        done?.();
      };
      utter.onerror = () => {
        if (seq !== this.playSeq) return;
        this.synthSpeaking = false;
        this.synthPaused = false;
        this.stopMeters();
        this.activeStatusCallback?.("idle");
        const done = this.activeDoneCallback;
        this.activeDoneCallback = null;
        done?.();
      };

      window.speechSynthesis.speak(utter);
      return;
    }

    opts.onError?.("Speech synthesis is unavailable in this browser.");
    opts.onStatusChange?.("idle");
    opts.onDone?.();
  }
}

export const voiceAudioController = new VoiceAudioController();
