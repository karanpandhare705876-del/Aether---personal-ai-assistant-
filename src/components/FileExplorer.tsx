import React, { useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FileJson,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  FilePlus2,
  Trash2,
  Upload,
  Pencil,
  FolderInput,
  Search,
} from "lucide-react";
import { DiagnosticItem, WorkspaceFile } from "../types/aether";
import { searchWorkspaceKnowledge } from "../architecture/aetherCapabilities";

interface FileExplorerProps {
  files: WorkspaceFile[];
  activePath: string;
  diagnostics: DiagnosticItem[];
  theme: "dark" | "light";
  onSelectFile: (path: string) => void;
  onCreateFile: (path: string) => void;
  onRenameFile: (oldPath: string, newPath: string) => void;
  onMoveFile: (oldPath: string, targetFolder: string) => void;
  onDeleteFile: (path: string) => void;
  onUploadFiles: (uploaded: WorkspaceFile[]) => void;
}

interface TreeNode {
  name: string;
  path: string;
  isDir: boolean;
  children: TreeNode[];
}

function buildTree(files: WorkspaceFile[]): TreeNode[] {
  const root: TreeNode = { name: "", path: "", isDir: true, children: [] };

  for (const file of files) {
    const parts = file.path.split("/").filter(Boolean);
    let current = root;
    let accum = "";

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      accum = accum ? `${accum}/${part}` : part;
      const isDir = i < parts.length - 1;
      let existing = current.children.find(
        (c) => c.name === part && c.isDir === isDir
      );
      if (!existing) {
        existing = { name: part, path: accum, isDir, children: [] };
        current.children.push(existing);
      }
      current = existing;
    }
  }

  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const n of nodes) {
      if (n.isDir) sortNodes(n.children);
    }
  };
  sortNodes(root.children);
  return root.children;
}

function FileIcon({ path }: { path: string }) {
  const lower = path.toLowerCase();
  if (lower.endsWith(".json")) {
    return <FileJson className="h-3.5 w-3.5 text-amber-500 shrink-0" />;
  }
  if (lower.endsWith(".md") || lower.endsWith(".txt")) {
    return <FileText className="h-3.5 w-3.5 text-slate-400 shrink-0" />;
  }
  if (lower.endsWith(".html")) {
    return <FileCode2 className="h-3.5 w-3.5 text-orange-500 shrink-0" />;
  }
  if (lower.endsWith(".css")) {
    return <FileCode2 className="h-3.5 w-3.5 text-sky-500 shrink-0" />;
  }
  if (lower.endsWith(".py")) {
    return <FileCode2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />;
  }
  return <FileCode2 className="h-3.5 w-3.5 text-blue-500 shrink-0" />;
}

export const FileExplorer: React.FC<FileExplorerProps> = ({
  files,
  activePath,
  diagnostics,
  theme,
  onSelectFile,
  onCreateFile,
  onRenameFile,
  onMoveFile,
  onDeleteFile,
  onUploadFiles,
}) => {
  const isLight = theme === "light";
  const [expandedDirs, setExpandedDirs] = useState<Record<string, boolean>>({
    src: true,
    tests: true,
  });
  const [creatingMode, setCreatingMode] = useState<"file" | "folder" | null>(null);
  const [newPathInput, setNewPathInput] = useState("");
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [movingPath, setMovingPath] = useState<string | null>(null);
  const [moveFolderValue, setMoveFolderValue] = useState("");
  const [knowledgeQuery, setKnowledgeQuery] = useState("");
  const uploadRef = useRef<HTMLInputElement | null>(null);

  const tree = useMemo(() => buildTree(files), [files]);
  const knowledgeMatches = useMemo(
    () => searchWorkspaceKnowledge(files, knowledgeQuery),
    [files, knowledgeQuery]
  );

  const errorCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of diagnostics) {
      if (d.severity === "error") {
        map.set(d.file, (map.get(d.file) ?? 0) + 1);
      }
    }
    return map;
  }, [diagnostics]);

  const submitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPathInput.trim().replace(/^\/+/, "");
    if (!cleaned) return;
    if (creatingMode === "folder") {
      onCreateFile(`${cleaned.replace(/\/+$/, "")}/index.js`);
      setExpandedDirs((prev) => ({ ...prev, [cleaned]: true }));
    } else {
      onCreateFile(cleaned);
    }
    setNewPathInput("");
    setCreatingMode(null);
  };

  const handleUpload = async (fileList: FileList | null) => {
    if (!fileList) return;
    const loaded: WorkspaceFile[] = [];
    for (const f of Array.from(fileList)) {
      const content = await f.text();
      loaded.push({ path: f.name, content });
    }
    if (loaded.length > 0) {
      onUploadFiles(loaded);
    }
  };

  const renderNodes = (nodes: TreeNode[], depth = 0) => {
    return nodes.map((node) => {
      if (node.isDir) {
        const isOpen = expandedDirs[node.path] ?? true;
        return (
          <div key={`dir-${node.path}`}>
            <button
              type="button"
              onClick={() =>
                setExpandedDirs((prev) => ({ ...prev, [node.path]: !isOpen }))
              }
              style={{ paddingLeft: `${depth * 12 + 8}px` }}
              className={`flex w-full items-center gap-1.5 py-1.5 pr-2 text-left text-xs transition-colors cursor-pointer ${
                isLight
                  ? "text-slate-700 hover:bg-slate-200/70"
                  : "text-slate-300 hover:bg-slate-800/70"
              }`}
            >
              {isOpen ? (
                <ChevronDown className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              )}
              {isOpen ? (
                <FolderOpen className="h-3.5 w-3.5 text-sky-500 shrink-0" />
              ) : (
                <Folder className="h-3.5 w-3.5 text-sky-500 shrink-0" />
              )}
              <span className="truncate font-medium">{node.name}</span>
            </button>
            {isOpen && <div>{renderNodes(node.children, depth + 1)}</div>}
          </div>
        );
      }

      const isActive = node.path === activePath;
      const errCount = errorCounts.get(node.path) ?? 0;

      if (renamingPath === node.path) {
        return (
          <form
            key={`rename-${node.path}`}
            onSubmit={(e) => {
              e.preventDefault();
              const next = renameValue.trim().replace(/^\/+/, "");
              if (next && next !== node.path) {
                onRenameFile(node.path, next);
              }
              setRenamingPath(null);
            }}
            style={{ paddingLeft: `${depth * 12 + 22}px` }}
            className="pr-2 py-1"
          >
            <input
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={() => setRenamingPath(null)}
              className={`w-full rounded border border-sky-500 px-1.5 py-0.5 text-xs focus:outline-none ${
                isLight ? "bg-white text-slate-900" : "bg-[#060913] text-slate-100"
              }`}
            />
          </form>
        );
      }

      if (movingPath === node.path) {
        return (
          <form
            key={`move-${node.path}`}
            onSubmit={(e) => {
              e.preventDefault();
              onMoveFile(node.path, moveFolderValue.trim());
              setMovingPath(null);
            }}
            style={{ paddingLeft: `${depth * 12 + 22}px` }}
            className="pr-2 py-1"
          >
            <input
              autoFocus
              value={moveFolderValue}
              onChange={(e) => setMoveFolderValue(e.target.value)}
              placeholder="Target folder (empty = root)"
              onBlur={() => setMovingPath(null)}
              className={`w-full rounded border border-sky-500 px-1.5 py-0.5 text-xs focus:outline-none ${
                isLight ? "bg-white text-slate-900" : "bg-[#060913] text-slate-100"
              }`}
            />
          </form>
        );
      }

      return (
        <div
          key={`file-${node.path}`}
          style={{ paddingLeft: `${depth * 12 + 22}px` }}
          className={`group flex items-center justify-between gap-1 py-1.5 pr-2 text-xs transition-colors ${
            isActive
              ? isLight
                ? "bg-sky-100 text-sky-900 font-medium"
                : "bg-sky-500/15 text-sky-200"
              : isLight
              ? "text-slate-700 hover:bg-slate-200/60"
              : "text-slate-300 hover:bg-slate-800/60"
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectFile(node.path)}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
          >
            <FileIcon path={node.path} />
            <span className="truncate">{node.name}</span>
          </button>

          <div className="flex items-center gap-0.5 shrink-0">
            {errCount > 0 && (
              <span className="text-[11px] font-mono font-semibold text-rose-500 tabular-nums mr-0.5">
                {errCount}
              </span>
            )}
            <button
              type="button"
              title="Move to folder"
              onClick={() => {
                const parts = node.path.split("/");
                parts.pop();
                setMovingPath(node.path);
                setMoveFolderValue(parts.join("/"));
              }}
              aria-label={`Move ${node.name}`}
              className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-sky-400 p-0.5 cursor-pointer"
            >
              <FolderInput className="h-3 w-3" />
            </button>
            <button
              type="button"
              title="Rename file"
              onClick={() => {
                setRenamingPath(node.path);
                setRenameValue(node.path);
              }}
              aria-label={`Rename ${node.name}`}
              className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-sky-400 p-0.5 cursor-pointer"
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              title="Delete file"
              onClick={() => onDeleteFile(node.path)}
              aria-label={`Delete ${node.name}`}
              className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-500 p-0.5 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      );
    });
  };

  return (
    <aside
      className={`flex h-full flex-col border-r ${
        isLight
          ? "border-slate-200 bg-slate-50 text-slate-800"
          : "border-slate-800 bg-[#080d1a] text-slate-200"
      }`}
    >
      <div
        className={`flex items-center justify-between border-b px-3 py-2.5 ${
          isLight ? "border-slate-200" : "border-slate-800"
        }`}
      >
        <span className="text-xs font-semibold tracking-wide">Explorer</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="New File"
            aria-label="New File"
            onClick={() => {
              setCreatingMode("file");
              setNewPathInput("");
            }}
            className="rounded p-1 text-slate-400 hover:bg-slate-500/20 hover:text-sky-400 cursor-pointer"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="New Folder"
            aria-label="New Folder"
            onClick={() => {
              setCreatingMode("folder");
              setNewPathInput("");
            }}
            className="rounded p-1 text-slate-400 hover:bg-slate-500/20 hover:text-sky-400 cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Upload Files"
            aria-label="Upload Files"
            onClick={() => uploadRef.current?.click()}
            className="rounded p-1 text-slate-400 hover:bg-slate-500/20 hover:text-sky-400 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
          <input
            ref={uploadRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              handleUpload(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {/* Workspace Knowledge Search */}
      <div
        className={`border-b px-2.5 py-2 ${
          isLight ? "border-slate-200" : "border-slate-800"
        }`}
      >
        <div
          className={`flex items-center gap-1.5 rounded-md border px-2 py-1 ${
            isLight
              ? "border-slate-300 bg-white"
              : "border-slate-800 bg-[#050811]"
          }`}
        >
          <Search className="h-3 w-3 text-slate-400 shrink-0" />
          <input
            type="text"
            value={knowledgeQuery}
            onChange={(e) => setKnowledgeQuery(e.target.value)}
            placeholder="Search files..."
            aria-label="Search workspace files"
            className="w-full bg-transparent text-[11px] focus:outline-none"
          />
        </div>
      </div>

      {creatingMode && (
        <form
          onSubmit={submitCreate}
          className={`border-b p-2 ${
            isLight ? "border-slate-200 bg-white" : "border-slate-800 bg-[#060913]"
          }`}
        >
          <input
            autoFocus
            value={newPathInput}
            onChange={(e) => setNewPathInput(e.target.value)}
            placeholder={
              creatingMode === "folder" ? "folder-name" : "src/module.ts"
            }
            className={`w-full rounded border border-sky-500 px-2 py-1 text-xs focus:outline-none ${
              isLight ? "bg-white text-slate-900" : "bg-[#0b1120] text-slate-100"
            }`}
          />
          <div className="mt-1.5 flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setCreatingMode(null)}
              className="rounded px-2 py-0.5 text-[11px] text-slate-400 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-sky-600 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-sky-500 cursor-pointer"
            >
              Create
            </button>
          </div>
        </form>
      )}

      <div className="flex-1 overflow-y-auto py-1">
        {knowledgeQuery.trim() ? (
          <div className="p-2 space-y-1">
            <div className="text-[11px] font-medium text-slate-400 px-1">
              Matches ({knowledgeMatches.length})
            </div>
            {knowledgeMatches.map((m, i) => (
              <button
                key={`${m.path}-${m.line}-${i}`}
                type="button"
                onClick={() => onSelectFile(m.path)}
                className={`w-full rounded p-1.5 text-left text-[11px] cursor-pointer ${
                  isLight ? "hover:bg-slate-200/70" : "hover:bg-slate-800/70"
                }`}
              >
                <div className="font-medium text-sky-400 truncate">
                  {m.path}:{m.line}
                </div>
                <div className="truncate text-slate-400 font-mono">
                  {m.snippet}
                </div>
              </button>
            ))}
          </div>
        ) : tree.length === 0 ? (
          <div className="p-4 text-xs text-slate-500">
            No files in workspace.
          </div>
        ) : (
          renderNodes(tree)
        )}
      </div>
    </aside>
  );
};
