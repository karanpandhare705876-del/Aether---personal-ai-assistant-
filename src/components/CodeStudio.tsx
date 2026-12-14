import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { json } from "@codemirror/lang-json";
import { python } from "@codemirror/lang-python";
import { markdown } from "@codemirror/lang-markdown";
import { oneDark } from "@codemirror/theme-one-dark";
import { autocompletion } from "@codemirror/autocomplete";
import { undo, redo } from "@codemirror/commands";
import { linter, Diagnostic as CmDiagnostic } from "@codemirror/lint";
import { EditorView } from "@codemirror/view";
import JSZip from "jszip";
import {
  Play,
  Square,
  RotateCw,
  FlaskConical,
  ShieldAlert,
  Download,
  Github,
  RefreshCw,
  Monitor,
  Smartphone,
  Terminal as TerminalIcon,
  AlertCircle,
  CheckCircle2,
  X,
  FolderGit2,
  Bot,
  Eye,
  Code2,
  Sun,
  Moon,
  Undo2,
  Redo2,
  Wand2,
  History,
  MoreHorizontal,
  Trash2,
  FileCode2,
} from "lucide-react";
import {
  AetherActivityState,
  AgentToolStep,
  CodingAgentMessage,
  DiagnosticItem,
  FileSnapshot,
  ProjectCategory,
  TerminalEntry,
  WorkspaceFile,
  WorkspaceProject,
} from "../types/aether";
import { PROJECT_TEMPLATES } from "../data/projectTemplates";
import { buildPreviewDocument } from "../utils/previewBundler";
import { formatCodeFile } from "../utils/codeFormatter";
import { FileExplorer } from "./FileExplorer";
import { CodingAgentPanel } from "./CodingAgentPanel";
import { GitHubModal } from "./GitHubModal";

interface CodeStudioProps {
  projects: WorkspaceProject[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onCreateProject: (name: string, category: ProjectCategory, files: WorkspaceFile[]) => void;
  onDeleteProject: (id: string) => void;
  onUpdateActiveProject: (updater: (proj: WorkspaceProject) => WorkspaceProject) => void;
  onActivityChange: (state: AetherActivityState) => void;
}

function getLanguageExtensions(filePath: string) {
  const lower = filePath.toLowerCase();
  if (lower.endsWith(".tsx")) {
    return [javascript({ jsx: true, typescript: true })];
  }
  if (lower.endsWith(".ts")) {
    return [javascript({ typescript: true })];
  }
  if (lower.endsWith(".jsx")) {
    return [javascript({ jsx: true })];
  }
  if (lower.endsWith(".js") || lower.endsWith(".mjs")) {
    return [javascript()];
  }
  if (lower.endsWith(".html")) {
    return [html()];
  }
  if (lower.endsWith(".css")) {
    return [css()];
  }
  if (lower.endsWith(".json")) {
    return [json()];
  }
  if (lower.endsWith(".py")) {
    return [python()];
  }
  if (lower.endsWith(".md")) {
    return [markdown()];
  }
  return [];
}

export const CodeStudio: React.FC<CodeStudioProps> = ({
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onDeleteProject,
  onUpdateActiveProject,
  onActivityChange,
}) => {
  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId]
  );

  const files = activeProject.files;
  const openTabs = activeProject.openTabs;
  const activePath = activeProject.activePath;
  const projectType = activeProject.category;

  const [editorTheme, setEditorTheme] = useState<"dark" | "light">(() => {
    try {
      return localStorage.getItem("aether-editor-theme") === "light"
        ? "light"
        : "dark";
    } catch {
      return "dark";
    }
  });
  const isLight = editorTheme === "light";

  useEffect(() => {
    try {
      localStorage.setItem("aether-editor-theme", editorTheme);
    } catch {
      // Ignore storage failure
    }
  }, [editorTheme]);

  const [diagnostics, setDiagnostics] = useState<DiagnosticItem[]>([]);
  const [previewErrors, setPreviewErrors] = useState<string[]>([]);
  const [terminalEntries, setTerminalEntries] = useState<TerminalEntry[]>([
    {
      id: "welcome",
      type: "info",
      text: "AETHER Sandbox Terminal ready. Type 'help' for supported commands (ls, cat, lint, test, node, tsx, python3, clear).",
      timestamp: Date.now(),
    },
  ]);
  const [terminalInput, setTerminalInput] = useState("");
  const [bottomTab, setBottomTab] = useState<"terminal" | "problems" | "tests">("terminal");
  const [testOutput, setTestOutput] = useState<{
    status: "idle" | "running" | "pass" | "fail";
    output: string;
  }>({ status: "idle", output: "Click 'Run Tests' to execute workspace tests." });

  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">(
    projectType === "mobile" ? "mobile" : "desktop"
  );
  const [previewNonce, setPreviewNonce] = useState(0);
  const [previewStopped, setPreviewStopped] = useState(false);
  const [isExecRunning, setIsExecRunning] = useState(false);

  const [rightPaneView, setRightPaneView] = useState<"split" | "preview" | "agent">("split");
  const [mobileSection, setMobileSection] = useState<"explorer" | "editor" | "preview" | "agent">("editor");
  const [githubOpen, setGithubOpen] = useState(false);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [snapshots, setSnapshots] = useState<FileSnapshot[]>([]);

  const [agentMessages, setAgentMessages] = useState<CodingAgentMessage[]>([]);
  const [agentRunning, setAgentRunning] = useState(false);

  const editorViewRef = useRef<EditorView | null>(null);
  const agentAbortRef = useRef<AbortController | null>(null);
  const execAbortRef = useRef<AbortController | null>(null);
  const terminalEndRef = useRef<HTMLDivElement | null>(null);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);
  const filesRef = useRef(files);
  filesRef.current = files;

  useEffect(() => {
    if (!toolsMenuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (
        toolsMenuRef.current &&
        !toolsMenuRef.current.contains(e.target as Node)
      ) {
        setToolsMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setToolsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [toolsMenuOpen]);

  const appendTerminal = useCallback(
    (type: TerminalEntry["type"], text: string) => {
      if (!text.trim()) return;
      setTerminalEntries((prev) => [
        ...prev.slice(-140),
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          type,
          text,
          timestamp: Date.now(),
        },
      ]);
    },
    []
  );

  const recordSnapshot = useCallback((path: string, content: string, label: string) => {
    setSnapshots((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        path,
        content,
        label,
        timestamp: Date.now(),
      },
      ...prev.slice(0, 29),
    ]);
  }, []);

  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollTop = terminalEndRef.current.scrollHeight;
    }
  }, [terminalEntries]);

  useEffect(() => {
    const handler = (ev: MessageEvent) => {
      if (!ev.data || ev.data.source !== "aether-preview") return;
      const level = String(ev.data.level ?? "log");
      const text = String(ev.data.text ?? "");
      if (!text) return;
      if (level === "runtime-error" || level === "error") {
        setPreviewErrors((prev) => [...prev.slice(-15), text]);
        appendTerminal("stderr", `[Preview ${level}] ${text}`);
      } else {
        appendTerminal("preview", `[Preview ${level}] ${text}`);
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [appendTerminal]);

  const runStaticCheck = useCallback(async (targetFiles: WorkspaceFile[]) => {
    try {
      const resp = await fetch("/api/sandbox/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ files: targetFiles }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { diagnostics?: DiagnosticItem[] };
        setDiagnostics(data.diagnostics ?? []);
        return data.diagnostics ?? [];
      }
    } catch {
      // Ignore network error
    }
    return [];
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      runStaticCheck(files);
    }, 500);
    return () => clearTimeout(timer);
  }, [files, runStaticCheck]);

  const handleExportZip = useCallback(async () => {
    const zip = new JSZip();
    for (const file of filesRef.current) {
      zip.file(file.path, file.content);
    }
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeName = activeProject.name
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-");
    a.download = `${safeName || "aether-project"}-${Date.now()}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    appendTerminal(
      "info",
      `Exported ${filesRef.current.length} files from '${activeProject.name}' to ZIP.`
    );
  }, [activeProject.name, appendTerminal]);

  const activeFile = useMemo(
    () => files.find((f) => f.path === activePath) ?? files[0] ?? null,
    [files, activePath]
  );

  const openFileTab = (path: string) => {
    onUpdateActiveProject((proj) => ({
      ...proj,
      activePath: path,
      openTabs: proj.openTabs.includes(path)
        ? proj.openTabs
        : [...proj.openTabs, path],
    }));
    setMobileSection("editor");
  };

  const closeTab = (path: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onUpdateActiveProject((proj) => {
      const nextTabs = proj.openTabs.filter((t) => t !== path);
      return {
        ...proj,
        openTabs: nextTabs,
        activePath:
          proj.activePath === path
            ? nextTabs[nextTabs.length - 1] ?? proj.files[0]?.path ?? ""
            : proj.activePath,
      };
    });
  };

  const handleUpdateFileContent = (val: string) => {
    if (!activeFile) return;
    onUpdateActiveProject((proj) => ({
      ...proj,
      updatedAt: Date.now(),
      files: proj.files.map((f) =>
        f.path === activeFile.path ? { ...f, content: val } : f
      ),
    }));
  };

  const handleFormatActiveFile = async () => {
    if (!activeFile) return;
    recordSnapshot(activeFile.path, activeFile.content, "Before format");
    const res = await formatCodeFile(activeFile.path, activeFile.content);
    if (res.error) {
      appendTerminal("stderr", `Format error (${activeFile.path}): ${res.error}`);
      return;
    }
    if (res.changed) {
      handleUpdateFileContent(res.formatted);
      appendTerminal("info", `Formatted ${activeFile.path}.`);
    } else {
      appendTerminal("info", `${activeFile.path} is already formatted.`);
    }
  };

  const handleCreateFile = (path: string) => {
    onUpdateActiveProject((proj) => {
      if (proj.files.some((f) => f.path === path)) {
        return { ...proj, activePath: path };
      }
      return {
        ...proj,
        updatedAt: Date.now(),
        files: [...proj.files, { path, content: "" }],
        openTabs: proj.openTabs.includes(path)
          ? proj.openTabs
          : [...proj.openTabs, path],
        activePath: path,
      };
    });
    setMobileSection("editor");
  };

  const handleRenameFile = (oldPath: string, newPath: string) => {
    onUpdateActiveProject((proj) => ({
      ...proj,
      updatedAt: Date.now(),
      files: proj.files.map((f) =>
        f.path === oldPath ? { ...f, path: newPath } : f
      ),
      openTabs: proj.openTabs.map((t) => (t === oldPath ? newPath : t)),
      activePath: proj.activePath === oldPath ? newPath : proj.activePath,
    }));
  };

  const handleMoveFile = (oldPath: string, targetFolder: string) => {
    const fileName = oldPath.split("/").pop() || oldPath;
    const cleanFolder = targetFolder.replace(/^\/+|\/+$/g, "");
    const nextPath = cleanFolder ? `${cleanFolder}/${fileName}` : fileName;
    if (nextPath !== oldPath) {
      handleRenameFile(oldPath, nextPath);
      appendTerminal("info", `Moved ${oldPath} -> ${nextPath}`);
    }
  };

  const handleDeleteFile = (path: string) => {
    const existing = files.find((f) => f.path === path);
    if (existing) {
      recordSnapshot(existing.path, existing.content, "Before delete");
    }
    onUpdateActiveProject((proj) => {
      const nextFiles = proj.files.filter((f) => f.path !== path);
      const nextTabs = proj.openTabs.filter((t) => t !== path);
      return {
        ...proj,
        updatedAt: Date.now(),
        files: nextFiles,
        openTabs: nextTabs,
        activePath:
          proj.activePath === path
            ? nextTabs[0] ?? nextFiles[0]?.path ?? ""
            : proj.activePath,
      };
    });
  };

  const handleUploadFiles = (uploaded: WorkspaceFile[]) => {
    onUpdateActiveProject((proj) => {
      const map = new Map(proj.files.map((f) => [f.path, f]));
      for (const u of uploaded) map.set(u.path, u);
      const first = uploaded[0]?.path ?? proj.activePath;
      return {
        ...proj,
        updatedAt: Date.now(),
        files: [...map.values()],
        openTabs: proj.openTabs.includes(first)
          ? proj.openTabs
          : [...proj.openTabs, first],
        activePath: first,
      };
    });
  };

  const runSandboxCommand = async (rawCmd: string) => {
    const cmd = rawCmd.trim();
    if (!cmd) return;
    appendTerminal("command", `$ ${cmd}`);

    if (cmd === "clear") {
      setTerminalEntries([]);
      return;
    }
    if (cmd === "help") {
      appendTerminal(
        "info",
        "Commands: ls | cat <file> | lint | test | node <file> | tsx <file> | python3 <file> | clear"
      );
      return;
    }

    const controller = new AbortController();
    execAbortRef.current = controller;
    setIsExecRunning(true);

    try {
      const resp = await fetch("/api/sandbox/exec", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ command: cmd, files: filesRef.current }),
      });
      const data = (await resp.json()) as {
        stdout?: string;
        stderr?: string;
        exitCode?: number;
        durationMs?: number;
        error?: string;
      };
      if (data.stdout) appendTerminal("stdout", data.stdout);
      if (data.stderr) appendTerminal("stderr", data.stderr);
      if (data.error) appendTerminal("stderr", data.error);
      appendTerminal(
        "info",
        `Exited with code ${data.exitCode ?? 0} (${data.durationMs ?? 0}ms)`
      );
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        appendTerminal("info", "Execution stopped by user.");
      } else {
        appendTerminal(
          "stderr",
          err instanceof Error ? err.message : "Command execution failed."
        );
      }
    } finally {
      setIsExecRunning(false);
      execAbortRef.current = null;
    }
  };

  const handleRunProject = async () => {
    setPreviewStopped(false);
    const hasHtml = files.some(
      (f) => f.path === "index.html" || f.path.endsWith(".html")
    );
    if (hasHtml) {
      setPreviewErrors([]);
      setPreviewNonce((n) => n + 1);
      appendTerminal("info", "Running project in Live Preview.");
      setMobileSection("preview");
      return;
    }

    const pyEntry = files.find((f) => f.path.endsWith(".py"));
    const tsEntry = files.find(
      (f) => f.path === "src/main.ts" || f.path.endsWith(".ts")
    );
    const jsEntry = files.find(
      (f) =>
        f.path === "index.js" || f.path === "main.js" || f.path.endsWith(".js")
    );

    setBottomTab("terminal");
    if (pyEntry) await runSandboxCommand(`python3 ${pyEntry.path}`);
    else if (tsEntry) await runSandboxCommand(`tsx ${tsEntry.path}`);
    else if (jsEntry) await runSandboxCommand(`node ${jsEntry.path}`);
    else await runSandboxCommand("lint");
  };

  const handleStopProject = () => {
    execAbortRef.current?.abort();
    setPreviewStopped(true);
    appendTerminal("info", "Preview & execution stopped.");
  };

  const handleRestartProject = async () => {
    setPreviewStopped(false);
    setPreviewErrors([]);
    setPreviewNonce((n) => n + 1);
    await handleRunProject();
  };

  const handleRunTests = async () => {
    setBottomTab("tests");
    setTestOutput({ status: "running", output: "Running workspace test suite..." });
    try {
      const resp = await fetch("/api/sandbox/exec", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: "test", files: filesRef.current }),
      });
      const data = (await resp.json()) as {
        stdout?: string;
        stderr?: string;
        exitCode?: number;
      };
      const combined = [data.stdout, data.stderr].filter(Boolean).join("\n").trim();
      setTestOutput({
        status: data.exitCode === 0 ? "pass" : "fail",
        output: combined || "Tests finished.",
      });
    } catch (err) {
      setTestOutput({
        status: "fail",
        output: err instanceof Error ? err.message : "Test execution failed.",
      });
    }
  };

  const handleCheckErrors = async () => {
    setBottomTab("problems");
    const found = await runStaticCheck(filesRef.current);
    appendTerminal(
      found.length === 0 ? "info" : "stderr",
      found.length === 0
        ? "Build check passed: 0 errors."
        : `Diagnostics found ${found.length} issue(s).`
    );
  };

  const cmLinterExtension = useMemo(() => {
    return linter(() => {
      if (!activeFile) return [];
      const fileDiags = diagnostics.filter((d) => d.file === activeFile.path);
      const lines = activeFile.content.split("\n");
      const out: CmDiagnostic[] = [];
      for (const d of fileDiags) {
        const lineIdx = Math.max(0, Math.min(lines.length - 1, d.line - 1));
        let offset = 0;
        for (let i = 0; i < lineIdx; i++) {
          offset += lines[i].length + 1;
        }
        const lineLen = lines[lineIdx]?.length ?? 0;
        const from = Math.min(offset + Math.max(0, d.column - 1), offset + lineLen);
        const to = Math.max(from + 1, offset + lineLen);
        out.push({
          from: Math.min(from, activeFile.content.length),
          to: Math.min(to, activeFile.content.length),
          severity: d.severity,
          message: d.message,
        });
      }
      return out;
    });
  }, [activeFile, diagnostics]);

  const previewDoc = useMemo(() => buildPreviewDocument(files), [files, previewNonce]);

  const handleSendCodingPrompt = async (prompt: string) => {
    if (agentRunning) return;
    const userMsg: CodingAgentMessage = {
      id: `${Date.now()}-u`,
      role: "user",
      content: prompt,
      createdAt: Date.now(),
    };
    const assistantId = `${Date.now()}-a`;
    const assistantMsg: CodingAgentMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      steps: [],
      createdAt: Date.now(),
      isStreaming: true,
    };

    const historyPayload = agentMessages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setAgentMessages((prev) => [...prev, userMsg, assistantMsg]);
    setAgentRunning(true);
    onActivityChange("coding");

    const controller = new AbortController();
    agentAbortRef.current = controller;

    try {
      const resp = await fetch("/api/coding-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          prompt,
          history: historyPayload,
          files: filesRef.current,
          openFilePath: activePath,
          previewErrors,
          projectType,
        }),
      });

      if (!resp.ok || !resp.body) {
        throw new Error(`Coding agent request failed (${resp.status}).`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const processEvent = (eventType: string, rawData: string) => {
        if (!rawData) return;
        const data = JSON.parse(rawData) as Record<string, unknown>;

        if (eventType === "agent_text") {
          const text = String(data.text ?? "");
          setAgentMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, content: m.content ? `${m.content}\n\n${text}` : text }
                : m
            )
          );
        } else if (eventType === "tool_call") {
          const name = String(data.name ?? "tool");
          const args = (data.args ?? {}) as Record<string, unknown>;
          const detail = args.path
            ? String(args.path)
            : args.command
            ? String(args.command)
            : args.entryFile
            ? String(args.entryFile)
            : "";
          const step: AgentToolStep = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            name,
            detail,
            status: "running",
          };
          setAgentMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, steps: [...(m.steps ?? []), step] }
                : m
            )
          );
        } else if (eventType === "tool_result") {
          const name = String(data.name ?? "");
          const ok = Boolean(data.ok);
          setAgentMessages((prev) =>
            prev.map((m) => {
              if (m.id !== assistantId || !m.steps) return m;
              const updated = [...m.steps];
              for (let i = updated.length - 1; i >= 0; i--) {
                if (updated[i].name === name && updated[i].status === "running") {
                  updated[i] = { ...updated[i], status: ok ? "done" : "error" };
                  break;
                }
              }
              return { ...m, steps: updated };
            })
          );
        } else if (eventType === "file_write") {
          const p = String(data.path ?? "");
          const content = String(data.content ?? "");
          const existing = filesRef.current.find((f) => f.path === p);
          if (existing) {
            recordSnapshot(existing.path, existing.content, "Before AI edit");
          }
          onUpdateActiveProject((proj) => {
            const exists = proj.files.some((f) => f.path === p);
            return {
              ...proj,
              updatedAt: Date.now(),
              files: exists
                ? proj.files.map((f) => (f.path === p ? { ...f, content } : f))
                : [...proj.files, { path: p, content }],
              openTabs: proj.openTabs.includes(p)
                ? proj.openTabs
                : [...proj.openTabs, p],
              activePath: p,
            };
          });
        } else if (eventType === "file_delete") {
          const p = String(data.path ?? "");
          const existing = filesRef.current.find((f) => f.path === p);
          if (existing) {
            recordSnapshot(existing.path, existing.content, "Before AI delete");
          }
          onUpdateActiveProject((proj) => ({
            ...proj,
            updatedAt: Date.now(),
            files: proj.files.filter((f) => f.path !== p),
            openTabs: proj.openTabs.filter((t) => t !== p),
          }));
        } else if (eventType === "terminal_log") {
          const cmd = String(data.command ?? "");
          const stdout = String(data.stdout ?? "");
          const stderr = String(data.stderr ?? "");
          appendTerminal("command", `$ ${cmd}`);
          if (stdout) appendTerminal("stdout", stdout);
          if (stderr) appendTerminal("stderr", stderr);
        } else if (eventType === "diagnostics") {
          setDiagnostics((data.diagnostics as DiagnosticItem[]) ?? []);
        } else if (eventType === "preview_refresh") {
          setPreviewStopped(false);
          setPreviewErrors([]);
          setPreviewNonce((n) => n + 1);
        } else if (eventType === "error") {
          const errMsg = String(data.error ?? "Agent error.");
          setAgentMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, error: errMsg, isStreaming: false }
                : m
            )
          );
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split("\n\n");
        buffer = blocks.pop() ?? "";
        for (const block of blocks) {
          const lines = block.split("\n");
          let evType = "message";
          let dataStr = "";
          for (const line of lines) {
            if (line.startsWith("event:")) evType = line.slice(6).trim();
            else if (line.startsWith("data:")) dataStr += line.slice(5).trim();
          }
          if (dataStr) processEvent(evType, dataStr);
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        const msg = err instanceof Error ? err.message : "Agent request failed.";
        setAgentMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, error: msg, isStreaming: false } : m
          )
        );
      }
    } finally {
      setAgentMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, isStreaming: false } : m
        )
      );
      setAgentRunning(false);
      agentAbortRef.current = null;
      onActivityChange("idle");
    }
  };

  const totalErrorCount =
    diagnostics.filter((d) => d.severity === "error").length + previewErrors.length;

  return (
    <div
      className={`flex h-[calc(100vh-61px)] w-full flex-col overflow-hidden ${
        isLight ? "bg-slate-100 text-slate-900" : "bg-[#060913] text-slate-100"
      }`}
    >
      {/* Streamlined Full-Screen IDE Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 sm:px-4 ${
          isLight
            ? "border-slate-200 bg-white text-slate-800"
            : "border-slate-800 bg-[#0b1120] text-slate-100"
        }`}
      >
        {/* Left: Project Switcher + New Project */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Switch active project"
            value={activeProject.id}
            onChange={(e) => onSelectProject(e.target.value)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:border-sky-500 focus:outline-none cursor-pointer ${
              isLight
                ? "border-slate-300 bg-slate-50 text-slate-900"
                : "border-slate-700 bg-[#060913] text-slate-100"
            }`}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Create new project"
            defaultValue=""
            onChange={(e) => {
              const val = e.target.value;
              if (val === "__blank__") {
                onCreateProject(`Project ${projects.length + 1}`, "web", [
                  {
                    path: "index.html",
                    content:
                      "<!DOCTYPE html>\n<html>\n<head><title>New App</title></head>\n<body><h1>Hello AETHER</h1></body>\n</html>\n",
                  },
                ]);
                setPreviewMode("desktop");
                setPreviewStopped(false);
              } else {
                const tpl = PROJECT_TEMPLATES.find((t) => t.id === val);
                if (tpl) {
                  onCreateProject(
                    `${tpl.name} (${projects.length + 1})`,
                    tpl.category,
                    tpl.files.map((f) => ({ ...f }))
                  );
                  setPreviewMode(tpl.category === "mobile" ? "mobile" : "desktop");
                  setPreviewStopped(false);
                }
              }
              e.target.value = "";
            }}
            className={`rounded-lg border px-2.5 py-1.5 text-xs focus:border-sky-500 focus:outline-none cursor-pointer ${
              isLight
                ? "border-slate-300 bg-white text-slate-700"
                : "border-slate-700 bg-[#060913] text-slate-300"
            }`}
          >
            <option value="" disabled>
              + New
            </option>
            <option value="__blank__">Blank Project</option>
            {PROJECT_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </select>

          <span
            title={
              totalErrorCount > 0
                ? `${totalErrorCount} issue(s) detected`
                : "No errors detected"
            }
            className={`hidden xl:inline-flex items-center gap-1.5 text-xs font-medium px-1.5 ${
              totalErrorCount > 0 ? "text-rose-400" : "text-emerald-400"
            }`}
          >
            {totalErrorCount > 0 ? (
              <AlertCircle className="h-3.5 w-3.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
          </span>
        </div>

        {/* Right: Execution, Checks, GitHub, Export ZIP, and Workspace Menu */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleRunProject}
            disabled={isExecRunning}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Run</span>
          </button>

          <button
            type="button"
            onClick={handleStopProject}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-600/90 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-rose-500 cursor-pointer whitespace-nowrap"
          >
            <Square className="h-3 w-3 fill-current" />
            <span>Stop</span>
          </button>

          <button
            type="button"
            onClick={handleRestartProject}
            title="Restart Preview"
            aria-label="Restart project"
            className={`rounded-lg border p-1.5 cursor-pointer ${
              isLight
                ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
            }`}
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleRunTests}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              isLight
                ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden sm:inline">Tests</span>
          </button>

          <button
            type="button"
            onClick={handleCheckErrors}
            title="Problems & Diagnostics"
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              totalErrorCount > 0
                ? "border-rose-500/60 bg-rose-500/15 text-rose-400"
                : isLight
                ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>{totalErrorCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setGithubOpen(true)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              isLight
                ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
            }`}
          >
            <Github className="h-3.5 w-3.5" />
            <span className="hidden md:inline">GitHub</span>
          </button>

          <button
            type="button"
            onClick={handleExportZip}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export ZIP</span>
          </button>

          {/* High-Contrast Editor Tools & Files Menu */}
          <div ref={toolsMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setToolsMenuOpen((v) => !v)}
              aria-label="Editor tools and files menu"
              aria-expanded={toolsMenuOpen}
              className={`min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg border p-1.5 cursor-pointer transition-colors ${
                toolsMenuOpen
                  ? "border-sky-400 bg-sky-500/20 text-white"
                  : isLight
                  ? "border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                  : "border-neutral-700 bg-neutral-900 text-neutral-100 hover:bg-neutral-800"
              }`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {toolsMenuOpen && (
              <div
                role="menu"
                className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-10 z-50 w-72 max-w-[calc(100vw-24px)] rounded-2xl border border-neutral-700 bg-[#0d0d0f] p-2 text-neutral-100 shadow-[0_20px_50px_rgba(0,0,0,0.85)]"
              >
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                  Editor Actions
                </div>
                <div className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (editorViewRef.current) undo(editorViewRef.current);
                      setToolsMenuOpen(false);
                    }}
                    className="flex w-full min-h-[36px] items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 hover:bg-neutral-800 cursor-pointer"
                  >
                    <Undo2 className="h-3.5 w-3.5 text-neutral-300" />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (editorViewRef.current) redo(editorViewRef.current);
                      setToolsMenuOpen(false);
                    }}
                    className="flex w-full min-h-[36px] items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 hover:bg-neutral-800 cursor-pointer"
                  >
                    <Redo2 className="h-3.5 w-3.5 text-neutral-300" />
                    <span>Redo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void handleFormatActiveFile();
                      setToolsMenuOpen(false);
                    }}
                    className="flex w-full min-h-[36px] items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 hover:bg-neutral-800 cursor-pointer"
                  >
                    <Wand2 className="h-3.5 w-3.5 text-neutral-300" />
                    <span>Format Active File</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHistoryDrawerOpen((v) => !v);
                      setToolsMenuOpen(false);
                    }}
                    className="flex w-full min-h-[36px] items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 hover:bg-neutral-800 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <History className="h-3.5 w-3.5 text-neutral-300" />
                      <span>Recovery Snapshots</span>
                    </span>
                    <span className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-300 tabular-nums">
                      {snapshots.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditorTheme((t) => (t === "dark" ? "light" : "dark"));
                      setToolsMenuOpen(false);
                    }}
                    className="flex w-full min-h-[36px] items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 hover:bg-neutral-800 cursor-pointer"
                  >
                    {isLight ? (
                      <Moon className="h-3.5 w-3.5 text-neutral-300" />
                    ) : (
                      <Sun className="h-3.5 w-3.5 text-neutral-300" />
                    )}
                    <span>{isLight ? "Dark Editor Theme" : "Light Editor Theme"}</span>
                  </button>
                  {projects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteProject(activeProject.id);
                        setToolsMenuOpen(false);
                      }}
                      className="flex w-full min-h-[36px] items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete Project</span>
                    </button>
                  )}
                </div>

                <div className="my-2 border-t border-neutral-800" />

                <div className="flex items-center justify-between px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                  <span>Project Files</span>
                  <span className="tabular-nums">{files.length}</span>
                </div>
                <div className="max-h-52 overflow-y-auto space-y-0.5 pr-0.5">
                  {files.map((f) => {
                    const isCurrent = f.path === activeFile?.path;
                    return (
                      <button
                        key={f.path}
                        type="button"
                        onClick={() => {
                          openFileTab(f.path);
                          setToolsMenuOpen(false);
                        }}
                        className={`flex w-full min-h-[34px] items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs cursor-pointer transition-colors ${
                          isCurrent
                            ? "bg-white text-black font-semibold"
                            : "text-neutral-200 hover:bg-neutral-800"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <FileCode2
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isCurrent ? "text-black" : "text-neutral-400"
                            }`}
                          />
                          <span className="truncate font-mono text-[11px]">
                            {f.path}
                          </span>
                        </span>
                        <span
                          className={`text-[10px] shrink-0 tabular-nums ${
                            isCurrent ? "text-neutral-700" : "text-neutral-500"
                          }`}
                        >
                          {f.content.split("\n").length}L
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div
            className={`hidden lg:inline-flex items-center rounded-lg border p-0.5 ${
              isLight
                ? "border-slate-300 bg-slate-100"
                : "border-slate-800 bg-[#060913]"
            }`}
          >
            {(["split", "preview", "agent"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setRightPaneView(mode)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer capitalize ${
                  rightPaneView === mode
                    ? isLight
                      ? "bg-white text-slate-900 shadow-sm"
                      : "bg-slate-800 text-white"
                    : "text-slate-400"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* File Change History Drawer */}
      {historyDrawerOpen && (
        <div
          className={`border-b px-4 py-2.5 flex items-center gap-3 overflow-x-auto ${
            isLight
              ? "border-slate-200 bg-slate-50"
              : "border-slate-800 bg-[#080d1a]"
          }`}
        >
          <span className="text-xs font-semibold shrink-0">
            Recovery Snapshots ({snapshots.length}):
          </span>
          {snapshots.length === 0 ? (
            <span className="text-xs text-slate-400">
              Snapshots are created automatically before AI edits, formatting, or file deletions.
            </span>
          ) : (
            snapshots.map((snap) => (
              <button
                key={snap.id}
                type="button"
                onClick={() => {
                  onUpdateActiveProject((proj) => {
                    const exists = proj.files.some((f) => f.path === snap.path);
                    return {
                      ...proj,
                      files: exists
                        ? proj.files.map((f) =>
                            f.path === snap.path
                              ? { ...f, content: snap.content }
                              : f
                          )
                        : [...proj.files, { path: snap.path, content: snap.content }],
                      activePath: snap.path,
                    };
                  });
                  appendTerminal(
                    "info",
                    `Restored snapshot for ${snap.path} (${snap.label}).`
                  );
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] whitespace-nowrap shrink-0 cursor-pointer ${
                  isLight
                    ? "border-slate-300 bg-white text-slate-700 hover:border-sky-500"
                    : "border-slate-700 bg-[#050811] text-slate-300 hover:border-sky-500"
                }`}
              >
                <span>{snap.path}</span>
                <span className="text-slate-500">· {snap.label}</span>
              </button>
            ))
          )}
        </div>
      )}

      {/* Mobile Pane Switcher */}
      <div
        className={`flex lg:hidden border-b p-1 gap-1 ${
          isLight
            ? "border-slate-200 bg-slate-100"
            : "border-slate-800 bg-[#060913]"
        }`}
      >
        {[
          { id: "explorer", label: "Files", icon: FolderGit2 },
          { id: "editor", label: "Code", icon: Code2 },
          { id: "preview", label: "Preview", icon: Eye },
          { id: "agent", label: "Coding AI", icon: Bot },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                setMobileSection(
                  item.id as "explorer" | "editor" | "preview" | "agent"
                )
              }
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium cursor-pointer ${
                mobileSection === item.id
                  ? "bg-sky-600 text-white"
                  : "text-slate-400"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Full-Screen IDE Grid */}
      <div className="grid flex-1 min-h-0 grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Pane 1: File Explorer */}
        <div
          className={`lg:col-span-2 h-full overflow-hidden ${
            mobileSection === "explorer" ? "block" : "hidden lg:block"
          }`}
        >
          <FileExplorer
            files={files}
            activePath={activePath}
            diagnostics={diagnostics}
            theme={editorTheme}
            onSelectFile={openFileTab}
            onCreateFile={handleCreateFile}
            onRenameFile={handleRenameFile}
            onMoveFile={handleMoveFile}
            onDeleteFile={handleDeleteFile}
            onUploadFiles={handleUploadFiles}
          />
        </div>

        {/* Pane 2: CodeMirror Tabs + Integrated Bottom Dock */}
        <div
          className={`lg:col-span-5 flex h-full flex-col overflow-hidden border-r ${
            isLight ? "border-slate-200" : "border-slate-800"
          } ${mobileSection === "editor" ? "flex" : "hidden lg:flex"}`}
        >
          <div
            className={`flex items-center overflow-x-auto border-b ${
              isLight
                ? "border-slate-200 bg-slate-100"
                : "border-slate-800 bg-[#060913]"
            }`}
          >
            {openTabs.map((tabPath) => {
              const isActive = tabPath === activeFile?.path;
              const tabHasErr = diagnostics.some(
                (d) => d.file === tabPath && d.severity === "error"
              );
              return (
                <div
                  key={tabPath}
                  onClick={() => openFileTab(tabPath)}
                  role="tab"
                  aria-selected={isActive}
                  className={`group flex items-center gap-2 border-r px-3 py-2 text-xs cursor-pointer whitespace-nowrap shrink-0 ${
                    isLight ? "border-slate-200" : "border-slate-800"
                  } ${
                    isActive
                      ? isLight
                        ? "bg-white text-sky-700 border-b-2 border-b-sky-600 font-medium"
                        : "bg-[#0e1526] text-sky-200 border-b-2 border-b-sky-500"
                      : isLight
                      ? "text-slate-600 hover:bg-slate-200/70"
                      : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
                  }`}
                >
                  <span className={tabHasErr ? "text-rose-500" : ""}>
                    {tabPath.split("/").pop()}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => closeTab(tabPath, e)}
                    aria-label={`Close ${tabPath}`}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-500/20 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>

          <div
            className={`flex-1 overflow-auto ${
              isLight ? "bg-white" : "bg-[#0b1120]"
            }`}
          >
            {activeFile ? (
              <CodeMirror
                value={activeFile.content}
                height="100%"
                theme={isLight ? "light" : oneDark}
                onCreateEditor={(view) => {
                  editorViewRef.current = view;
                }}
                extensions={[
                  ...getLanguageExtensions(activeFile.path),
                  autocompletion(),
                  cmLinterExtension,
                  EditorView.lineWrapping,
                ]}
                onChange={handleUpdateFileContent}
                className="h-full text-xs"
              />
            ) : (
              <div className="flex h-full items-center justify-center p-6 text-xs text-slate-500">
                Select or create a file to start coding.
              </div>
            )}
          </div>

          {/* Integrated Terminal / Problems / Tests */}
          <div
            className={`flex h-48 flex-col border-t ${
              isLight
                ? "border-slate-200 bg-slate-50 text-slate-800"
                : "border-slate-800 bg-[#050811] text-slate-200"
            }`}
          >
            <div
              className={`flex items-center justify-between border-b px-3 py-1.5 ${
                isLight ? "border-slate-200" : "border-slate-800"
              }`}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setBottomTab("terminal")}
                  className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                    bottomTab === "terminal"
                      ? "text-sky-500"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <TerminalIcon className="h-3.5 w-3.5" />
                  <span>Terminal</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBottomTab("problems")}
                  className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                    bottomTab === "problems"
                      ? "text-sky-500"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>Problems ({totalErrorCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBottomTab("tests")}
                  className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                    bottomTab === "tests"
                      ? "text-sky-500"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  <span>Tests</span>
                </button>
              </div>

              {bottomTab === "terminal" && (
                <button
                  type="button"
                  onClick={() => setTerminalEntries([])}
                  className="text-[11px] text-slate-400 hover:text-sky-400 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {bottomTab === "terminal" && (
              <div className="flex flex-1 flex-col overflow-hidden">
                <div
                  ref={terminalEndRef}
                  className="flex-1 overflow-y-auto px-3 py-2 font-mono text-[11px] space-y-1"
                >
                  {terminalEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className={`whitespace-pre-wrap break-all ${
                        entry.type === "command"
                          ? "text-sky-500 font-semibold"
                          : entry.type === "stderr"
                          ? "text-rose-500"
                          : entry.type === "preview"
                          ? "text-amber-500"
                          : entry.type === "info"
                          ? "text-slate-400"
                          : isLight
                          ? "text-slate-800"
                          : "text-slate-200"
                      }`}
                    >
                      {entry.text}
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cmd = terminalInput;
                    setTerminalInput("");
                    runSandboxCommand(cmd);
                  }}
                  className={`flex items-center gap-2 border-t px-3 py-1.5 ${
                    isLight ? "border-slate-200" : "border-slate-800/80"
                  }`}
                >
                  <span className="font-mono text-xs text-sky-500">$</span>
                  <input
                    type="text"
                    value={terminalInput}
                    onChange={(e) => setTerminalInput(e.target.value)}
                    placeholder="node app.js | tsx src/main.ts | python3 app.py | test | lint"
                    aria-label="Terminal command input"
                    className="flex-1 bg-transparent font-mono text-xs focus:outline-none"
                  />
                </form>
              </div>
            )}

            {bottomTab === "problems" && (
              <div className="flex-1 overflow-y-auto p-3 space-y-1.5 font-mono text-xs">
                {totalErrorCount === 0 ? (
                  <div className="flex items-center gap-2 text-emerald-500">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>No syntax or runtime errors detected.</span>
                  </div>
                ) : (
                  <>
                    {diagnostics.map((d, idx) => (
                      <button
                        key={`${d.file}-${d.line}-${idx}`}
                        type="button"
                        onClick={() => openFileTab(d.file)}
                        className="flex w-full items-start gap-2 rounded p-1.5 text-left hover:bg-slate-500/10 cursor-pointer"
                      >
                        <AlertCircle className="h-3.5 w-3.5 text-rose-500 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <div>
                            {d.file}:{d.line}:{d.column}
                          </div>
                          <div className="text-rose-500">{d.message}</div>
                        </div>
                      </button>
                    ))}
                    {previewErrors.map((err, idx) => (
                      <div
                        key={`prev-${idx}`}
                        className="flex items-start gap-2 rounded bg-rose-500/10 p-1.5 text-rose-400"
                      >
                        <AlertCircle className="h-3.5 w-3.5 text-rose-500 mt-0.5 shrink-0" />
                        <span>Preview Runtime: {err}</span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}

            {bottomTab === "tests" && (
              <div className="flex-1 overflow-y-auto p-3 font-mono text-xs">
                <div
                  className={`mb-2 font-semibold ${
                    testOutput.status === "pass"
                      ? "text-emerald-500"
                      : testOutput.status === "fail"
                      ? "text-rose-500"
                      : "text-slate-400"
                  }`}
                >
                  Status: {testOutput.status.toUpperCase()}
                </div>
                <pre className="whitespace-pre-wrap">{testOutput.output}</pre>
              </div>
            )}
          </div>
        </div>

        {/* Pane 3 & 4: Live Preview + Separate AI Coding Assistant */}
        <div
          className={`lg:col-span-5 grid h-full overflow-hidden ${
            rightPaneView === "split" ? "lg:grid-cols-2" : "lg:grid-cols-1"
          } ${
            mobileSection === "preview" || mobileSection === "agent"
              ? "grid"
              : "hidden lg:grid"
          }`}
        >
          {/* Live Preview */}
          <div
            className={`flex h-full flex-col overflow-hidden border-r ${
              isLight
                ? "border-slate-200 bg-slate-100"
                : "border-slate-800 bg-[#060913]"
            } ${
              rightPaneView === "agent"
                ? "hidden"
                : mobileSection === "preview"
                ? "flex"
                : rightPaneView === "split" || rightPaneView === "preview"
                ? "hidden lg:flex"
                : "hidden"
            }`}
          >
            <div
              className={`flex items-center justify-between border-b px-3 py-2 ${
                isLight
                  ? "border-slate-200 bg-white"
                  : "border-slate-800 bg-[#080d1a]"
              }`}
            >
              <span className="text-xs font-semibold">Live Preview</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Desktop Preview"
                  aria-label="Desktop Preview"
                  onClick={() => setPreviewMode("desktop")}
                  className={`rounded p-1 cursor-pointer ${
                    previewMode === "desktop"
                      ? "bg-sky-600/20 text-sky-400"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Mobile Preview"
                  aria-label="Mobile Preview"
                  onClick={() => setPreviewMode("mobile")}
                  className={`rounded p-1 cursor-pointer ${
                    previewMode === "mobile"
                      ? "bg-sky-600/20 text-sky-400"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Reload Preview"
                  aria-label="Reload Preview"
                  onClick={handleRestartProject}
                  className="rounded p-1 text-slate-400 hover:text-sky-400 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-1 items-center justify-center overflow-auto p-2 bg-[#04060d]">
              {previewStopped ? (
                <div className="text-center space-y-3 p-6">
                  <p className="text-xs text-slate-400">
                    Live Preview is stopped.
                  </p>
                  <button
                    type="button"
                    onClick={handleRunProject}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Start Preview</span>
                  </button>
                </div>
              ) : (
                <iframe
                  key={previewNonce}
                  title="AETHER Live Application Preview"
                  sandbox="allow-scripts allow-forms allow-modals allow-same-origin"
                  srcDoc={previewDoc.html}
                  className={`bg-white transition-all ${
                    previewMode === "mobile"
                      ? "h-[600px] w-[340px] max-w-full rounded-[24px] border-4 border-slate-700"
                      : "h-full w-full rounded-lg border border-slate-800"
                  }`}
                />
              )}
            </div>
          </div>

          {/* Separate AI Coding Assistant */}
          <div
            className={`h-full overflow-hidden ${
              rightPaneView === "preview"
                ? "hidden"
                : mobileSection === "agent"
                ? "block"
                : rightPaneView === "split" || rightPaneView === "agent"
                ? "hidden lg:block"
                : "hidden"
            }`}
          >
            <CodingAgentPanel
              messages={agentMessages}
              isRunning={agentRunning}
              projectType={projectType}
              errorCount={totalErrorCount}
              onProjectTypeChange={(cat) =>
                onUpdateActiveProject((proj) => ({ ...proj, category: cat }))
              }
              onSendPrompt={handleSendCodingPrompt}
              onStop={() => {
                agentAbortRef.current?.abort();
                setAgentRunning(false);
                onActivityChange("idle");
              }}
              onClear={() => setAgentMessages([])}
            />
          </div>
        </div>
      </div>

      <GitHubModal
        open={githubOpen}
        onClose={() => setGithubOpen(false)}
        files={files}
        onImportFiles={(imported, repoLabel) => {
          onCreateProject(repoLabel, "web", imported);
          appendTerminal(
            "info",
            `Imported ${imported.length} files from GitHub (${repoLabel}).`
          );
        }}
      />
    </div>
  );
};
