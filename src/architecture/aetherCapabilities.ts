import {
  AetherMemoryPreferences,
  ChatConversation,
  ChatFeedbackEntry,
  ChatProject,
  LibraryItem,
  TaskManagerItem,
  UserProfileState,
  VoiceSettingsState,
  WorkspaceFile,
  WorkspaceProject,
} from "../types/aether";

export interface FutureCapabilitySpec {
  id: string;
  name: string;
  engine: string;
  status: "Active" | "Browser-Supported" | "Requires Native/External";
  description: string;
}

export const AETHER_FUTURE_CAPABILITIES: FutureCapabilitySpec[] = [
  {
    id: "desktop_companion",
    name: "Desktop Companion App",
    engine: "Agent Engine",
    status: "Requires Native/External",
    description: "Floating desktop shell packaging web workspace in Electron/Tauri.",
  },
  {
    id: "mobile_companion",
    name: "Mobile Companion (Android Overlay)",
    engine: "Voice Intelligence Engine",
    status: "Requires Native/External",
    description: "Kotlin SYSTEM_ALERT_WINDOW service included in /android-companion/.",
  },
  {
    id: "live_vision",
    name: "Live Camera Vision",
    engine: "Agent Engine",
    status: "Browser-Supported",
    description: "Real-time camera capture analyzed inside multimodal chat.",
  },
  {
    id: "screen_understanding",
    name: "Screen Understanding",
    engine: "Knowledge Engine",
    status: "Browser-Supported",
    description: "Browser getDisplayMedia frame capture attached directly to AI vision chat.",
  },
  {
    id: "personal_knowledge_base",
    name: "Personal Knowledge Base",
    engine: "Knowledge Engine",
    status: "Active",
    description: "Unified semantic search across Library files, Chat Projects, and Past Chats.",
  },
  {
    id: "autonomous_workflows",
    name: "Autonomous Workflows",
    engine: "Planning Engine",
    status: "Active",
    description: "Multi-step prompt workflows run on demand with live notifications.",
  },
  {
    id: "browser_agent",
    name: "Live Web Research Agent",
    engine: "Research Engine",
    status: "Active",
    description: "Real internet search & verified link synthesis without fake results.",
  },
  {
    id: "multi_agent_collaboration",
    name: "Unified Multi-Capability Orchestrator",
    engine: "Reasoning Engine",
    status: "Active",
    description: "Automatic routing across Reasoning, Research, Planning, Coding & Math.",
  },
  {
    id: "model_router",
    name: "Custom Model Router",
    engine: "Model Management Engine",
    status: "Active",
    description: "Connect Gemini, OpenAI, ElevenLabs, and Open-Source LLM HTTPS endpoints.",
  },
  {
    id: "cloud_workspace",
    name: "Cloud & Portable Workspace Adapter",
    engine: "Memory Engine",
    status: "Active",
    description: "Local snapshot persistence plus safe portable workspace backup/restore.",
  },
  {
    id: "notifications",
    name: "Workspace Notifications",
    engine: "Personalization Engine",
    status: "Active",
    description: "Real-time workflow, voice, and system event feed.",
  },
  {
    id: "scheduled_tasks",
    name: "Scheduled Tasks",
    engine: "Planning Engine",
    status: "Active",
    description: "Interval-based workflow scheduling while AETHER is open.",
  },
  {
    id: "developer_workspace",
    name: "Developer IDE & Sandbox",
    engine: "Tool Execution Engine",
    status: "Active",
    description: "VS Code-grade IDE, Node/Python sandbox, live preview & GitHub sync.",
  },
  {
    id: "data_analysis",
    name: "Data Analysis & Diagnostics",
    engine: "Tool Execution Engine",
    status: "Active",
    description: "CSV, JSON, and spreadsheet document inspection inside Chat & Projects.",
  },
  {
    id: "automation_builder",
    name: "Automation Builder",
    engine: "Planning Engine",
    status: "Active",
    description: "Create reusable prompt triggers and custom assistant routines.",
  },
  {
    id: "personal_dashboard",
    name: "Personal Intelligence Dashboard",
    engine: "Personalization Engine",
    status: "Active",
    description: "Visual Core/AERIS stage with clean Chatbot and Code Editor cards.",
  },
  {
    id: "multilingual_voice",
    name: "Multilingual Dual Voice (AIRA & ATLAS)",
    engine: "Voice Intelligence Engine",
    status: "Active",
    description: "English + Hindi auto-detection, lip-synced AERIS Hologram & ATLAS Core.",
  },
  {
    id: "plugin_marketplace",
    name: "Plugins & Integrations Vault",
    engine: "Security & Permission Engine",
    status: "Active",
    description: "AES-256-GCM server vault with per-provider Read/Generate/Execute permissions.",
  },
  {
    id: "security_center",
    name: "Security & Privacy Center",
    engine: "Security & Permission Engine",
    status: "Active",
    description: "SSRF protection, memory privacy controls, and zero-key client bundle policy.",
  },
  {
    id: "backup_restore",
    name: "Safe Backup & Restore",
    engine: "Memory Engine",
    status: "Active",
    description: "Portable JSON export/import of chats, projects & preferences without keys.",
  },
];

export const AETHER_CAPABILITY_MODULES = AETHER_FUTURE_CAPABILITIES.map((c) => ({
  id: c.id,
  label: c.name,
  active: c.status !== "Requires Native/External",
}));

export interface KnowledgeMatch {
  sourceType: "Library" | "Project" | "Conversation";
  sourceId: string;
  title: string;
  snippet: string;
}

export function searchPersonalKnowledgeBase(params: {
  query: string;
  libraryItems: LibraryItem[];
  chatProjects: ChatProject[];
  conversations: ChatConversation[];
}): KnowledgeMatch[] {
  const q = params.query.trim().toLowerCase();
  if (!q) return [];
  const matches: KnowledgeMatch[] = [];

  for (const item of params.libraryItems) {
    const hay = `${item.name}\n${item.textContent ?? ""}\n${item.prompt ?? ""}`.toLowerCase();
    if (hay.includes(q)) {
      matches.push({
        sourceType: "Library",
        sourceId: item.id,
        title: item.name,
        snippet: (item.textContent || item.prompt || item.mimeType).slice(0, 180),
      });
    }
  }

  for (const proj of params.chatProjects) {
    const fileMatch = proj.files.find(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.textContent ?? "").toLowerCase().includes(q)
    );
    if (
      proj.name.toLowerCase().includes(q) ||
      proj.instructions.toLowerCase().includes(q) ||
      fileMatch
    ) {
      matches.push({
        sourceType: "Project",
        sourceId: proj.id,
        title: fileMatch ? `${proj.name} / ${fileMatch.name}` : proj.name,
        snippet: (fileMatch?.textContent || proj.instructions || proj.description).slice(0, 180),
      });
    }
  }

  for (const conv of params.conversations) {
    const msg = conv.messages.find((m) => m.content.toLowerCase().includes(q));
    if (conv.title.toLowerCase().includes(q) || msg) {
      matches.push({
        sourceType: "Conversation",
        sourceId: conv.id,
        title: conv.title,
        snippet: (msg?.content || conv.title).slice(0, 180),
      });
    }
  }

  return matches.slice(0, 24);
}

export function searchWorkspaceKnowledge(
  files: WorkspaceFile[],
  query: string
): Array<{ path: string; line: number; snippet: string }> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const matches: Array<{ path: string; line: number; snippet: string }> = [];
  for (const file of files) {
    const lines = file.content.split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase().includes(q)) {
        matches.push({
          path: file.path,
          line: i + 1,
          snippet: lines[i].trim().slice(0, 140),
        });
        if (matches.length >= 20) return matches;
      }
    }
  }
  return matches;
}

const MEMORY_STORAGE_KEY = "aether-memory-prefs-v1";

export const aetherMemoryStore = {
  load(): AetherMemoryPreferences {
    try {
      const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AetherMemoryPreferences>;
        return {
          enabled: parsed.enabled ?? true,
          autoLearn: parsed.autoLearn ?? true,
          notes: Array.isArray(parsed.notes) ? parsed.notes : [],
          customBehavior:
            typeof parsed.customBehavior === "string"
              ? parsed.customBehavior
              : "",
        };
      }
    } catch {
      // Ignore storage error
    }
    return { enabled: true, autoLearn: true, notes: [], customBehavior: "" };
  },

  save(prefs: AetherMemoryPreferences): void {
    try {
      localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage error
    }
  },

  extractMemoryCandidate(userMessage: string): string | null {
    const trimmed = userMessage.trim();
    if (trimmed.length < 8 || trimmed.length > 220) return null;

    const explicitMatch = trimmed.match(
      /^(?:remember(?:\s+that)?|please\s+remember(?:\s+that)?|note\s+that)[:,\s]+(.+)$/i
    );
    if (explicitMatch && explicitMatch[1].trim().length >= 5) {
      return explicitMatch[1].trim().replace(/[.]+$/, "");
    }

    const identityMatch = trimmed.match(
      /\b(?:my name is|call me|i am a|i work as|i usually use|i prefer|my favorite (?:\w+) is)\s+([^.!?\n]{3,90})/i
    );
    if (identityMatch) {
      const phrase = identityMatch[0].trim();
      return phrase.charAt(0).toUpperCase() + phrase.slice(1);
    }

    return null;
  },

  buildPromptContext(
    prefs: AetherMemoryPreferences,
    activeProject?: ChatProject | null
  ): string {
    const blocks: string[] = [];

    if (prefs.enabled && prefs.notes.length > 0) {
      blocks.push(
        "Remembered User Context:\n" +
          prefs.notes.map((n, i) => `${i + 1}. ${n}`).join("\n")
      );
    }

    if (activeProject) {
      const projParts = [`Active Project: ${activeProject.name}`];
      if (activeProject.instructions.trim()) {
        projParts.push(`Project Instructions: ${activeProject.instructions.trim()}`);
      }
      const textFiles = activeProject.files.filter((f) => f.textContent?.trim());
      if (textFiles.length > 0) {
        projParts.push(
          "Attached Project Knowledge:\n" +
            textFiles
              .slice(0, 6)
              .map(
                (f) =>
                  `[File: ${f.name}]\n${f.textContent!.slice(0, 4500)}`
              )
              .join("\n\n")
        );
      }
      blocks.push(projParts.join("\n\n"));
    }

    return blocks.join("\n\n");
  },
};

export interface AetherSafeBackupPayload {
  version: 1;
  exportedAt: number;
  note: string;
  memoryPrefs: AetherMemoryPreferences;
  voiceSettings: VoiceSettingsState;
  conversations: ChatConversation[];
  chatProjects: ChatProject[];
  workspaceProjects: WorkspaceProject[];
  userProfile?: UserProfileState;
  feedbackEntries?: ChatFeedbackEntry[];
  tasks?: TaskManagerItem[];
  libraryItems?: LibraryItem[];
}

export {
  aetherFeedbackStore,
  aetherModelRouterStore,
  aetherProfileStore,
} from "./identityCore";
export { aetherTaskStore } from "./taskAutomationEngine";
export {
  AETHER_15_MODULAR_SYSTEMS,
  analyzeDatasetContent,
  buildKnowledgeGraph,
} from "./knowledgeDataEngine";

