import React, { useState } from "react";
import { X, Plus, Trash2, ShieldCheck } from "lucide-react";
import { AetherMemoryPreferences } from "../types/aether";

interface MemorySettingsModalProps {
  open: boolean;
  onClose: () => void;
  memoryPrefs: AetherMemoryPreferences;
  onUpdateMemoryPrefs: (next: AetherMemoryPreferences) => void;
}

export const MemorySettingsModal: React.FC<MemorySettingsModalProps> = ({
  open,
  onClose,
  memoryPrefs,
  onUpdateMemoryPrefs,
}) => {
  const [newNote, setNewNote] = useState("");

  if (!open) return null;

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newNote.trim();
    if (!trimmed) return;
    if (!memoryPrefs.notes.includes(trimmed)) {
      onUpdateMemoryPrefs({
        ...memoryPrefs,
        notes: [trimmed, ...memoryPrefs.notes].slice(0, 30),
      });
    }
    setNewNote("");
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Memory and Privacy Settings"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0b1120] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-sky-400" />
            <h2 className="font-display text-base font-semibold text-slate-100">
              Memory & Privacy
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close memory settings"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] overflow-y-auto p-5 space-y-5 text-sm">
          <div className="space-y-3">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#060913] px-4 py-3 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  Reference saved memories
                </div>
                <div className="text-[11px] text-slate-400">
                  Use remembered preferences silently across conversations
                </div>
              </div>
              <input
                type="checkbox"
                checked={memoryPrefs.enabled}
                onChange={(e) =>
                  onUpdateMemoryPrefs({
                    ...memoryPrefs,
                    enabled: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-sky-500"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#060913] px-4 py-3 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  Automatic background learning
                </div>
                <div className="text-[11px] text-slate-400">
                  Remember stated preferences and goals automatically
                </div>
              </div>
              <input
                type="checkbox"
                checked={memoryPrefs.autoLearn}
                onChange={(e) =>
                  onUpdateMemoryPrefs({
                    ...memoryPrefs,
                    autoLearn: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-sky-500"
              />
            </label>
          </div>

          <div>
            <label
              htmlFor="aether-custom-behavior"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Response style preference
            </label>
            <textarea
              id="aether-custom-behavior"
              rows={2}
              value={memoryPrefs.customBehavior}
              onChange={(e) =>
                onUpdateMemoryPrefs({
                  ...memoryPrefs,
                  customBehavior: e.target.value,
                })
              }
              placeholder="e.g., Keep answers direct, structured, and use TypeScript examples."
              className="w-full rounded-xl border border-slate-800 bg-[#060913] px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">
                Saved Memories ({memoryPrefs.notes.length})
              </span>
              {memoryPrefs.notes.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMemoryPrefs({ ...memoryPrefs, notes: [] })
                  }
                  className="text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            <form onSubmit={handleAddNote} className="flex gap-2">
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Add something for AETHER to remember..."
                className="flex-1 rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-2 text-xs font-medium text-white hover:bg-sky-500 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </form>

            {memoryPrefs.notes.length === 0 ? (
              <p className="rounded-xl border border-slate-800/80 bg-[#060913] px-3.5 py-3 text-xs text-slate-500">
                No stored memories yet.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-48 overflow-y-auto">
                {memoryPrefs.notes.map((note, idx) => (
                  <li
                    key={`${note}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-200"
                  >
                    <span className="min-w-0 break-words">{note}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateMemoryPrefs({
                          ...memoryPrefs,
                          notes: memoryPrefs.notes.filter((_, i) => i !== idx),
                        })
                      }
                      aria-label="Delete memory"
                      className="text-slate-500 hover:text-rose-400 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
