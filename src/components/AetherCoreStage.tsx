import React, { useEffect, useRef, useState } from "react";
import { Cpu, Sparkles, ZoomIn, ZoomOut, Move, RotateCcw } from "lucide-react";
import { AetherActivityState, CoreVisualMode } from "../types/aether";
import {
  AerisCommandType,
  AerisSpatialState,
  applyAerisCommand,
  DEFAULT_AERIS_SPATIAL_STATE,
} from "../utils/aerisVoiceCommands";

interface AetherCoreStageProps {
  mode: CoreVisualMode;
  onModeChange: (mode: CoreVisualMode) => void;
  activity: AetherActivityState;
  speechAmplitude?: number;
  aerisState: AerisSpatialState;
  onUpdateAerisState: React.Dispatch<React.SetStateAction<AerisSpatialState>>;
}

const MIN_ZOOM = 0.65;
const MAX_ZOOM = 2.15;
const ZOOM_STEP = 0.15;

function clampZoom(val: number): number {
  return Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, val)) * 100) / 100;
}

export const AetherCoreStage: React.FC<AetherCoreStageProps> = ({
  mode,
  onModeChange,
  activity,
  speechAmplitude = 0,
  aerisState,
  onUpdateAerisState,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [coreZoom, setCoreZoom] = useState(1);
  const [coreImgFailed, setCoreImgFailed] = useState(false);
  const [aerisImgFailed, setAerisImgFailed] = useState(false);
  const [aerisDragMove, setAerisDragMove] = useState(false);

  const activeZoom = mode === "core" ? coreZoom : aerisState.zoom;

  const updateActiveZoom = (updater: (prev: number) => number) => {
    if (mode === "core") {
      setCoreZoom((prev) => clampZoom(updater(prev)));
    } else {
      onUpdateAerisState((prev) => ({
        ...prev,
        zoom: clampZoom(updater(prev.zoom)),
      }));
    }
  };

  const resetActiveVisual = () => {
    if (mode === "core") {
      setCoreZoom(1);
    } else {
      onUpdateAerisState({ ...DEFAULT_AERIS_SPATIAL_STATE });
    }
  };

  const pointerRef = useRef({
    x: 0,
    y: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    pulse: 0,
    smoothZoom: 1,
    targetZoom: 1,
    targetAmp: 0,
    smoothAmp: 0,
    pinchStartDist: 0,
    pinchStartZoom: 1,
    origOffsetX: 0,
    origOffsetY: 0,
  });

  pointerRef.current.targetZoom = activeZoom;
  pointerRef.current.targetAmp = speechAmplitude;

  // Lightweight 60fps canvas ambient ring / plasma aura / lip-waveform overlay
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let time = 0;

    const particles = Array.from({ length: 42 }, (_, idx) => ({
      angle: (idx / 42) * Math.PI * 2,
      radius: 105 + (idx % 5) * 14,
      speed: (0.004 + (idx % 4) * 0.0018) * (idx % 2 === 0 ? 1 : -1),
      size: 1.1 + (idx % 3) * 0.65,
      alpha: 0.35 + (idx % 4) * 0.14,
      isWhite: idx % 5 === 0,
    }));

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(280, rect.width);
      const height = Math.max(240, rect.height);
      if (
        canvas.width !== Math.round(width * dpr) ||
        canvas.height !== Math.round(height * dpr)
      ) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const isBusy = activity !== "idle";
      const speedMult =
        activity === "thinking" || activity === "coding"
          ? 2.1
          : activity === "speaking" || activity === "listening"
          ? 1.85
          : activity === "searching"
          ? 1.45
          : 1.0;

      time += 0.018 * speedMult;
      pointerRef.current.pulse *= 0.92;
      pointerRef.current.smoothZoom +=
        (pointerRef.current.targetZoom - pointerRef.current.smoothZoom) * 0.16;
      pointerRef.current.smoothAmp +=
        (pointerRef.current.targetAmp - pointerRef.current.smoothAmp) * 0.28;

      const z = pointerRef.current.smoothZoom;
      const amp = pointerRef.current.smoothAmp;

      if (mode === "core") {
        // AI Core (ATLAS) — Electric Blue + White Plasma Core
        const cx = width / 2;
        const cy = height / 2;
        const baseR = Math.min(width, height) * 0.35 * z;
        const pulseOffset = pointerRef.current.pulse * 12 + amp * 15;

        const aura = ctx.createRadialGradient(
          cx,
          cy,
          baseR * 0.15,
          cx,
          cy,
          baseR * 1.45 + pulseOffset
        );
        aura.addColorStop(0, `rgba(255, 255, 255, ${0.22 + amp * 0.25})`);
        aura.addColorStop(0.32, `rgba(56, 189, 248, ${0.22 + amp * 0.25})`);
        aura.addColorStop(0.7, "rgba(37, 99, 235, 0.12)");
        aura.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * 1.48 + pulseOffset, 0, Math.PI * 2);
        ctx.fill();

        for (let arc = 0; arc < 3; arc++) {
          const start = time * (1.1 + arc * 0.32) + arc * 2.1;
          const span = Math.PI * (0.42 + (arc % 2) * 0.2 + amp * 0.22);
          ctx.beginPath();
          ctx.arc(
            cx,
            cy,
            baseR + (6 + arc * 9) * z + pulseOffset * 0.45,
            start,
            start + span
          );
          ctx.strokeStyle =
            arc === 0 ? "rgba(255, 255, 255, 0.85)" : "rgba(56, 189, 248, 0.72)";
          ctx.lineWidth = arc === 0 ? 1.9 + amp * 1.2 : 1.3;
          ctx.stroke();
        }

        for (const p of particles) {
          p.angle += p.speed * speedMult * (1 + amp * 0.8);
          const rScaled = (p.radius / 150) * (baseR + amp * 12);
          const px = cx + Math.cos(p.angle) * rScaled + pointerRef.current.x * 8;
          const py = cy + Math.sin(p.angle) * rScaled + pointerRef.current.y * 8;
          ctx.beginPath();
          ctx.arc(px, py, p.size * Math.min(1.3, 0.8 + z * 0.2), 0, Math.PI * 2);
          ctx.fillStyle = p.isWhite
            ? `rgba(240, 249, 255, ${isBusy ? 0.92 : 0.62})`
            : `rgba(56, 189, 248, ${isBusy ? Math.min(1, p.alpha + 0.28) : p.alpha})`;
          ctx.fill();
        }
      } else {
        // AERIS Hologram Emitter Pedestal, Volumetric Cone & Live Vocal Ring
        const cx = width / 2 + aerisState.offsetX;
        const cy = height / 2 + aerisState.offsetY;
        const scale = Math.min(width, height) * 0.34 * z;

        // Hologram projection base beam
        const coneGrad = ctx.createLinearGradient(cx, height - 10, cx, cy - scale);
        coneGrad.addColorStop(0, "rgba(56, 189, 248, 0.28)");
        coneGrad.addColorStop(0.55, "rgba(56, 189, 248, 0.08)");
        coneGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.beginPath();
        ctx.moveTo(cx - 52 * Math.min(1.3, z), height - 12);
        ctx.lineTo(cx + 52 * Math.min(1.3, z), height - 12);
        ctx.lineTo(cx + scale * 1.0, cy - scale * 0.8);
        ctx.lineTo(cx - scale * 1.0, cy - scale * 0.8);
        ctx.closePath();
        ctx.fillStyle = coneGrad;
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(cx, height - 12, 62 * Math.min(1.35, z), 8, 0, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(125, 211, 252, 0.7)";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Synchronized AIRA vocal resonance rings when speaking
        if (amp > 0.03 || activity === "speaking") {
          for (let ring = 0; ring < 2; ring++) {
            const rr = scale * (0.9 + ring * 0.2 + amp * 0.25);
            ctx.beginPath();
            ctx.ellipse(cx, height - 14, rr, rr * 0.22, 0, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(186, 230, 253, ${0.42 + amp * 0.45})`;
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [mode, activity, aerisState.offsetX, aerisState.offsetY]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.setPointerCapture) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore unsupported capture
      }
    }
    pointerRef.current.dragging = true;
    pointerRef.current.lastX = e.clientX;
    pointerRef.current.lastY = e.clientY;
    pointerRef.current.origOffsetX = aerisState.offsetX;
    pointerRef.current.origOffsetY = aerisState.offsetY;
    pointerRef.current.pulse = 1;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    pointerRef.current.x = nx;
    pointerRef.current.y = ny;

    if (mode === "hologram") {
      if (pointerRef.current.dragging) {
        const dx = e.clientX - pointerRef.current.lastX;
        const dy = e.clientY - pointerRef.current.lastY;
        if (aerisDragMove && !aerisState.lockedStay) {
          onUpdateAerisState((prev) => ({
            ...prev,
            offsetX: Math.max(-220, Math.min(220, prev.offsetX + dx)),
            offsetY: Math.max(-90, Math.min(90, prev.offsetY + dy)),
            followMode: false,
          }));
        } else {
          onUpdateAerisState((prev) => ({
            ...prev,
            rotYDeg: (prev.rotYDeg + dx * 0.65) % 360,
            rotXDeg: Math.max(-28, Math.min(28, prev.rotXDeg - dy * 0.35)),
          }));
        }
        pointerRef.current.lastX = e.clientX;
        pointerRef.current.lastY = e.clientY;
      } else if (aerisState.followMode && !aerisState.lockedStay) {
        onUpdateAerisState((prev) => ({
          ...prev,
          offsetX: Math.max(-160, Math.min(160, Math.round(nx * 110))),
          offsetY: Math.max(-55, Math.min(55, Math.round(ny * 40))),
        }));
      }
    }
  };

  const handlePointerUp = () => {
    pointerRef.current.dragging = false;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pointerRef.current.pinchStartDist = Math.hypot(dx, dy);
      pointerRef.current.pinchStartZoom = activeZoom;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pointerRef.current.pinchStartDist > 0) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / pointerRef.current.pinchStartDist;
      updateActiveZoom(() => pointerRef.current.pinchStartZoom * ratio);
    }
  };

  const triggerAerisMotion = (cmd: AerisCommandType) => {
    onUpdateAerisState((prev) => applyAerisCommand(prev, cmd));
  };

  const mouthWaveScale = 0.65 + speechAmplitude * 2.2;

  return (
    <section
      id="core-stage"
      className="mx-auto max-w-[1440px] px-4 pt-5 pb-3 sm:px-6"
    >
      <div className="relative overflow-hidden rounded-2xl border border-neutral-800 bg-[#050608]">
        {/* Clean Mode Switch + Minimal Zoom Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800/80 px-4 py-3 sm:px-5">
          <div
            role="tablist"
            aria-label="Visual Mode"
            className="inline-flex items-center rounded-xl border border-neutral-800 bg-black p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "core"}
              onClick={() => onModeChange("core")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === "core"
                  ? "bg-white text-black"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              <Cpu className="h-4 w-4 shrink-0" />
              <span>AI Core</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "hologram"}
              onClick={() => onModeChange("hologram")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === "hologram"
                  ? "bg-white text-black"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>AERIS</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {mode === "hologram" && (
              <>
                <button
                  type="button"
                  onClick={() => setAerisDragMove((v) => !v)}
                  title={aerisDragMove ? "Drag Mode: Reposition AERIS" : "Drag Mode: 360° Rotate AERIS"}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer transition-colors ${
                    aerisDragMove
                      ? "border-sky-500/60 bg-sky-500/15 text-sky-300"
                      : "border-neutral-800 bg-black text-neutral-300 hover:text-white"
                  }`}
                >
                  <Move className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {aerisDragMove ? "Move" : "360°"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerAerisMotion("reset")}
                  title="Return AERIS to original position"
                  aria-label="Reset AERIS position"
                  className="rounded-lg border border-neutral-800 bg-black p-1.5 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            <div
              className="inline-flex items-center gap-1 rounded-xl border border-neutral-800 bg-black p-1"
              aria-label={`${mode === "core" ? "AI Core" : "AERIS"} zoom controls`}
            >
              <button
                type="button"
                onClick={() => updateActiveZoom((z) => z - ZOOM_STEP)}
                disabled={activeZoom <= MIN_ZOOM}
                title="Zoom Out"
                aria-label="Zoom out"
                className="rounded-lg p-1.5 text-neutral-300 hover:bg-neutral-900 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => updateActiveZoom((z) => z + ZOOM_STEP)}
                disabled={activeZoom >= MAX_ZOOM}
                title="Zoom In"
                aria-label="Zoom in"
                className="rounded-lg p-1.5 text-neutral-300 hover:bg-neutral-900 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Visual Canvas Container */}
        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onDoubleClick={resetActiveVisual}
          className={`relative flex h-[320px] sm:h-[390px] w-full items-center justify-center overflow-hidden select-none cursor-grab active:cursor-grabbing ${
            mode === "core"
              ? "bg-[radial-gradient(circle_at_50%_50%,rgba(56,189,248,0.16)_0%,#03050a_65%,#000000_100%)]"
              : "bg-[radial-gradient(circle_at_50%_46%,rgba(56,189,248,0.18)_0%,#040711_62%,#000000_100%)]"
          } ${mode === "hologram" ? "touch-none" : "touch-pan-y"}`}
        >
          {/* MODE 1: AETHER PLASMA CORE (ATLAS) */}
          {mode === "core" && !coreImgFailed && (
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center transition-transform duration-200 ease-out"
              style={{
                transform: `scale(${
                  coreZoom * (activity !== "idle" ? 1.05 : 1.0)
                })`,
              }}
            >
              <div
                className="relative aspect-square h-60 w-60 sm:h-72 sm:w-72 overflow-hidden rounded-full shadow-[0_0_90px_rgba(56,189,248,0.38)]"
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
          )}

          {mode === "core" && coreImgFailed && (
            <div
              className="pointer-events-none absolute aspect-square h-52 w-52 rounded-full bg-[radial-gradient(circle,#ffffff_0%,#bae6fd_24%,#0284c7_54%,transparent_74%)] opacity-90 transition-transform duration-200"
              style={{ transform: `scale(${coreZoom})` }}
            />
          )}

          {/* MODE 2: AERIS HOLOGRAM CHARACTER (AIRA) — Distinct 3D Rotating Winged Projection + Lip-Sync */}
          {mode === "hologram" && (
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center transition-transform duration-200 ease-out"
              style={{
                perspective: "950px",
                transform: `translate3d(${aerisState.offsetX}px, ${aerisState.offsetY}px, 0) scale(${aerisState.zoom})`,
              }}
            >
              <div
                className="relative flex items-center justify-center h-[280px] w-[220px] sm:h-[340px] sm:w-[270px] transition-transform duration-150 ease-out"
                style={{
                  transform: `rotateX(${aerisState.rotXDeg}deg) rotateY(${aerisState.rotYDeg}deg)`,
                  transformStyle: "preserve-3d",
                }}
              >
                {/* Winged Sapphire Hologram Halo Frame */}
                <div className="absolute inset-2 rounded-3xl border border-sky-400/25 bg-[radial-gradient(circle_at_50%_40%,rgba(56,189,248,0.18),transparent_72%)] shadow-[0_0_55px_rgba(56,189,248,0.24)]" />

                {!aerisImgFailed ? (
                  <img
                    src="/assets/aistudio/file_00000000710c8210842d5ceee15dd639_b510347d.png"
                    alt="AERIS Hologram"
                    referrerPolicy="no-referrer"
                    onError={() => setAerisImgFailed(true)}
                    className={`relative z-10 h-full w-full object-contain drop-shadow-[0_0_24px_rgba(56,189,248,0.45)] transition-transform duration-300 ${
                      activity === "speaking" ? "scale-[1.02]" : ""
                    }`}
                  />
                ) : (
                  <div className="relative z-10 flex h-56 w-40 flex-col items-center justify-center rounded-2xl border border-sky-400/40 bg-sky-950/30 text-sky-200 text-xs">
                    AERIS
                  </div>
                )}

                {/* Holographic Scanline Overlay */}
                <div
                  className="pointer-events-none absolute inset-x-4 top-2 bottom-2 z-20 rounded-2xl opacity-30"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(0deg, rgba(125,211,252,0.16) 0px, rgba(125,211,252,0.16) 1px, transparent 1px, transparent 5px)",
                  }}
                />

                {/* Synchronized AIRA Lip/Vocal Energy Resonance Bar over Upper Collar/Voice Focus */}
                {(speechAmplitude > 0.03 || activity === "speaking") && (
                  <div className="pointer-events-none absolute top-[30%] left-1/2 -translate-x-1/2 z-30 flex items-center gap-0.5 rounded-full bg-black/55 px-2 py-0.5 border border-sky-400/40">
                    {[0, 1, 2, 3, 4].map((idx) => {
                      const bell = 1 - Math.abs(idx - 2) * 0.25;
                      const h = Math.max(4, Math.min(18, 6 * mouthWaveScale * bell));
                      return (
                        <span
                          key={idx}
                          className="w-0.5 rounded-full bg-sky-300 transition-all duration-75"
                          style={{ height: `${h}px` }}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          <canvas ref={canvasRef} className="relative z-20 h-full w-full pointer-events-none" />
        </div>
      </div>
    </section>
  );
};
