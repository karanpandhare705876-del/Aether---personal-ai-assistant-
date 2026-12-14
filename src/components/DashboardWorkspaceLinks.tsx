import React from "react";
import { MessageSquare, Code2, ArrowRight } from "lucide-react";

interface DashboardWorkspaceLinksProps {
  onOpenChatbot: () => void;
  onOpenCodeEditor: () => void;
}

export const DashboardWorkspaceLinks: React.FC<DashboardWorkspaceLinksProps> = ({
  onOpenChatbot,
  onOpenCodeEditor,
}) => {
  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-2 pb-12 sm:px-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card 1: Chatbot */}
        <button
          type="button"
          onClick={onOpenChatbot}
          aria-label="Open Chatbot"
          className="flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-800/80 bg-[#0b1120] p-5 sm:p-6 text-left hover:border-sky-500/60 hover:bg-[#0e162b] transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-400 shrink-0">
              <MessageSquare className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-slate-100 group-hover:text-white">
                Chatbot
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-400 truncate">
                AI conversation, live search, voice, vision & workspace tools
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600/20 border border-sky-500/35 px-3.5 py-2 text-xs font-medium text-sky-200 group-hover:bg-sky-600 group-hover:text-white transition-colors shrink-0">
            <span>Open</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </button>

        {/* Card 2: Code Editor */}
        <button
          type="button"
          onClick={onOpenCodeEditor}
          aria-label="Open Code Editor"
          className="flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-800/80 bg-[#0b1120] p-5 sm:p-6 text-left hover:border-sky-500/60 hover:bg-[#0e162b] transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-400 shrink-0">
              <Code2 className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-slate-100 group-hover:text-white">
                Code Editor
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-400 truncate">
                Autonomous coding IDE, live preview, terminal & ZIP export
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600/20 border border-sky-500/35 px-3.5 py-2 text-xs font-medium text-sky-200 group-hover:bg-sky-600 group-hover:text-white transition-colors shrink-0">
            <span>Open</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </button>
      </div>
    </div>
  );
};
