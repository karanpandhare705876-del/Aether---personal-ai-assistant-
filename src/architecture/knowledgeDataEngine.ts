import {
  AetherMemoryPreferences,
  ChatConversation,
  ChatProject,
  DataSummaryReport,
  KnowledgeGraphEdge,
  LibraryItem,
} from "../types/aether";

export interface CoreModularSystemSpec {
  id: string;
  name: string;
  layer: string;
  status: "Active" | "Browser-Supported" | "Optional Native";
  description: string;
}

export const AETHER_15_MODULAR_SYSTEMS: CoreModularSystemSpec[] = [
  {
    id: "task_manager",
    name: "1. Task Manager",
    layer: "Execution Core",
    status: "Active",
    description: "Manage active, queued, prioritized, and completed assistant tasks.",
  },
  {
    id: "agent_orchestrator",
    name: "2. Agent Orchestrator",
    layer: "Intelligence Core",
    status: "Active",
    description: "Coordinates Perception, Reasoning, Search, Coding, and Tool steps.",
  },
  {
    id: "automation_engine",
    name: "3. Automation Engine",
    layer: "Workflow Core",
    status: "Active",
    description: "Reusable prompt workflows and scheduled routine execution.",
  },
  {
    id: "notification_engine",
    name: "4. Notification Engine",
    layer: "User Alerts",
    status: "Active",
    description: "Real-time workflow, voice, task, and security notifications.",
  },
  {
    id: "security_core",
    name: "5. Security Core",
    layer: "Vault & Permissions",
    status: "Active",
    description: "AES-256-GCM vault, SSRF blocks, log secret redaction & permission gates.",
  },
  {
    id: "file_intelligence",
    name: "6. File Intelligence",
    layer: "Perception & Library",
    status: "Active",
    description: "Reads documents, PDFs, code, and structured attachments safely.",
  },
  {
    id: "vision_core",
    name: "7. Vision Core",
    layer: "Perception Core",
    status: "Browser-Supported",
    description: "Analyzes photos, camera captures, and screen captures cleanly.",
  },
  {
    id: "data_intelligence",
    name: "8. Data Intelligence",
    layer: "Analytics Core",
    status: "Active",
    description: "Parses CSV & JSON datasets with real min/max/average statistics.",
  },
  {
    id: "project_manager",
    name: "9. Project Manager",
    layer: "Workspace Core",
    status: "Active",
    description: "Isolated project instructions, knowledge files, and Code Editor workspaces.",
  },
  {
    id: "knowledge_graph",
    name: "10. Knowledge Graph",
    layer: "Knowledge Core",
    status: "Active",
    description: "Maps shared topics connecting Library assets, Chats, Projects & Memories.",
  },
  {
    id: "backup_system",
    name: "11. Backup & Export",
    layer: "Data Control Center",
    status: "Active",
    description: "Portable JSON export/restore with zero secrets included.",
  },
  {
    id: "model_management",
    name: "12. Model Router",
    layer: "AI Gateway",
    status: "Active",
    description: "Auto-routing & manual lock across Gemini, OpenAI, Claude, Groq, OpenRouter, DeepSeek & local endpoints.",
  },
  {
    id: "plugin_runtime",
    name: "13. Plugin Runtime",
    layer: "Integrations Ecosystem",
    status: "Active",
    description: "Safe execution runtime, enable/disable controls, permission enforcement & audit logs.",
  },
  {
    id: "context_manager",
    name: "14. Context Manager",
    layer: "Memory Core",
    status: "Active",
    description: "Balances working chat window, long-term notes, and project context efficiently.",
  },
  {
    id: "evaluation_engine",
    name: "15. Evaluation Engine",
    layer: "Learning & Adaptation",
    status: "Active",
    description: "Tracks Like/Dislike/Report signals to adapt style preferences without fake retraining claims.",
  },
];

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function analyzeDatasetContent(
  text: string,
  filename = ""
): DataSummaryReport | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const isJsonLikely =
    filename.toLowerCase().endsWith(".json") ||
    trimmed.startsWith("[") ||
    trimmed.startsWith("{");

  if (isJsonLikely) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const rowsArray = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === "object"
        ? [parsed]
        : [];
      const objectRows = rowsArray.filter(
        (r): r is Record<string, unknown> => Boolean(r) && typeof r === "object" && !Array.isArray(r)
      );
      if (objectRows.length > 0) {
        const colSet = new Set<string>();
        for (const row of objectRows.slice(0, 50)) {
          Object.keys(row).forEach((k) => colSet.add(k));
        }
        const columns = [...colSet];
        let nullCount = 0;
        const numericColumns: DataSummaryReport["numericColumns"] = [];
        for (const col of columns) {
          const nums: number[] = [];
          for (const row of objectRows) {
            const val = row[col];
            if (val === null || val === undefined || val === "") {
              nullCount++;
            } else if (typeof val === "number" && Number.isFinite(val)) {
              nums.push(val);
            }
          }
          if (nums.length > 0) {
            const sum = nums.reduce((a, b) => a + b, 0);
            numericColumns.push({
              name: col,
              min: Math.min(...nums),
              max: Math.max(...nums),
              avg: Number((sum / nums.length).toFixed(3)),
            });
          }
        }
        const previewRows = objectRows.slice(0, 5).map((r) =>
          columns.map((c) => {
            const v = r[c];
            return v === undefined || v === null ? "" : String(v).slice(0, 40);
          })
        );
        return {
          format: "json",
          rows: objectRows.length,
          columns,
          numericColumns,
          nullCount,
          previewRows,
        };
      }
    } catch {
      // Fall back to CSV/text check
    }
  }

  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (
    lines.length >= 2 &&
    (filename.toLowerCase().endsWith(".csv") || lines[0].includes(","))
  ) {
    const header = parseCsvLine(lines[0]);
    if (header.length >= 2) {
      const dataLines = lines.slice(1).map(parseCsvLine);
      let nullCount = 0;
      const numericColumns: DataSummaryReport["numericColumns"] = [];

      header.forEach((colName, colIdx) => {
        const nums: number[] = [];
        for (const row of dataLines) {
          const cell = row[colIdx] ?? "";
          if (!cell) {
            nullCount++;
          } else {
            const num = Number(cell);
            if (!Number.isNaN(num) && Number.isFinite(num)) {
              nums.push(num);
            }
          }
        }
        if (nums.length >= Math.max(1, Math.floor(dataLines.length * 0.5))) {
          const sum = nums.reduce((a, b) => a + b, 0);
          numericColumns.push({
            name: colName,
            min: Math.min(...nums),
            max: Math.max(...nums),
            avg: Number((sum / nums.length).toFixed(3)),
          });
        }
      });

      return {
        format: "csv",
        rows: dataLines.length,
        columns: header,
        numericColumns,
        nullCount,
        previewRows: dataLines.slice(0, 5),
      };
    }
  }

  const words = trimmed.split(/\s+/).length;
  return {
    format: "text",
    rows: lines.length,
    columns: [`${words} words`],
    numericColumns: [],
    nullCount: 0,
    previewRows: lines.slice(0, 4).map((l) => [l.slice(0, 90)]),
  };
}

const STOP_WORDS = new Set([
  "about",
  "after",
  "again",
  "build",
  "check",
  "could",
  "create",
  "every",
  "first",
  "from",
  "have",
  "hello",
  "help",
  "message",
  "notes",
  "please",
  "project",
  "should",
  "their",
  "there",
  "these",
  "thing",
  "think",
  "those",
  "using",
  "where",
  "which",
  "while",
  "would",
  "write",
  "conversation",
]);

function extractKeywords(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  return [...new Set(words)].slice(0, 12);
}

export function buildKnowledgeGraph(params: {
  libraryItems: LibraryItem[];
  chatProjects: ChatProject[];
  conversations: ChatConversation[];
  memoryPrefs: AetherMemoryPreferences;
}): KnowledgeGraphEdge[] {
  const nodes: Array<{
    label: string;
    type: KnowledgeGraphEdge["sourceType"];
    keywords: Set<string>;
  }> = [];

  for (const item of params.libraryItems.slice(0, 25)) {
    nodes.push({
      label: item.name,
      type: "Library",
      keywords: new Set(
        extractKeywords(`${item.name} ${item.collection ?? ""} ${item.textContent?.slice(0, 400) ?? ""}`)
      ),
    });
  }
  for (const proj of params.chatProjects.slice(0, 20)) {
    nodes.push({
      label: proj.name,
      type: "Project",
      keywords: new Set(extractKeywords(`${proj.name} ${proj.description} ${proj.instructions}`)),
    });
  }
  for (const conv of params.conversations.slice(0, 25)) {
    const sample = conv.messages.slice(0, 4).map((m) => m.content).join(" ");
    nodes.push({
      label: conv.title,
      type: "Conversation",
      keywords: new Set(extractKeywords(`${conv.title} ${sample.slice(0, 400)}`)),
    });
  }
  if (params.memoryPrefs.notes.length > 0) {
    nodes.push({
      label: "Long-Term Memory",
      type: "Memory",
      keywords: new Set(extractKeywords(params.memoryPrefs.notes.join(" "))),
    });
  }

  const edges: KnowledgeGraphEdge[] = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      if (a.type === b.type && a.label === b.label) continue;
      for (const kw of a.keywords) {
        if (b.keywords.has(kw)) {
          edges.push({
            sourceLabel: a.label,
            sourceType: a.type,
            targetLabel: b.label,
            sharedTag: kw,
          });
          if (edges.length >= 36) return edges;
          break;
        }
      }
    }
  }
  return edges;
}
