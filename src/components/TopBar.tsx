import React from "react";
import { ArrowLeft, AudioLines, Layers } from "lucide-react";
import { ActivePage, VoiceIdentityId } from "../types/aether";
import { AetherLogo } from "./AetherLogo";

interface TopBarProps {
  activePage: ActivePage;
  activeVoice: VoiceIdentityId;
  floatingOpen: boolean;
  onNavigate: (page: ActivePage) => void;
  onToggleFloating: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activePage,
  activeVoice,
  floatingOpen,
  onNavigate,
  onToggleFloating,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-neutral-800 bg-black">
      <div className="mx-auto flex h-[58px] max-w-[1440px] items-center justify-between gap-3 px-3 sm:px-6">
        <div className="flex items-center gap-2.5 shrink-0">
          {activePage !== "dashboard" && (
            <button
              type="button"
              onClick={() => onNavigate("dashboard")}
              aria-label="Back to Dashboard"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-neutral-600 hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Back</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate("dashboard")}
            aria-label="AETHER Dashboard"
            className="flex items-center gap-2.5 shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer group"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-sky-500/35 bg-[#040914] p-0.5 transition-transform duration-150 group-hover:scale-105">
              <AetherLogo className="h-full w-full" />
            </span>
            <span className="hidden xs:inline font-display text-sm font-semibold tracking-tight text-white">
              AETHER
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate("voice")}
            aria-label="Voice Settings"
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activePage === "voice"
                ? "border-white bg-white text-black"
                : "border-neutral-800 bg-neutral-950 text-neutral-200 hover:border-neutral-600 hover:text-white"
            }`}
          >
            <AudioLines
              className={`h-3.5 w-3.5 ${
                activePage === "voice" ? "text-black" : "text-sky-400"
              }`}
            />
            <span>{activeVoice.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={onToggleFloating}
            aria-label={floatingOpen ? "Close Floating Mode" : "Open Floating Mode"}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              floatingOpen
                ? "border-white bg-white text-black"
                : "border-neutral-800 bg-neutral-950 text-neutral-200 hover:border-neutral-600 hover:text-white"
            }`}
          >
            <Layers
              className={`h-3.5 w-3.5 ${
                floatingOpen ? "text-black" : "text-sky-400"
              }`}
            />
            <span className="hidden sm:inline">Floating</span>
          </button>
        </div>
      </div>
    </header>
  );
};
