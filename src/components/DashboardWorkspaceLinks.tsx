import React from "react";
import { MessageSquare, ArrowRight } from "lucide-react";

interface DashboardWorkspaceLinksProps {
  onOpenChatbot: () => void;
}

export const DashboardWorkspaceLinks: React.FC<DashboardWorkspaceLinksProps> = ({
  onOpenChatbot,
}) => {
  return (
    <div className="mx-auto max-w-[1440px] px-3 pt-2 pb-12 sm:px-6">
      <button
        type="button"
        onClick={onOpenChatbot}
        aria-label="Open Chatbot"
        className="flex min-h-[84px] w-full items-center justify-between gap-4 rounded-2xl border border-neutral-800 bg-[#09090b] p-5 sm:p-6 text-left hover:border-neutral-500 hover:bg-neutral-950 transition-colors cursor-pointer group"
      >
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-neutral-800 bg-black text-white shrink-0">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-white">
              Chatbot
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-neutral-400 truncate">
              Unified AETHER &amp; AERIS intelligence, web grounding, hands-free voice &amp; multimodal chat
            </p>
          </div>
        </div>

        <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-neutral-700 bg-white px-3.5 py-2 text-xs font-semibold text-black group-hover:bg-neutral-200 transition-colors shrink-0">
          <span>Open</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </button>
    </div>
  );
};
