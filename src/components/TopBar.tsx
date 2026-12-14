import React from "react";
import { ArrowLeft, AudioLines, Layers } from "lucide-react";
import { ActivePage, VoiceIdentityId } from "../types/aether";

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
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#060913]/95 backdrop-blur-md">
      <div className="mx-auto flex h-[60px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3 shrink-0">
          {activePage !== "dashboard" && (
            <button
              type="button"
              onClick={() => onNavigate("dashboard")}
              aria-label="Back to Dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b1120] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/50 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Back</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate("dashboard")}
            aria-label="AETHER Dashboard"
            className="flex items-center shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
          >
            <img
              src="/assets/aistudio/1796893124789_91926331.jpg"
              alt="AETHER"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-lg object-cover border border-sky-500/35 bg-slate-900 shrink-0"
            />
          </button>
        </div>

        {/* Clean Header Utility Controls Only (No Chatbot/Code Editor Top Tabs) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate("voice")}
            aria-label="Voice Settings"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activePage === "voice"
                ? "border-sky-500 bg-sky-600/20 text-sky-200"
                : "border-slate-800 bg-[#0b1120] text-slate-300 hover:border-sky-500/50 hover:text-white"
            }`}
          >
            <AudioLines className="h-3.5 w-3.5 text-sky-400" />
            <span>{activeVoice === "atlas" ? "ATLAS" : "AIRA"}</span>
          </button>

          <button
            type="button"
            onClick={onToggleFloating}
            aria-label={floatingOpen ? "Close Floating Mode" : "Open Floating Mode"}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              floatingOpen
                ? "border-sky-500 bg-sky-600/20 text-sky-200"
                : "border-slate-800 bg-[#0b1120] text-slate-300 hover:border-sky-500/50 hover:text-white"
            }`}
          >
            <Layers className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden sm:inline">Floating</span>
          </button>
        </div>
      </div>
    </header>
  );
};
