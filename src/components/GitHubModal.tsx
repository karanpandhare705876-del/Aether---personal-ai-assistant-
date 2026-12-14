import React, { useState } from "react";
import { Github, X, Download, Upload, Loader2, CheckCircle2, ExternalLink } from "lucide-react";
import { WorkspaceFile } from "../types/aether";

interface GitHubModalProps {
  open: boolean;
  onClose: () => void;
  files: WorkspaceFile[];
  onImportFiles: (files: WorkspaceFile[], repoLabel: string) => void;
}

export const GitHubModal: React.FC<GitHubModalProps> = ({
  open,
  onClose,
  files,
  onImportFiles,
}) => {
  const [tab, setTab] = useState<"import" | "push">("import");
  const [repoInput, setRepoInput] = useState("");
  const [branchInput, setBranchInput] = useState("");
  const [commitMessage, setCommitMessage] = useState("Update project from AETHER Code Studio");
  const [token, setToken] = useState("");
  const [connectedUser, setConnectedUser] = useState<string | null>(null);
  const [userRepos, setUserRepos] = useState<Array<{ fullName: string; defaultBranch: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{ text: string; url?: string } | null>(null);

  if (!open) return null;

  const verifyToken = async () => {
    if (!token.trim()) return;
    setLoading(true);
    setError(null);
    setSuccessInfo(null);
    try {
      const resp = await fetch("/api/github/user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.trim() }),
      });
      const data = (await resp.json()) as {
        login?: string;
        repos?: Array<{ fullName: string; defaultBranch: string }>;
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || "Token verification failed.");
      }
      setConnectedUser(data.login ?? "Authenticated");
      setUserRepos(data.repos ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoInput.trim()) return;
    setLoading(true);
    setError(null);
    setSuccessInfo(null);
    try {
      const resp = await fetch("/api/github/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo: repoInput.trim(),
          branch: branchInput.trim() || undefined,
          token: token.trim() || undefined,
        }),
      });
      const data = (await resp.json()) as {
        owner?: string;
        repo?: string;
        branch?: string;
        files?: WorkspaceFile[];
        error?: string;
      };
      if (!resp.ok || !data.files) {
        throw new Error(data.error || "Failed to import repository.");
      }
      onImportFiles(data.files, `${data.owner}/${data.repo}`);
      setSuccessInfo({
        text: `Imported ${data.files.length} files from ${data.owner}/${data.repo} (${data.branch}).`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setLoading(false);
    }
  };

  const handlePush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoInput.trim() || !token.trim()) {
      setError("Repository and GitHub Personal Access Token are required to push.");
      return;
    }
    setLoading(true);
    setError(null);
    setSuccessInfo(null);
    try {
      const resp = await fetch("/api/github/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo: repoInput.trim(),
          branch: branchInput.trim() || "main",
          message: commitMessage.trim(),
          files,
          token: token.trim(),
        }),
      });
      const data = (await resp.json()) as {
        commitUrl?: string;
        commitSha?: string;
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || "Failed to push commit.");
      }
      setSuccessInfo({
        text: `Pushed ${files.length} files (${data.commitSha?.slice(0, 7)}).`,
        url: data.commitUrl,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Push failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="GitHub Integration"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0b1120] overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Github className="h-4 w-4 text-sky-400" />
            <span>GitHub Repository Integration</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close GitHub modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Mode Tabs */}
          <div className="flex rounded-lg border border-slate-800 bg-[#060913] p-1">
            <button
              type="button"
              onClick={() => {
                setTab("import");
                setError(null);
                setSuccessInfo(null);
              }}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium cursor-pointer ${
                tab === "import"
                  ? "bg-sky-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Import Repository</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("push");
                setError(null);
                setSuccessInfo(null);
              }}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium cursor-pointer ${
                tab === "push"
                  ? "bg-sky-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Push Workspace</span>
            </button>
          </div>

          {/* Optional Session Token for Private Repos / Push */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">
              GitHub Personal Access Token{" "}
              <span className="text-slate-500">
                ({tab === "import" ? "optional for public repos" : "required with repo scope"})
              </span>
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="ghp_... (kept in memory only, never exported)"
                className="flex-1 rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={verifyToken}
                disabled={!token.trim() || loading}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
              >
                Connect
              </button>
            </div>
            {connectedUser && (
              <p className="text-xs text-emerald-400">
                Connected as {connectedUser}
              </p>
            )}
          </div>

          {userRepos.length > 0 && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-400">
                Your Repositories
              </label>
              <select
                value={repoInput}
                onChange={(e) => {
                  const selected = userRepos.find((r) => r.fullName === e.target.value);
                  setRepoInput(e.target.value);
                  if (selected) setBranchInput(selected.defaultBranch);
                }}
                className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              >
                <option value="">Select a repository...</option>
                {userRepos.map((r) => (
                  <option key={r.fullName} value={r.fullName}>
                    {r.fullName} ({r.defaultBranch})
                  </option>
                ))}
              </select>
            </div>
          )}

          <form onSubmit={tab === "import" ? handleImport : handlePush} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Repository (owner/repo or URL)
                </label>
                <input
                  type="text"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="vercel/next.js or owner/repo"
                  required
                  className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Branch
                </label>
                <input
                  type="text"
                  value={branchInput}
                  onChange={(e) => setBranchInput(e.target.value)}
                  placeholder={tab === "import" ? "default" : "main"}
                  className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            {tab === "push" && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Commit Message
                </label>
                <input
                  type="text"
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-rose-900/60 bg-rose-950/30 p-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            {successInfo && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-900/60 bg-emerald-950/30 p-2.5 text-xs text-emerald-200">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{successInfo.text}</span>
                </span>
                {successInfo.url && (
                  <a
                    href={successInfo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sky-300 underline shrink-0"
                  >
                    <span>View Commit</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={loading || !repoInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-medium text-white hover:bg-sky-500 disabled:opacity-45 cursor-pointer"
              >
                {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{tab === "import" ? "Import Files" : "Commit & Push"}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
