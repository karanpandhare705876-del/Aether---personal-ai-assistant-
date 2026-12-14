import React, { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Bot,
  Send,
  Square,
  Wrench,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Trash2,
} from "lucide-react";
import { CodingAgentMessage, ProjectCategory } from "../types/aether";

interface CodingAgentPanelProps {
  messages: CodingAgentMessage[];
  isRunning: boolean;
  projectType: ProjectCategory;
  errorCount: number;
  onProjectTypeChange: (cat: ProjectCategory) => void;
  onSendPrompt: (prompt: string) => void;
  onStop: () => void;
  onClear: () => void;
}

const PROJECT_TYPE_OPTIONS: Array<{ value: ProjectCategory; label: string }> = [
  { value: "website", label: "Website" },
  { value: "web", label: "Web App" },
  { value: "game", label: "Game" },
  { value: "mobile", label: "Mobile App" },
  { value: "node", label: "Node.js" },
  { value: "python", label: "Python" },
];

const QUICK_STARTERS: Array<{
  label: string;
  category: ProjectCategory;
  prompt: string;
}> = [
  {
    label: "Website",
    category: "website",
    prompt:
      "Build a responsive multi-section website with clean typography, interactive navigation, showcase grid, inquiry form validation, and refresh the preview.",
  },
  {
    label: "Web App",
    category: "web",
    prompt:
      "Build an interactive Notes & Kanban Web Application with localStorage persistence, unit tests, and refresh the preview.",
  },
  {
    label: "2D Game",
    category: "game",
    prompt:
      "Create a polished 2D arcade game on Canvas with score tracking, collision tests, and refresh the preview.",
  },
  {
    label: "Mobile App",
    category: "mobile",
    prompt:
      "Create a touch-first mobile tracker app optimized for mobile viewports with persistence and unit tests.",
  },
];

export const CodingAgentPanel: React.FC<CodingAgentPanelProps> = ({
  messages,
  isRunning,
  projectType,
  errorCount,
  onProjectTypeChange,
  onSendPrompt,
  onStop,
  onClear,
}) => {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const submit = () => {
    const trimmed = input.trim();
    if (!trimmed || isRunning) return;
    onSendPrompt(trimmed);
    setInput("");
  };

  return (
    <div className="flex h-full flex-col bg-[#080d1a]">
      {/* Coding Assistant Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="h-4 w-4 text-sky-400 shrink-0" />
          <span className="text-xs font-semibold text-slate-100 truncate">
            AI Coding Assistant
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={projectType}
            onChange={(e) => onProjectTypeChange(e.target.value as ProjectCategory)}
            aria-label="Target project type"
            className="rounded-md border border-slate-700 bg-[#050811] px-2 py-1 text-[11px] text-slate-200 focus:border-sky-500 focus:outline-none cursor-pointer"
          >
            {PROJECT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              title="Clear coding chat"
              aria-label="Clear coding chat"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Auto-fix banner if errors exist */}
      {errorCount > 0 && (
        <div className="flex items-center justify-between gap-2 border-b border-rose-900/50 bg-rose-950/30 px-3.5 py-2">
          <span className="inline-flex items-center gap-1.5 text-xs text-rose-200">
            <AlertTriangle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
            <span>{errorCount} issue(s) detected</span>
          </span>
          <button
            type="button"
            disabled={isRunning}
            onClick={() =>
              onSendPrompt(
                "Inspect all diagnostics and preview runtime errors, fix every bug directly in the workspace files, run check_diagnostics and tests to confirm zero errors, and refresh the preview."
              )
            }
            className="rounded bg-rose-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-rose-500 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            Auto-Fix
          </button>
        </div>
      )}

      {/* Agent Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-3.5 space-y-4 bg-[#060913]"
      >
        {messages.length === 0 ? (
          <div className="grid grid-cols-2 gap-2 pt-2">
            {QUICK_STARTERS.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={isRunning}
                onClick={() => {
                  onProjectTypeChange(item.category);
                  onSendPrompt(item.prompt);
                }}
                className="rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2.5 text-left text-xs font-medium text-slate-200 hover:border-sky-500/60 hover:text-white transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[95%] rounded-xl px-3 py-2.5 text-xs ${
                  msg.role === "user"
                    ? "bg-sky-600/20 border border-sky-500/35 text-slate-100"
                    : "bg-[#0b1120] border border-slate-800 text-slate-200 w-full"
                }`}
              >
                {msg.steps && msg.steps.length > 0 && (
                  <div className="mb-2.5 space-y-1 border-b border-slate-800/80 pb-2">
                    {msg.steps.map((step) => (
                      <div
                        key={step.id}
                        className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400"
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          {step.status === "running" ? (
                            <Loader2 className="h-3 w-3 animate-spin text-sky-400 shrink-0" />
                          ) : step.status === "error" ? (
                            <AlertTriangle className="h-3 w-3 text-rose-400 shrink-0" />
                          ) : (
                            <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
                          )}
                          <span className="truncate text-slate-300">
                            {step.name}
                          </span>
                          <span className="truncate text-slate-500">
                            {step.detail}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {msg.error ? (
                  <p className="text-rose-300">{msg.error}</p>
                ) : msg.role === "user" ? (
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                ) : (
                  <div className="aether-prose text-xs">
                    {msg.content ? (
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {msg.content}
                      </ReactMarkdown>
                    ) : msg.isStreaming ? (
                      <span className="inline-flex items-center gap-1.5 text-slate-400">
                        <Wrench className="h-3.5 w-3.5 animate-pulse text-sky-400" />
                        <span>Working on workspace...</span>
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Prompt Box */}
      <div className="border-t border-slate-800 p-2.5 bg-[#080d1a]">
        <div className="flex items-end gap-1.5">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="Describe what to build, debug, or update..."
            aria-label="Prompt AI Coding Assistant"
            className="flex-1 resize-none rounded-lg border border-slate-800 bg-[#050811] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
          {isRunning ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop coding agent"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-600 text-white hover:bg-rose-500 shrink-0 cursor-pointer"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={!input.trim()}
              aria-label="Send to coding agent"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-45 shrink-0 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
