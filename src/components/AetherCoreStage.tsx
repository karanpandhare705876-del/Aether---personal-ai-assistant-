import React, { useEffect, useRef, useState } from "react";
import {
  RotateCcw,
  Maximize2,
  Minimize2,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AetherActivityState, CoreVisualMode } from "../types/aether";
import {
  AerisSpatialState,
  AppVoiceCommandType,
  classifyVoiceCommand,
  DEFAULT_AERIS_SPATIAL_STATE,
} from "../utils/aerisVoiceCommands";
import { performanceManager } from "../utils/performanceManager";
import { AetherLogo } from "./AetherLogo";

interface AetherCoreStageProps {
  mode?: CoreVisualMode;
  onModeChange?: (mode: CoreVisualMode) => void;
  activity: AetherActivityState;
  speechAmplitude?: number;
  aerisState: AerisSpatialState;
  onUpdateAerisState: React.Dispatch<React.SetStateAction<AerisSpatialState>>;
  onAppVoiceCommand?: (command: AppVoiceCommandType, rawText: string) => void;
  muted?: boolean;
  onToggleMute?: () => void;
}

const ACTIVITY_LABELS: Record<AetherActivityState, string> = {
  idle: "Standby",
  listening: "Listening",
  searching: "Searching Web",
  thinking: "Reasoning",
  speaking: "Speaking",
  error: "Attention",
  offline: "Offline",
};

export const AetherCoreStage: React.FC<AetherCoreStageProps> = ({
  activity,
  speechAmplitude = 0,
  onUpdateAerisState,
  onAppVoiceCommand,
  muted = false,
  onToggleMute,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [coreImgFailed, setCoreImgFailed] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const [fullscreenStage, setFullscreenStage] = useState(false);

  const resetActiveVisual = () => {
    onUpdateAerisState({ ...DEFAULT_AERIS_SPATIAL_STATE, lastCommand: "Reset to center" });
    pointerRef.current.x = 0;
    pointerRef.current.y = 0;
    pointerRef.current.pulse = 0.85;
  };

  const handleVoiceCommandTrigger = () => {
    if (voiceListening) {
      setVoiceListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: ((e: { error?: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: ((e: { error?: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };

    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setVoiceFeedback(
        "Browser voice recognition is unsupported here; open Chatbot to type or talk."
      );
      return;
    }

    const rec = new Rec();
    rec.lang = "en-IN";
    rec.interimResults = false;
    let transcript = "";

    rec.onresult = (ev) => {
      transcript = ev.results?.[0]?.[0]?.transcript ?? "";
    };
    rec.onerror = (ev) => {
      setVoiceListening(false);
      setVoiceFeedback(
        ev.error === "not-allowed"
          ? "Microphone permission denied. Allow mic access to use voice commands."
          : "Could not hear a command clearly — try again."
      );
    };
    rec.onend = () => {
      setVoiceListening(false);
      const clean = transcript.trim();
      if (!clean) return;
      const parsed = classifyVoiceCommand(clean);
      if (parsed?.kind === "app") {
        onAppVoiceCommand?.(parsed.command, clean);
        setVoiceFeedback(`Triggered: "${clean}"`);
      } else {
        setVoiceFeedback(`Heard "${clean}" — opening Chatbot or try "Hey AETHER" / "Hey AERIS".`);
      }
    };

    setVoiceFeedback("Listening for command (e.g. 'Hey AETHER', 'Hey AERIS', 'Open IDE', 'Voice mode on')...");
    setVoiceListening(true);
    try {
      rec.start();
    } catch {
      setVoiceListening(false);
      setVoiceFeedback("Could not start browser speech recognition.");
    }
  };

  const pointerRef = useRef({
    x: 0,
    y: 0,
    pulse: 0,
    targetAmp: 0,
    smoothAmp: 0,
  });

  pointerRef.current.targetAmp = speechAmplitude;

  // High-FPS interactive AETHER blue energy-orb canvas responding to real voice activity & system state
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let time = 0;
    let isVisible = document.visibilityState === "visible";
    let isInViewport = true;
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motionMult = prefersReducedMotion ? 0.2 : 1;

    const qualityProfile = performanceManager.getQualityProfile();
    const particleCount = qualityProfile.particleCount;
    const particles = Array.from({ length: particleCount }, (_, idx) => ({
      angle: (idx / particleCount) * Math.PI * 2,
      radius: 90 + (idx % 6) * 14,
      speed: (0.0045 + (idx % 4) * 0.0018) * (idx % 2 === 0 ? 1 : -1),
      size: 1.0 + (idx % 3) * 0.65,
      alpha: 0.36 + (idx % 4) * 0.14,
      isWhite: idx % 4 === 0,
    }));

    const scheduleNext = () => {
      if (!isVisible || !isInViewport) {
        performanceManager.setAnimationsPaused(true);
        animId = 0;
        return;
      }
      performanceManager.setAnimationsPaused(false);
      animId = requestAnimationFrame(render);
    };

    const onVisibilityChange = () => {
      isVisible = document.visibilityState === "visible";
      if (isVisible && isInViewport && animId === 0) {
        scheduleNext();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        isInViewport = entry.isIntersecting;
        if (isVisible && isInViewport && animId === 0) {
          scheduleNext();
        }
      });
      observer.observe(canvas);
    }

    const render = () => {
      if (!isVisible || !isInViewport) {
        performanceManager.setAnimationsPaused(true);
        animId = 0;
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(280, rect.width);
      const height = Math.max(240, rect.height);
      const prof = performanceManager.getQualityProfile();
      const dpr = Math.min(window.devicePixelRatio || 1, prof.maxDpr, width < 640 ? 1.5 : 2);
      if (
        canvas.width !== Math.round(width * dpr) ||
        canvas.height !== Math.round(height * dpr)
      ) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const isOffline = activity === "offline";
      const isError = activity === "error";
      const isThinking = activity === "thinking";
      const isListening = activity === "listening";
      const isSpeaking = activity === "speaking";
      const isSearching = activity === "searching";
      const isBusy = activity !== "idle" && !isOffline;

      const speedMult = (isOffline
        ? 0.25
        : isThinking
        ? 2.4
        : isSpeaking || isListening
        ? 1.95
        : isSearching
        ? 1.65
        : 0.95) * motionMult;

      time += 0.018 * speedMult;
      pointerRef.current.pulse *= 0.92;
      pointerRef.current.smoothAmp +=
        (pointerRef.current.targetAmp - pointerRef.current.smoothAmp) * 0.28;

      const amp = pointerRef.current.smoothAmp;
      const breath = Math.sin(time * 1.4) * 3.5;
      const baseR = Math.min(width, height) * 0.33 + breath * 0.4;
      const cx = width / 2 + pointerRef.current.x * 10;
      const cy = height / 2 + pointerRef.current.y * 8;
      const pulseOffset = pointerRef.current.pulse * 12 + amp * 20;

      // Primary volumetric blue-white plasma aura
      const aura = ctx.createRadialGradient(
        cx,
        cy,
        baseR * 0.12,
        cx,
        cy,
        baseR * 1.56 + pulseOffset
      );
      aura.addColorStop(
        0,
        `rgba(255, 255, 255, ${isOffline ? 0.12 : 0.28 + amp * 0.34})`
      );
      aura.addColorStop(
        0.34,
        isError
          ? `rgba(244, 63, 94, ${0.3 + amp * 0.22})`
          : isOffline
          ? "rgba(100, 116, 139, 0.18)"
          : isListening
          ? `rgba(45, 212, 191, ${0.3 + amp * 0.28})`
          : isThinking
          ? `rgba(96, 165, 250, ${0.34 + amp * 0.24})`
          : `rgba(56, 189, 248, ${0.32 + amp * 0.3})`
      );
      aura.addColorStop(
        0.72,
        isError
          ? "rgba(190, 18, 60, 0.12)"
          : isOffline
          ? "rgba(30, 41, 59, 0.08)"
          : "rgba(37, 99, 235, 0.18)"
      );
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.58 + pulseOffset, 0, Math.PI * 2);
      ctx.fill();

      // Multi-shell plasma containment rings
      for (let arc = 0; arc < 5; arc++) {
        const direction = arc % 2 === 0 ? 1 : -1;
        const start = time * (1.0 + arc * 0.28) * direction + arc * 1.45;
        const span = Math.PI * (0.4 + (arc % 2) * 0.25 + amp * 0.28);
        ctx.beginPath();
        ctx.arc(
          cx,
          cy,
          baseR + (4 + arc * 7.5) + pulseOffset * 0.44,
          start,
          start + span
        );
        ctx.strokeStyle =
          arc === 0
            ? isOffline
              ? "rgba(226, 232, 240, 0.4)"
              : "rgba(255, 255, 255, 0.92)"
            : isError
            ? "rgba(251, 113, 133, 0.75)"
            : isOffline
            ? "rgba(148, 163, 184, 0.4)"
            : isListening
            ? "rgba(94, 234, 212, 0.78)"
            : "rgba(56, 189, 248, 0.8)";
        ctx.lineWidth = arc === 0 ? 2.1 + amp * 1.3 : 1.25;
        ctx.stroke();
      }

      // Live voice-reactive waveform ring when active
      if (isBusy || amp > 0.02) {
        const wavePts = 56;
        ctx.beginPath();
        for (let i = 0; i <= wavePts; i++) {
          const theta = (i / wavePts) * Math.PI * 2;
          const jitter =
            Math.sin(theta * 6 + time * 4.2) * (2.6 + amp * 11) +
            Math.cos(theta * 11 - time * 5.4) * (1.4 + amp * 6);
          const rr = baseR * 1.03 + jitter;
          const vx = cx + Math.cos(theta) * rr;
          const vy = cy + Math.sin(theta) * rr;
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.strokeStyle = isError
          ? "rgba(253, 164, 175, 0.6)"
          : isListening
          ? "rgba(153, 246, 228, 0.72)"
          : "rgba(186, 230, 253, 0.68)";
        ctx.lineWidth = 1.25 + amp * 0.6;
        ctx.stroke();
      }

      for (const p of particles) {
        p.angle += p.speed * speedMult * (1 + amp * 0.95);
        const rScaled = (p.radius / 145) * (baseR + amp * 14);
        const px = cx + Math.cos(p.angle) * rScaled + pointerRef.current.x * 6;
        const py = cy + Math.sin(p.angle) * rScaled + pointerRef.current.y * 6;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.isWhite
          ? `rgba(240, 249, 255, ${isBusy ? 0.95 : 0.62})`
          : isError
          ? "rgba(251, 113, 133, 0.75)"
          : isOffline
          ? "rgba(148, 163, 184, 0.45)"
          : `rgba(56, 189, 248, ${isBusy ? Math.min(1, p.alpha + 0.3) : p.alpha})`;
        ctx.fill();
      }

      scheduleNext();
    };

    scheduleNext();
    return () => {
      cancelAnimationFrame(animId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      observer?.disconnect();
      performanceManager.setAnimationsPaused(true);
    };
  }, [activity]);

  return (
    <section
      id="core-stage"
      className="mx-auto max-w-[1440px] px-3 pt-4 pb-3 sm:px-6"
    >
      <div
        className={
          fullscreenStage
            ? "fixed inset-0 z-50 flex flex-col bg-black"
            : "relative overflow-hidden rounded-2xl border border-neutral-800 bg-[#050608]"
        }
      >
        {/* Clean AETHER Core Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 px-3.5 py-2.5 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-xl border border-neutral-800 bg-black px-3 py-1.5">
              <AetherLogo
                className="h-5 w-5"
                animated={activity !== "idle" && activity !== "offline"}
              />
              <span className="font-display text-sm font-semibold tracking-wide text-white">
                AETHER
              </span>
            </div>

            <span className="text-xs font-mono text-neutral-400">
              {ACTIVITY_LABELS[activity]}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleVoiceCommandTrigger}
              title="Speak voice command (Hey AETHER, Hey AERIS, Open IDE)"
              aria-label="Voice Command"
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                voiceListening
                  ? "border-rose-500/70 bg-rose-500/20 text-rose-200"
                  : "border-neutral-800 bg-black text-neutral-300 hover:text-white"
              }`}
            >
              {voiceListening ? (
                <MicOff className="h-3.5 w-3.5" />
              ) : (
                <Mic className="h-3.5 w-3.5 text-sky-400" />
              )}
              <span className="hidden md:inline">
                {voiceListening ? "Listening" : "Voice Cmd"}
              </span>
            </button>

            {onToggleMute && (
              <button
                type="button"
                onClick={onToggleMute}
                title={muted ? "Unmute Audio" : "Mute Audio"}
                aria-label={muted ? "Unmute Audio" : "Mute Audio"}
                className={`inline-flex min-h-[36px] items-center justify-center rounded-lg border px-2.5 cursor-pointer transition-colors ${
                  muted
                    ? "border-amber-500/50 bg-amber-950/20 text-amber-200"
                    : "border-neutral-800 bg-black text-neutral-300 hover:text-white"
                }`}
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-sky-400" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={resetActiveVisual}
              title="Reset orb center"
              aria-label="Reset stage position"
              className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-neutral-800 bg-black px-2.5 text-neutral-300 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setFullscreenStage((v) => !v)}
              title={fullscreenStage ? "Exit Fullscreen" : "Fullscreen Stage"}
              aria-label={fullscreenStage ? "Exit Fullscreen" : "Fullscreen Stage"}
              className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-neutral-800 bg-black px-2.5 text-neutral-300 hover:text-white cursor-pointer"
            >
              {fullscreenStage ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {voiceFeedback && (
          <div className="flex items-center justify-between gap-2 border-b border-neutral-800 bg-sky-950/25 px-4 py-1.5 text-[11px] text-sky-200">
            <span>{voiceFeedback}</span>
            <button
              type="button"
              onClick={() => setVoiceFeedback(null)}
              className="text-neutral-400 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Interactive AETHER Plasma Energy Orb */}
        <div
          onPointerDown={() => {
            pointerRef.current.pulse = 1;
          }}
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            pointerRef.current.x =
              ((e.clientX - rect.left) / rect.width - 0.5) * 2;
            pointerRef.current.y =
              ((e.clientY - rect.top) / rect.height - 0.5) * 2;
          }}
          onDoubleClick={resetActiveVisual}
          data-testid="aether-orb-stage"
          data-activity={activity}
          className={`relative flex ${
            fullscreenStage ? "flex-1" : "h-[300px] sm:h-[380px]"
          } w-full items-center justify-center overflow-hidden select-none bg-[radial-gradient(circle_at_50%_50%,rgba(56,189,248,0.16)_0%,#03050a_65%,#000000_100%)]`}
        >
          {!coreImgFailed ? (
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center transition-transform duration-150 ease-out"
              style={{
                transform: `scale(${
                  (activity !== "idle" && activity !== "offline" ? 1.05 : 1.0) +
                  speechAmplitude * 0.08
                })`,
              }}
            >
              <div
                className="relative aspect-square h-56 w-56 sm:h-72 sm:w-72 overflow-hidden rounded-full shadow-[0_0_90px_rgba(56,189,248,0.42)]"
                style={{
                  maskImage:
                    "radial-gradient(circle, rgba(0,0,0,1) 58%, rgba(0,0,0,0) 78%)",
                  WebkitMaskImage:
                    "radial-gradient(circle, rgba(0,0,0,1) 58%, rgba(0,0,0,0) 78%)",
                }}
              >
                <img
                  src="/assets/aistudio/Screenshot_20261213-151329_71e9b18c.jpg"
                  alt="AETHER Plasma Core"
                  referrerPolicy="no-referrer"
                  onError={() => setCoreImgFailed(true)}
                  className="h-full w-full object-cover object-center mix-blend-screen brightness-110 contrast-115"
                />
              </div>
            </div>
          ) : (
            <div
              className="pointer-events-none absolute aspect-square h-52 w-52 rounded-full bg-[radial-gradient(circle,#ffffff_0%,#bae6fd_24%,#0284c7_54%,transparent_74%)] opacity-90 transition-transform duration-150"
              style={{
                transform: `scale(${1 + speechAmplitude * 0.08})`,
              }}
            />
          )}
          <canvas
            ref={canvasRef}
            className="relative z-20 h-full w-full pointer-events-none"
          />
        </div>
      </div>
    </section>
  );
};
