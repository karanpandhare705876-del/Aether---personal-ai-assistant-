import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  ActivePage,
  AetherActivityState,
  AetherMemoryPreferences,
  AetherNotificationItem,
  AetherWorkflow,
  ChatAttachment,
  ChatConversation,
  ChatFeedbackEntry,
  ChatMessage,
  ChatProject,
  CoreVisualMode,
  GeneratedImageArtifact,
  GroundingSource,
  LibraryItem,
  ModelRouterPreference,
  ProjectCategory,
  TaskManagerItem,
  UserProfileState,
  VoiceSettingsState,
  WorkspaceFile,
  WorkspaceProject,
} from "./types/aether";
import { PROJECT_TEMPLATES } from "./data/projectTemplates";
import {
  AetherSafeBackupPayload,
  aetherFeedbackStore,
  aetherMemoryStore,
  aetherModelRouterStore,
  aetherProfileStore,
  aetherTaskStore,
  searchPersonalKnowledgeBase,
} from "./architecture/aetherCapabilities";
import { loadVoiceSettings, saveVoiceSettings } from "./utils/voiceProfiles";
import {
  deleteLibraryItem as removeLibraryAsset,
  loadLibraryItems,
  saveLibraryItem as persistLibraryAsset,
} from "./utils/assetStorage";
import {
  AerisCommandType,
  AerisSpatialState,
  applyAerisCommand,
  DEFAULT_AERIS_SPATIAL_STATE,
} from "./utils/aerisVoiceCommands";
import { TopBar } from "./components/TopBar";
import { AetherCoreStage } from "./components/AetherCoreStage";
import { DashboardWorkspaceLinks } from "./components/DashboardWorkspaceLinks";
import { MainChatbot } from "./components/MainChatbot";
import { FloatingAetherWidget } from "./components/FloatingAetherWidget";

const CodeStudio = lazy(() =>
  import("./components/CodeStudio").then((m) => ({ default: m.CodeStudio }))
);
const VoiceSettingsView = lazy(() =>
  import("./components/VoiceSettingsView").then((m) => ({
    default: m.VoiceSettingsView,
  }))
);

const CONVS_STORAGE_KEY = "aether-conversations-v2";
const LEGACY_CHAT_KEY = "aether-main-chat-v1";
const PROJECTS_STORAGE_KEY = "aether-projects-v2";
const LEGACY_WORKSPACE_KEY = "aether-workspace-files-v1";
const CHAT_PROJECTS_STORAGE_KEY = "aether-chat-projects-v1";
const MODE_STORAGE_KEY = "aether-core-mode-v1";
const WORKFLOWS_STORAGE_KEY = "aether-workflows-v1";
const NOTIFICATIONS_STORAGE_KEY = "aether-notifications-v1";

function createEmptyConversation(
  title = "New Conversation",
  projectId?: string
): ChatConversation {
  const now = Date.now();
  return {
    id: `conv-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    projectId,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function createDefaultProject(): WorkspaceProject {
  const tpl = PROJECT_TEMPLATES[0];
  return {
    id: `proj-${Date.now()}`,
    name: tpl.name,
    category: tpl.category,
    files: tpl.files.map((f) => ({ ...f })),
    openTabs: tpl.files.slice(0, 3).map((f) => f.path),
    activePath: tpl.files[0]?.path ?? "index.html",
    updatedAt: Date.now(),
  };
}

function parsePageFromHash(): ActivePage {
  const h = window.location.hash.replace(/^#/, "").toLowerCase();
  if (h === "chatbot") return "chatbot";
  if (h === "editor") return "editor";
  if (h === "voice") return "voice";
  return "dashboard";
}

const PageLoader = () => (
  <div className="flex h-[calc(100vh-61px)] items-center justify-center bg-black text-xs text-neutral-400">
    <Loader2 className="mr-2 h-4 w-4 animate-spin text-white" />
    <span>Loading workspace module...</span>
  </div>
);

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>(() =>
    parsePageFromHash()
  );
  const [coreMode, setCoreMode] = useState<CoreVisualMode>(() => {
    try {
      const saved = localStorage.getItem(MODE_STORAGE_KEY);
      if (saved === "core" || saved === "hologram") return saved;
    } catch {
      // Ignore storage failure
    }
    return "core";
  });
  const [aerisState, setAerisState] = useState<AerisSpatialState>(() => ({
    ...DEFAULT_AERIS_SPATIAL_STATE,
  }));
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettingsState>(() =>
    loadVoiceSettings()
  );
  const [floatingOpen, setFloatingOpen] = useState(false);
  const [speechAmplitude, setSpeechAmplitude] = useState(0);
  const [activity, setActivity] = useState<AetherActivityState>("idle");
  const [memoryPrefs, setMemoryPrefs] = useState<AetherMemoryPreferences>(() =>
    aetherMemoryStore.load()
  );
  const [userProfile, setUserProfile] = useState<UserProfileState>(() =>
    aetherProfileStore.load()
  );
  const [feedbackEntries, setFeedbackEntries] = useState<ChatFeedbackEntry[]>(() =>
    aetherFeedbackStore.load()
  );
  const [modelRouterPref, setModelRouterPref] = useState<ModelRouterPreference>(() =>
    aetherModelRouterStore.load()
  );
  const [tasks, setTasks] = useState<TaskManagerItem[]>(() =>
    aetherTaskStore.load()
  );
  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>([]);
  const [workflows, setWorkflows] = useState<AetherWorkflow[]>(() => {
    try {
      const raw = localStorage.getItem(WORKFLOWS_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as AetherWorkflow[];
    } catch {
      // Ignore
    }
    return [];
  });
  const [notifications, setNotifications] = useState<AetherNotificationItem[]>(() => {
    try {
      const raw = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as AetherNotificationItem[];
    } catch {
      // Ignore
    }
    return [];
  });

  // Chat Projects State
  const [chatProjects, setChatProjects] = useState<ChatProject[]>(() => {
    try {
      const raw = localStorage.getItem(CHAT_PROJECTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ChatProject[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });
  const [activeChatProjectId, setActiveChatProjectId] = useState<string | null>(
    null
  );

  // Conversations State (migrating any legacy single-thread history)
  const [conversations, setConversations] = useState<ChatConversation[]>(() => {
    try {
      const raw = localStorage.getItem(CONVS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ChatConversation[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((c) => ({
            ...c,
            messages: c.messages.map((m) => ({ ...m, isStreaming: false })),
          }));
        }
      }
      const legacy = localStorage.getItem(LEGACY_CHAT_KEY);
      if (legacy) {
        const legacyMsgs = JSON.parse(legacy) as ChatMessage[];
        if (Array.isArray(legacyMsgs) && legacyMsgs.length > 0) {
          const firstTitle =
            legacyMsgs.find((m) => m.role === "user")?.content.slice(0, 40) ||
            "Previous Conversation";
          return [
            {
              id: `conv-migrated-${Date.now()}`,
              title: firstTitle,
              messages: legacyMsgs.map((m) => ({ ...m, isStreaming: false })),
              createdAt: legacyMsgs[0]?.createdAt ?? Date.now(),
              updatedAt: Date.now(),
            },
          ];
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [createEmptyConversation()];
  });

  const [activeConversationId, setActiveConversationId] = useState<string>(
    () => conversations[0]?.id ?? ""
  );

  // Code Studio Multi-Project State (migrating any legacy workspace files)
  const [projects, setProjects] = useState<WorkspaceProject[]>(() => {
    try {
      const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WorkspaceProject[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const legacyFilesRaw = localStorage.getItem(LEGACY_WORKSPACE_KEY);
      if (legacyFilesRaw) {
        const legacyFiles = JSON.parse(legacyFilesRaw) as WorkspaceFile[];
        if (Array.isArray(legacyFiles) && legacyFiles.length > 0) {
          return [
            {
              id: `proj-migrated-${Date.now()}`,
              name: "Workspace Project",
              category: "web",
              files: legacyFiles,
              openTabs: legacyFiles.slice(0, 3).map((f) => f.path),
              activePath: legacyFiles[0]?.path ?? "index.html",
              updatedAt: Date.now(),
            },
          ];
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [createDefaultProject()];
  });

  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => projects[0]?.id ?? ""
  );

  const [isChatStreaming, setIsChatStreaming] = useState(false);
  const chatAbortRef = useRef<AbortController | null>(null);

  const navigateTo = useCallback((page: ActivePage) => {
    setActivePage(page);
    if (window.location.hash !== `#${page}`) {
      window.location.hash = `#${page}`;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const onHashChange = () => setActivePage(parsePageFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    void loadLibraryItems().then(setLibraryItems);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(MODE_STORAGE_KEY, coreMode);
    } catch {
      // Ignore
    }
  }, [coreMode]);

  useEffect(() => {
    if (!userProfile.saveChatHistory) return;
    try {
      const cutoff =
        userProfile.retentionDays > 0
          ? Date.now() - userProfile.retentionDays * 86400_000
          : 0;
      const sanitized = conversations
        .filter((c) => c.messages.length === 0 || c.updatedAt >= cutoff)
        .slice(0, 35)
        .map((c) => ({
          ...c,
          messages: c.messages.slice(-45).map((m) => ({
            ...m,
            isStreaming: false,
            attachments: m.attachments?.map((a) => ({
              ...a,
              dataBase64: undefined,
              previewUrl: undefined,
            })),
          })),
        }));
      localStorage.setItem(CONVS_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore quota errors
    }
  }, [conversations, userProfile.saveChatHistory, userProfile.retentionDays]);

  useEffect(() => {
    try {
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // Ignore quota errors
    }
  }, [projects]);

  useEffect(() => {
    try {
      localStorage.setItem(
        CHAT_PROJECTS_STORAGE_KEY,
        JSON.stringify(chatProjects)
      );
    } catch {
      // Ignore quota errors
    }
  }, [chatProjects]);

  const handleUpdateVoiceSettings = useCallback((next: VoiceSettingsState) => {
    setVoiceSettings(next);
    saveVoiceSettings(next);
  }, []);

  const handleCoreModeChange = useCallback(
    (nextMode: CoreVisualMode) => {
      setCoreMode(nextMode);
      if (voiceSettings.syncWithVisualMode) {
        const syncedVoice = nextMode === "hologram" ? "aira" : "atlas";
        if (voiceSettings.activeVoice !== syncedVoice) {
          handleUpdateVoiceSettings({
            ...voiceSettings,
            activeVoice: syncedVoice,
          });
        }
      }
    },
    [handleUpdateVoiceSettings, voiceSettings]
  );

  useEffect(() => {
    try {
      localStorage.setItem(WORKFLOWS_STORAGE_KEY, JSON.stringify(workflows));
    } catch {
      // Ignore
    }
  }, [workflows]);

  useEffect(() => {
    try {
      localStorage.setItem(
        NOTIFICATIONS_STORAGE_KEY,
        JSON.stringify(notifications.slice(0, 30))
      );
    } catch {
      // Ignore
    }
  }, [notifications]);

  const pushNotification = useCallback(
    (
      title: string,
      detail: string,
      category: AetherNotificationItem["category"] = "system"
    ) => {
      setNotifications((prev) =>
        [
          {
            id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            title,
            detail,
            category,
            createdAt: Date.now(),
            read: false,
          },
          ...prev,
        ].slice(0, 30)
      );
    },
    []
  );

  const handleUpdateMemoryPrefs = useCallback(
    (next: AetherMemoryPreferences) => {
      setMemoryPrefs(next);
      aetherMemoryStore.save(next);
    },
    []
  );

  const handleUpdateUserProfile = useCallback((next: UserProfileState) => {
    setUserProfile(next);
    aetherProfileStore.save(next);
  }, []);

  const handleUpdateModelRouterPref = useCallback(
    (next: ModelRouterPreference) => {
      setModelRouterPref(next);
      aetherModelRouterStore.save(next);
    },
    []
  );

  const handleAddTask = useCallback((task: TaskManagerItem) => {
    setTasks((prev) => {
      const next = [task, ...prev];
      aetherTaskStore.save(next);
      return next;
    });
  }, []);

  const handleToggleTaskStatus = useCallback((id: string) => {
    setTasks((prev) => {
      const next = prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status:
                t.status === "completed"
                  ? ("pending" as const)
                  : ("completed" as const),
              updatedAt: Date.now(),
            }
          : t
      );
      aetherTaskStore.save(next);
      return next;
    });
  }, []);

  const handleDeleteTask = useCallback((id: string) => {
    setTasks((prev) => {
      const next = prev.filter((t) => t.id !== id);
      aetherTaskStore.save(next);
      return next;
    });
  }, []);

  const handleClearTasks = useCallback(() => {
    setTasks([]);
    aetherTaskStore.save([]);
  }, []);

  const handleAerisVoiceCommand = useCallback((cmd: AerisCommandType) => {
    setAerisState((prev) => applyAerisCommand(prev, cmd));
    pushNotification(
      "AERIS Spatial Command",
      `Executed "${cmd.replace(/_/g, " ")}"`,
      "voice"
    );
  }, [pushNotification]);

  const handleSaveLibraryItem = useCallback((item: LibraryItem) => {
    setLibraryItems((prev) => [item, ...prev.filter((p) => p.id !== item.id)]);
    void persistLibraryAsset(item);
  }, []);

  const handleDeleteLibraryItem = useCallback((id: string) => {
    setLibraryItems((prev) => prev.filter((item) => item.id !== id));
    void removeLibraryAsset(id);
  }, []);

  const handleSaveGeneratedImage = useCallback(
    (artifact: GeneratedImageArtifact) => {
      handleSaveLibraryItem({
        id: artifact.id,
        name: artifact.prompt.slice(0, 48) || "Generated Image",
        kind: "image",
        mimeType: artifact.mimeType,
        sizeBytes: Math.round((artifact.dataUrl.length * 3) / 4),
        dataUrl: artifact.dataUrl,
        source: "generated-image",
        prompt: artifact.prompt,
        createdAt: artifact.createdAt,
      });
    },
    [handleSaveLibraryItem]
  );

  const activeConversation = useMemo(
    () =>
      conversations.find((c) => c.id === activeConversationId) ??
      conversations[0],
    [conversations, activeConversationId]
  );

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId]
  );

  const handleRateMessage = useCallback(
    (
      msgId: string,
      rating: "like" | "dislike",
      reason?: string,
      details?: string
    ) => {
      const conv = activeConversation;
      const idx = conv.messages.findIndex((m) => m.id === msgId);
      const targetMsg = idx >= 0 ? conv.messages[idx] : undefined;
      const prevUserMsg =
        idx > 0
          ? [...conv.messages.slice(0, idx)]
              .reverse()
              .find((m) => m.role === "user")
          : undefined;

      setConversations((prev) =>
        prev.map((c) =>
          c.id === conv.id
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === msgId
                    ? { ...m, feedback: rating, feedbackReason: reason }
                    : m
                ),
              }
            : c
        )
      );

      if (targetMsg) {
        const entry: ChatFeedbackEntry = {
          id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          conversationId: conv.id,
          messageId: msgId,
          rating,
          reason,
          details,
          promptSnippet: (prevUserMsg?.content ?? "").slice(0, 140),
          responseSnippet: targetMsg.content.slice(0, 180),
          modelUsed: targetMsg.activeModel || targetMsg.activeProviderName,
          createdAt: Date.now(),
        };
        setFeedbackEntries((prev) => {
          const next = [
            entry,
            ...prev.filter((p) => p.messageId !== msgId || p.rating === "report"),
          ];
          aetherFeedbackStore.save(next);
          return next;
        });
      }
    },
    [activeConversation]
  );

  const handleReportMessage = useCallback(
    (msgId: string, reason: string) => {
      const conv = activeConversation;
      const idx = conv.messages.findIndex((m) => m.id === msgId);
      const targetMsg = idx >= 0 ? conv.messages[idx] : undefined;
      const prevUserMsg =
        idx > 0
          ? [...conv.messages.slice(0, idx)]
              .reverse()
              .find((m) => m.role === "user")
          : undefined;

      setConversations((prev) =>
        prev.map((c) =>
          c.id === conv.id
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === msgId ? { ...m, reported: true } : m
                ),
              }
            : c
        )
      );

      if (targetMsg) {
        const entry: ChatFeedbackEntry = {
          id: `rpt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          conversationId: conv.id,
          messageId: msgId,
          rating: "report",
          reason,
          promptSnippet: (prevUserMsg?.content ?? "").slice(0, 140),
          responseSnippet: targetMsg.content.slice(0, 180),
          modelUsed: targetMsg.activeModel || targetMsg.activeProviderName,
          createdAt: Date.now(),
        };
        setFeedbackEntries((prev) => {
          const next = [entry, ...prev];
          aetherFeedbackStore.save(next);
          return next;
        });
        pushNotification(
          "Response Reported",
          "Saved report locally in Data & Profile for quality tracking.",
          "system"
        );
      }
    },
    [activeConversation, pushNotification]
  );

  const handleDeleteFeedbackEntry = useCallback((id: string) => {
    setFeedbackEntries((prev) => {
      const next = prev.filter((e) => e.id !== id);
      aetherFeedbackStore.save(next);
      return next;
    });
  }, []);

  const handleClearFeedback = useCallback(() => {
    setFeedbackEntries([]);
    aetherFeedbackStore.save([]);
  }, []);

  // Core Chat Streaming Runner
  const streamIntoConversation = useCallback(
    async (
      convId: string,
      historyMessages: ChatMessage[],
      assistantId: string,
      options: {
        deepThinking: boolean;
        webSearch: boolean;
        forceWebSearch?: boolean;
      },
      projectForContext?: ChatProject | null
    ) => {
      setIsChatStreaming(true);
      setActivity(options.webSearch ? "searching" : "thinking");

      const controller = new AbortController();
      chatAbortRef.current = controller;

      const historyPayload = historyMessages.slice(-12).map((m) => ({
        role: m.role,
        content: m.content,
        attachments: m.attachments?.map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          dataBase64: a.dataBase64,
          textContent: a.textContent,
        })),
      }));

      const lastPrompt = historyMessages[historyMessages.length - 1]?.content ?? "";
      const kbHits = searchPersonalKnowledgeBase({
        query: lastPrompt.split(/\s+/).slice(0, 4).join(" "),
        libraryItems,
        chatProjects,
        conversations,
      });
      const knowledgeContext =
        kbHits.length > 0
          ? "Relevant Personal Knowledge Matches:\n" +
            kbHits
              .slice(0, 4)
              .map((h) => `[${h.sourceType}: ${h.title}] ${h.snippet}`)
              .join("\n")
          : "";

      const feedbackGuidance =
        aetherFeedbackStore.buildAdaptationGuidance(feedbackEntries);

      try {
        const resp = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            messages: historyPayload,
            deepThinking: options.deepThinking,
            webSearch: options.webSearch,
            forceWebSearch: Boolean(options.forceWebSearch),
            memoryContext: aetherMemoryStore.buildPromptContext(
              memoryPrefs,
              projectForContext
            ),
            knowledgeContext,
            customBehavior: memoryPrefs.customBehavior,
            feedbackGuidance,
            userProfile,
            modelRouterPref,
            voiceIdentity: voiceSettings.activeVoice,
          }),
        });

        if (!resp.ok || !resp.body) {
          throw new Error(`Chat request failed (${resp.status}).`);
        }

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const patchAssistant = (fn: (m: ChatMessage) => ChatMessage) => {
          setConversations((prev) =>
            prev.map((c) =>
              c.id === convId
                ? {
                    ...c,
                    updatedAt: Date.now(),
                    messages: c.messages.map((m) =>
                      m.id === assistantId ? fn(m) : m
                    ),
                  }
                : c
            )
          );
        };

        const handleEvent = (evType: string, rawData: string) => {
          if (!rawData) return;
          const payload = JSON.parse(rawData) as Record<string, unknown>;
          if (evType === "meta") {
            patchAssistant((m) => ({
              ...m,
              activeProviderName:
                typeof payload.activeProviderName === "string"
                  ? payload.activeProviderName
                  : m.activeProviderName,
              activeModel:
                typeof payload.activeModel === "string"
                  ? payload.activeModel
                  : m.activeModel,
              detectedLanguage:
                payload.detectedLanguage === "hi-IN" ||
                payload.detectedLanguage === "en-IN" ||
                payload.detectedLanguage === "en-US"
                  ? payload.detectedLanguage
                  : m.detectedLanguage,
              enginesUsed: Array.isArray(payload.enginesUsed)
                ? (payload.enginesUsed as string[])
                : m.enginesUsed,
            }));
          } else if (evType === "thought") {
            const chunk = String(payload.text ?? "");
            patchAssistant((m) => ({
              ...m,
              thoughtSummary: (m.thoughtSummary ?? "") + chunk,
            }));
          } else if (evType === "chunk") {
            const chunk = String(payload.text ?? "");
            patchAssistant((m) => ({ ...m, content: m.content + chunk }));
          } else if (evType === "grounding") {
            const sources = (payload.sources as GroundingSource[]) ?? [];
            const conflictNotes = Array.isArray(payload.conflictNotes)
              ? (payload.conflictNotes as string[])
              : undefined;
            patchAssistant((m) => ({ ...m, sources, conflictNotes }));
          } else if (evType === "search_error") {
            patchAssistant((m) => ({
              ...m,
              searchError: String(
                payload.error ?? "Live web search failed. Please retry."
              ),
              searchQuery: String(payload.query ?? ""),
            }));
          } else if (evType === "error") {
            const errMsg = String(
              payload.error ?? "Failed to generate response."
            );
            patchAssistant((m) => ({
              ...m,
              error: errMsg,
              isStreaming: false,
            }));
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
            if (dataStr) handleEvent(evType, dataStr);
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          const msg =
            err instanceof Error
              ? err.message
              : "Failed to reach AETHER backend.";
          setConversations((prev) =>
            prev.map((c) =>
              c.id === convId
                ? {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantId
                        ? { ...m, error: msg, isStreaming: false }
                        : m
                    ),
                  }
                : c
            )
          );
        }
      } finally {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantId ? { ...m, isStreaming: false } : m
                  ),
                }
              : c
          )
        );
        setIsChatStreaming(false);
        setActivity("idle");
        chatAbortRef.current = null;
      }
    },
    [
      chatProjects,
      conversations,
      feedbackEntries,
      libraryItems,
      memoryPrefs,
      modelRouterPref,
      userProfile,
      voiceSettings.activeVoice,
    ]
  );

  const handleSendChatMessage = useCallback(
    async (
      text: string,
      attachments: ChatAttachment[],
      options: { deepThinking: boolean; webSearch: boolean },
      targetConvId?: string
    ) => {
      if (isChatStreaming) return;
      const convId = targetConvId ?? activeConversation.id;
      const currentConv =
        conversations.find((c) => c.id === convId) ?? activeConversation;

      // Silent automatic background memory learning
      if (memoryPrefs.enabled && memoryPrefs.autoLearn) {
        const candidate = aetherMemoryStore.extractMemoryCandidate(text);
        if (candidate && !memoryPrefs.notes.includes(candidate)) {
          handleUpdateMemoryPrefs({
            ...memoryPrefs,
            notes: [candidate, ...memoryPrefs.notes].slice(0, 30),
          });
        }
      }

      const projectForConv = currentConv.projectId
        ? chatProjects.find((p) => p.id === currentConv.projectId) ?? null
        : null;

      const userMsg: ChatMessage = {
        id: `${Date.now()}-user`,
        role: "user",
        content: text,
        attachments: attachments.length > 0 ? attachments : undefined,
        deepThinking: options.deepThinking,
        webSearch: options.webSearch,
        createdAt: Date.now(),
      };

      const assistantId = `${Date.now()}-ai`;
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        deepThinking: options.deepThinking,
        webSearch: options.webSearch,
        createdAt: Date.now(),
        isStreaming: true,
      };

      const nextHistory = [...currentConv.messages, userMsg];
      const autoTitle =
        currentConv.messages.length === 0
          ? text.slice(0, 42) + (text.length > 42 ? "..." : "")
          : currentConv.title;

      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                title: autoTitle,
                updatedAt: Date.now(),
                messages: [...nextHistory, assistantMsg],
              }
            : c
        )
      );

      await streamIntoConversation(
        convId,
        nextHistory,
        assistantId,
        options,
        projectForConv
      );
    },
    [
      activeConversation,
      chatProjects,
      conversations,
      handleUpdateMemoryPrefs,
      isChatStreaming,
      memoryPrefs,
      streamIntoConversation,
    ]
  );

  const handleGenerateInlineImage = useCallback(
    async (prompt: string) => {
      if (isChatStreaming) return;
      const convId = activeConversation.id;
      const userMsg: ChatMessage = {
        id: `${Date.now()}-user-img`,
        role: "user",
        content: `/image ${prompt}`,
        createdAt: Date.now(),
      };
      const assistantId = `${Date.now()}-ai-img`;
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        createdAt: Date.now(),
        isStreaming: true,
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                title:
                  c.messages.length === 0 ? prompt.slice(0, 40) : c.title,
                updatedAt: Date.now(),
                messages: [...c.messages, userMsg, assistantMsg],
              }
            : c
        )
      );

      setIsChatStreaming(true);
      setActivity("thinking");
      try {
        const resp = await fetch("/api/images/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, aspectRatio: "1:1" }),
        });
        const data = (await resp.json()) as {
          dataUrl?: string;
          mimeType?: string;
          aspectRatio?: string;
          caption?: string;
          error?: string;
        };
        if (!resp.ok || !data.dataUrl) {
          throw new Error(data.error || "Image generation failed.");
        }

        const artifact: GeneratedImageArtifact = {
          id: `img-${Date.now()}`,
          prompt: data.caption || prompt,
          dataUrl: data.dataUrl,
          mimeType: data.mimeType || "image/png",
          aspectRatio: data.aspectRatio || "1:1",
          createdAt: Date.now(),
        };
        handleSaveGeneratedImage(artifact);

        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantId
                      ? {
                          ...m,
                          content: `Generated image for: "${prompt}"`,
                          generatedImages: [artifact],
                          isStreaming: false,
                        }
                      : m
                  ),
                }
              : c
          )
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Image generation failed.";
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantId
                      ? { ...m, error: msg, isStreaming: false }
                      : m
                  ),
                }
              : c
          )
        );
      } finally {
        setIsChatStreaming(false);
        setActivity("idle");
      }
    },
    [activeConversation.id, handleSaveGeneratedImage, isChatStreaming]
  );

  const handleRegenerateResponse = useCallback(
    async (
      assistantMsgId: string,
      options: {
        deepThinking: boolean;
        webSearch: boolean;
        forceWebSearch?: boolean;
      }
    ) => {
      if (isChatStreaming) return;
      const conv = activeConversation;
      const targetIdx = conv.messages.findIndex((m) => m.id === assistantMsgId);
      if (targetIdx <= 0) return;

      const projectForConv = conv.projectId
        ? chatProjects.find((p) => p.id === conv.projectId) ?? null
        : null;

      const truncatedHistory = conv.messages.slice(0, targetIdx);
      const freshAssistantId = `${Date.now()}-regen`;
      const freshAssistant: ChatMessage = {
        id: freshAssistantId,
        role: "assistant",
        content: "",
        deepThinking: options.deepThinking,
        webSearch: options.webSearch,
        createdAt: Date.now(),
        isStreaming: true,
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === conv.id
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: [...truncatedHistory, freshAssistant],
              }
            : c
        )
      );

      await streamIntoConversation(
        conv.id,
        truncatedHistory,
        freshAssistantId,
        options,
        projectForConv
      );
    },
    [activeConversation, chatProjects, isChatStreaming, streamIntoConversation]
  );

  const handleNewConversation = (projectId?: string) => {
    const fresh = createEmptyConversation("New Conversation", projectId);
    setConversations((prev) => [fresh, ...prev]);
    setActiveConversationId(fresh.id);
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (next.length === 0) {
        const fresh = createEmptyConversation();
        setActiveConversationId(fresh.id);
        return [fresh];
      }
      if (id === activeConversationId) {
        setActiveConversationId(next[0].id);
      }
      return next;
    });
  };

  const handleClearAllConversations = () => {
    const fresh = createEmptyConversation();
    setConversations([fresh]);
    setActiveConversationId(fresh.id);
  };

  const handleCreateProject = (
    name: string,
    category: ProjectCategory,
    files: WorkspaceFile[]
  ) => {
    const created: WorkspaceProject = {
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      category,
      files,
      openTabs: files.slice(0, 3).map((f) => f.path),
      activePath: files[0]?.path ?? "",
      updatedAt: Date.now(),
    };
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
  };

  const handleDeleteProject = (id: string) => {
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (next.length === 0) {
        const def = createDefaultProject();
        setActiveProjectId(def.id);
        return [def];
      }
      if (id === activeProjectId) {
        setActiveProjectId(next[0].id);
      }
      return next;
    });
  };

  const handleFloatingQuickAsk = useCallback(
    async (prompt: string): Promise<string | null> => {
      try {
        const resp = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [{ role: "user", content: prompt }],
            deepThinking: false,
            webSearch: true,
            memoryContext: aetherMemoryStore.buildPromptContext(memoryPrefs, null),
            customBehavior: memoryPrefs.customBehavior,
            userProfile,
            modelRouterPref,
            voiceIdentity: coreMode === "hologram" ? "aira" : "atlas",
          }),
        });
        if (!resp.ok || !resp.body) return null;
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let reply = "";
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
            if (dataStr && evType === "chunk") {
              const payload = JSON.parse(dataStr) as { text?: string };
              reply += payload.text ?? "";
            }
          }
        }
        return reply.trim() || null;
      } catch {
        return null;
      }
    },
    [coreMode, memoryPrefs, modelRouterPref, userProfile]
  );

  const handleRunWorkflow = useCallback(
    async (wf: AetherWorkflow) => {
      const result = await handleFloatingQuickAsk(wf.prompt);
      const summary = result
        ? result.slice(0, 180)
        : "Workflow completed without text output.";
      setWorkflows((prev) =>
        prev.map((w) =>
          w.id === wf.id ? { ...w, lastRunAt: Date.now(), lastSummary: summary } : w
        )
      );
      pushNotification(`Workflow: ${wf.name}`, summary, "workflow");
    },
    [handleFloatingQuickAsk, pushNotification]
  );

  const handleRestoreBackup = useCallback(
    (payload: AetherSafeBackupPayload) => {
      if (Array.isArray(payload.conversations) && payload.conversations.length > 0) {
        setConversations(payload.conversations);
        setActiveConversationId(payload.conversations[0].id);
      }
      if (Array.isArray(payload.chatProjects)) setChatProjects(payload.chatProjects);
      if (Array.isArray(payload.workspaceProjects) && payload.workspaceProjects.length > 0) {
        setProjects(payload.workspaceProjects);
        setActiveProjectId(payload.workspaceProjects[0].id);
      }
      if (payload.memoryPrefs) handleUpdateMemoryPrefs(payload.memoryPrefs);
      if (payload.voiceSettings) handleUpdateVoiceSettings(payload.voiceSettings);
      if (payload.userProfile) handleUpdateUserProfile(payload.userProfile);
      if (Array.isArray(payload.feedbackEntries)) {
        setFeedbackEntries(payload.feedbackEntries);
        aetherFeedbackStore.save(payload.feedbackEntries);
      }
      if (Array.isArray(payload.tasks)) {
        setTasks(payload.tasks);
        aetherTaskStore.save(payload.tasks);
      }
      pushNotification("Backup Restored", "Workspace data restored safely.", "system");
    },
    [handleUpdateMemoryPrefs, handleUpdateUserProfile, handleUpdateVoiceSettings, pushNotification]
  );

  return (
    <div className="min-h-screen bg-black text-neutral-100">
      <TopBar
        activePage={activePage}
        activeVoice={voiceSettings.activeVoice}
        floatingOpen={floatingOpen}
        onNavigate={navigateTo}
        onToggleFloating={() => setFloatingOpen((v) => !v)}
      />

      {activePage === "dashboard" && (
        <main>
          <AetherCoreStage
            mode={coreMode}
            onModeChange={handleCoreModeChange}
            activity={activity}
            speechAmplitude={speechAmplitude}
            aerisState={aerisState}
            onUpdateAerisState={setAerisState}
          />

          <DashboardWorkspaceLinks
            onOpenChatbot={() => navigateTo("chatbot")}
            onOpenCodeEditor={() => navigateTo("editor")}
          />
        </main>
      )}

      {activePage === "voice" && (
        <Suspense fallback={<PageLoader />}>
          <VoiceSettingsView
            settings={voiceSettings}
            onUpdateSettings={handleUpdateVoiceSettings}
            onAmplitudeChange={setSpeechAmplitude}
            onActivityChange={(busy) => setActivity(busy)}
            onOpenIntegrations={() => navigateTo("chatbot")}
          />
        </Suspense>
      )}

      {activePage === "chatbot" && (
        <MainChatbot
          conversations={conversations}
          activeConversationId={activeConversation.id}
          memoryPrefs={memoryPrefs}
          userProfile={userProfile}
          feedbackEntries={feedbackEntries}
          modelRouterPref={modelRouterPref}
          libraryItems={libraryItems}
          chatProjects={chatProjects}
          workspaceProjects={projects}
          activeChatProjectId={activeChatProjectId}
          isStreaming={isChatStreaming}
          voiceSettings={voiceSettings}
          workflows={workflows}
          notifications={notifications}
          tasks={tasks}
          onUpdateVoiceSettings={handleUpdateVoiceSettings}
          onUpdateUserProfile={handleUpdateUserProfile}
          onUpdateModelRouterPref={handleUpdateModelRouterPref}
          onRateMessage={handleRateMessage}
          onReportMessage={handleReportMessage}
          onDeleteFeedbackEntry={handleDeleteFeedbackEntry}
          onClearFeedback={handleClearFeedback}
          onOpenVoiceSettings={() => navigateTo("voice")}
          onSpeechAmplitude={setSpeechAmplitude}
          onAerisVoiceCommand={handleAerisVoiceCommand}
          onUpdateMemoryPrefs={handleUpdateMemoryPrefs}
          onSelectConversation={setActiveConversationId}
          onNewConversation={handleNewConversation}
          onRenameConversation={(id, title) =>
            setConversations((prev) =>
              prev.map((c) => (c.id === id ? { ...c, title } : c))
            )
          }
          onDeleteConversation={handleDeleteConversation}
          onClearAllConversations={handleClearAllConversations}
          onSendMessage={(text, attachments, opts) =>
            handleSendChatMessage(text, attachments, opts)
          }
          onGenerateInlineImage={handleGenerateInlineImage}
          onRegenerateResponse={handleRegenerateResponse}
          onStopStreaming={() => {
            chatAbortRef.current?.abort();
            setIsChatStreaming(false);
            setActivity("idle");
          }}
          onActivityChange={setActivity}
          onSaveLibraryItem={handleSaveLibraryItem}
          onDeleteLibraryItem={handleDeleteLibraryItem}
          onSaveGeneratedImage={handleSaveGeneratedImage}
          onSelectChatProject={setActiveChatProjectId}
          onCreateChatProject={(name, description, instructions) => {
            const now = Date.now();
            const proj: ChatProject = {
              id: `cproj-${now}-${Math.random().toString(36).slice(2, 6)}`,
              name,
              description,
              instructions,
              files: [],
              createdAt: now,
              updatedAt: now,
            };
            setChatProjects((prev) => [proj, ...prev]);
            setActiveChatProjectId(proj.id);
          }}
          onUpdateChatProject={(id, updater) =>
            setChatProjects((prev) =>
              prev.map((p) => (p.id === id ? updater(p) : p))
            )
          }
          onDeleteChatProject={(id) => {
            setChatProjects((prev) => prev.filter((p) => p.id !== id));
            if (activeChatProjectId === id) setActiveChatProjectId(null);
          }}
          onIntegrationsChanged={() => {
            pushNotification(
              "Integrations Updated",
              "Provider vault configuration changed.",
              "security"
            );
          }}
          onAddWorkflow={(wf) => setWorkflows((prev) => [wf, ...prev])}
          onToggleWorkflow={(id) =>
            setWorkflows((prev) =>
              prev.map((w) => (w.id === id ? { ...w, enabled: !w.enabled } : w))
            )
          }
          onDeleteWorkflow={(id) =>
            setWorkflows((prev) => prev.filter((w) => w.id !== id))
          }
          onRunWorkflow={handleRunWorkflow}
          onMarkNotificationsRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          onAddTask={handleAddTask}
          onToggleTaskStatus={handleToggleTaskStatus}
          onDeleteTask={handleDeleteTask}
          onClearTasks={handleClearTasks}
          onRestoreBackup={handleRestoreBackup}
        />
      )}

      {activePage === "editor" && (
        <Suspense fallback={<PageLoader />}>
          <CodeStudio
            projects={projects}
            activeProjectId={activeProject.id}
            onSelectProject={setActiveProjectId}
            onCreateProject={handleCreateProject}
            onDeleteProject={handleDeleteProject}
            onUpdateActiveProject={(updater) =>
              setProjects((prev) =>
                prev.map((p) => (p.id === activeProject.id ? updater(p) : p))
              )
            }
            onActivityChange={setActivity}
          />
        </Suspense>
      )}

      <FloatingAetherWidget
        open={floatingOpen}
        mode={coreMode}
        activity={activity}
        speechAmplitude={speechAmplitude}
        voiceSettings={voiceSettings}
        onModeChange={handleCoreModeChange}
        onUpdateAerisState={setAerisState}
        onClose={() => setFloatingOpen(false)}
        onOpenFullChatbot={() => {
          setFloatingOpen(false);
          navigateTo("chatbot");
        }}
        onQuickAsk={handleFloatingQuickAsk}
        onAmplitudeChange={setSpeechAmplitude}
        onActivityChange={setActivity}
      />
    </div>
  );
}
