import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Plus,
  Camera,
  Image as ImageIcon,
  FileUp,
  Brain,
  Mic,
  MicOff,
  Send,
  Square,
  Copy,
  Check,
  Volume2,
  VolumeX,
  Share2,
  X,
  ChevronDown,
  ChevronUp,
  Trash2,
  FileText,
  ExternalLink,
  Loader2,
  MessageSquarePlus,
  Search,
  Pencil,
  RotateCw,
  PanelLeft,
  ShieldCheck,
  Sparkles,
  FolderKanban,
  Library,
  Plug,
  MessageSquare,
  AudioLines,
  Wand2,
  Pause,
  Play,
  Monitor,
  Boxes,
  Sliders,
  ThumbsUp,
  ThumbsDown,
  Flag,
  Cpu,
  Database,
  AlertTriangle,
} from "lucide-react";
import {
  AetherActivityState,
  AetherMemoryPreferences,
  AetherNotificationItem,
  AetherWorkflow,
  AiChatProviderId,
  ChatAttachment,
  ChatConversation,
  ChatFeedbackEntry,
  ChatMessage,
  ChatProject,
  ChatbotWorkspaceTab,
  GeneratedImageArtifact,
  LibraryItem,
  ModelRouterPreference,
  RoutedModelCandidate,
  TaskManagerItem,
  UserProfileState,
  VoiceSettingsState,
  WorkspaceProject,
} from "../types/aether";
import { AetherSafeBackupPayload } from "../architecture/aetherCapabilities";
import { getActiveVoiceProfile } from "../utils/voiceProfiles";
import { VoicePlaybackStatus, voiceAudioController } from "../utils/voicePlayer";
import {
  AerisCommandType,
  parseAerisVoiceCommand,
} from "../utils/aerisVoiceCommands";
import { CameraCaptureModal } from "./CameraCaptureModal";
import { ShareMessageModal } from "./ShareMessageModal";
import { MemorySettingsModal } from "./MemorySettingsModal";

const ImagesStudio = lazy(() =>
  import("./ImagesStudio").then((m) => ({ default: m.ImagesStudio }))
);
const LibraryView = lazy(() =>
  import("./LibraryView").then((m) => ({ default: m.LibraryView }))
);
const ProjectsView = lazy(() =>
  import("./ProjectsView").then((m) => ({ default: m.ProjectsView }))
);
const ModelsRouterView = lazy(() =>
  import("./ModelsRouterView").then((m) => ({ default: m.ModelsRouterView }))
);
const IntegrationsView = lazy(() =>
  import("./IntegrationsView").then((m) => ({ default: m.IntegrationsView }))
);
const DataControlCenterView = lazy(() =>
  import("./DataControlCenterView").then((m) => ({
    default: m.DataControlCenterView,
  }))
);
const WorkspaceHubView = lazy(() =>
  import("./WorkspaceHubView").then((m) => ({ default: m.WorkspaceHubView }))
);

interface MainChatbotProps {
  conversations: ChatConversation[];
  activeConversationId: string;
  memoryPrefs: AetherMemoryPreferences;
  userProfile: UserProfileState;
  feedbackEntries: ChatFeedbackEntry[];
  modelRouterPref: ModelRouterPreference;
  libraryItems: LibraryItem[];
  chatProjects: ChatProject[];
  workspaceProjects: WorkspaceProject[];
  activeChatProjectId: string | null;
  isStreaming: boolean;
  voiceSettings: VoiceSettingsState;
  workflows: AetherWorkflow[];
  notifications: AetherNotificationItem[];
  tasks: TaskManagerItem[];
  onUpdateVoiceSettings: (next: VoiceSettingsState) => void;
  onUpdateUserProfile: (next: UserProfileState) => void;
  onUpdateModelRouterPref: (next: ModelRouterPreference) => void;
  onRateMessage: (
    msgId: string,
    rating: "like" | "dislike",
    reason?: string,
    details?: string
  ) => void;
  onReportMessage: (msgId: string, reason: string) => void;
  onDeleteFeedbackEntry: (id: string) => void;
  onClearFeedback: () => void;
  onOpenVoiceSettings: () => void;
  onSpeechAmplitude: (amp: number) => void;
  onAerisVoiceCommand?: (cmd: AerisCommandType) => void;
  onUpdateMemoryPrefs: (prefs: AetherMemoryPreferences) => void;
  onSelectConversation: (id: string) => void;
  onNewConversation: (projectId?: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string) => void;
  onClearAllConversations: () => void;
  onSendMessage: (
    text: string,
    attachments: ChatAttachment[],
    options: { deepThinking: boolean; webSearch: boolean }
  ) => Promise<void> | void;
  onGenerateInlineImage: (prompt: string) => Promise<void>;
  onRegenerateResponse: (
    assistantMsgId: string,
    options: { deepThinking: boolean; webSearch: boolean; forceWebSearch?: boolean }
  ) => void;
  onStopStreaming: () => void;
  onActivityChange: (state: AetherActivityState) => void;
  onSaveLibraryItem: (item: LibraryItem) => void;
  onDeleteLibraryItem: (id: string) => void;
  onSaveGeneratedImage: (artifact: GeneratedImageArtifact) => void;
  onSelectChatProject: (id: string | null) => void;
  onCreateChatProject: (name: string, description: string, instructions: string) => void;
  onUpdateChatProject: (id: string, updater: (p: ChatProject) => ChatProject) => void;
  onDeleteChatProject: (id: string) => void;
  onIntegrationsChanged: () => void;
  onAddWorkflow: (wf: AetherWorkflow) => void;
  onToggleWorkflow: (id: string) => void;
  onDeleteWorkflow: (id: string) => void;
  onRunWorkflow: (wf: AetherWorkflow) => Promise<void>;
  onMarkNotificationsRead: () => void;
  onAddTask: (task: TaskManagerItem) => void;
  onToggleTaskStatus: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onClearTasks: () => void;
  onRestoreBackup: (payload: AetherSafeBackupPayload) => void;
}

interface SpeechRecognitionResultItem {
  isFinal?: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { resultIndex?: number; results: ArrayLike<SpeechRecognitionResultItem> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const DISLIKE_REASONS = [
  "Too long",
  "Inaccurate",
  "Code error",
  "Off-topic",
];

const TabLoader = () => (
  <div className="flex flex-1 items-center justify-center bg-black text-xs text-neutral-400">
    <Loader2 className="mr-2 h-4 w-4 animate-spin text-white" />
    <span>Loading module...</span>
  </div>
);

export const MainChatbot: React.FC<MainChatbotProps> = ({
  conversations,
  activeConversationId,
  memoryPrefs,
  userProfile,
  feedbackEntries,
  modelRouterPref,
  libraryItems,
  chatProjects,
  workspaceProjects,
  activeChatProjectId,
  isStreaming,
  voiceSettings,
  workflows,
  notifications,
  tasks,
  onUpdateVoiceSettings,
  onUpdateUserProfile,
  onUpdateModelRouterPref,
  onRateMessage,
  onReportMessage,
  onDeleteFeedbackEntry,
  onClearFeedback,
  onOpenVoiceSettings,
  onSpeechAmplitude,
  onAerisVoiceCommand,
  onUpdateMemoryPrefs,
  onSelectConversation,
  onNewConversation,
  onRenameConversation,
  onDeleteConversation,
  onClearAllConversations,
  onSendMessage,
  onGenerateInlineImage,
  onRegenerateResponse,
  onStopStreaming,
  onActivityChange,
  onSaveLibraryItem,
  onDeleteLibraryItem,
  onSaveGeneratedImage,
  onSelectChatProject,
  onCreateChatProject,
  onUpdateChatProject,
  onDeleteChatProject,
  onIntegrationsChanged,
  onAddWorkflow,
  onToggleWorkflow,
  onDeleteWorkflow,
  onRunWorkflow,
  onMarkNotificationsRead,
  onAddTask,
  onToggleTaskStatus,
  onDeleteTask,
  onClearTasks,
  onRestoreBackup,
}) => {
  const activeConversation = useMemo(
    () =>
      conversations.find((c) => c.id === activeConversationId) ??
      conversations[0],
    [conversations, activeConversationId]
  );
  const messages = activeConversation?.messages ?? [];

  const activeProject = useMemo(
    () =>
      chatProjects.find((p) => p.id === activeConversation?.projectId) ?? null,
    [chatProjects, activeConversation?.projectId]
  );

  const [workspaceTab, setWorkspaceTab] = useState<ChatbotWorkspaceTab>("chat");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState("");
  const [renamingConvId, setRenamingConvId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [memoryOpen, setMemoryOpen] = useState(false);

  const [routedModels, setRoutedModels] = useState<RoutedModelCandidate[]>([]);
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [plusOpen, setPlusOpen] = useState(false);
  const [deepThinking, setDeepThinking] = useState(false);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<{
    text: string;
    roleLabel: string;
  } | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedCodeKey, setCopiedCodeKey] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingTtsId, setLoadingTtsId] = useState<string | null>(null);
  const [playbackStatus, setPlaybackStatus] = useState<VoicePlaybackStatus>("idle");
  const [expandedThoughts, setExpandedThoughts] = useState<Record<string, boolean>>({});

  // Dislike / Feedback detail form
  const [dislikeTargetId, setDislikeTargetId] = useState<string | null>(null);
  const [dislikeReason, setDislikeReason] = useState<string>("Inaccurate");
  const [dislikeDetails, setDislikeDetails] = useState<string>("");

  // Concurrent-Safe Voice Capture & Conversational Loop
  const [recording, setRecording] = useState(false);
  const [micPaused, setMicPaused] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [voiceConversationMode, setVoiceConversationMode] = useState(false);
  const [voiceBanner, setVoiceBanner] = useState<string | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const plusMenuRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const isStartingMicRef = useRef(false);
  const finalizedIndexRef = useRef(0);
  const voiceLoopRef = useRef(false);
  const lastSpokenAssistantIdRef = useRef<string | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  voiceLoopRef.current = voiceConversationMode;

  const refreshRoutedModels = async () => {
    try {
      const resp = await fetch("/api/models/router");
      if (resp.ok) {
        const d = (await resp.json()) as { models?: RoutedModelCandidate[] };
        setRoutedModels(d.models ?? []);
      }
    } catch {
      // Ignore network hiccup
    }
  };

  useEffect(() => {
    void refreshRoutedModels();
  }, [workspaceTab]);

  useEffect(() => {
    if (scrollRef.current && workspaceTab === "chat") {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, activeConversationId, workspaceTab]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        plusMenuRef.current &&
        !plusMenuRef.current.contains(e.target as Node)
      ) {
        setPlusOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const stopVoicePlayback = () => {
    voiceAudioController.stop(false);
    setSpeakingId(null);
    setLoadingTtsId(null);
    setPlaybackStatus("idle");
    onSpeechAmplitude(0);
    if (!isStreaming && !recording) {
      onActivityChange("idle");
    }
  };

  const stopActiveMicEngine = () => {
    isStartingMicRef.current = false;
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Ignore stop race
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore stop race
      }
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) track.stop();
      mediaStreamRef.current = null;
    }
    setRecording(false);
    setMicPaused(false);
    setInterimTranscript("");
    setVoiceBanner(null);
  };

  useEffect(() => {
    return () => {
      voiceLoopRef.current = false;
      stopActiveMicEngine();
      stopVoicePlayback();
    };
  }, []);

  // Automatically speak completed AI replies when Voice Conversation Mode or Auto-Speak is active
  useEffect(() => {
    if ((!voiceConversationMode && !voiceSettings.autoSpeakReplies) || isStreaming) {
      return;
    }
    const last = messages[messages.length - 1];
    if (
      last &&
      last.role === "assistant" &&
      !last.isStreaming &&
      last.content.trim() &&
      lastSpokenAssistantIdRef.current !== last.id
    ) {
      lastSpokenAssistantIdRef.current = last.id;
      void playSpeechForMessage(last, () => {
        if (voiceLoopRef.current) {
          startSingleVoiceTurn(true);
        }
      });
    }
  }, [voiceConversationMode, voiceSettings.autoSpeakReplies, isStreaming, messages]);

  const filteredConversations = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [conversations, historyQuery]);

  const generatedGallery = useMemo<GeneratedImageArtifact[]>(
    () =>
      libraryItems
        .filter((i) => i.source === "generated-image" && i.dataUrl)
        .map((i) => ({
          id: i.id,
          prompt: i.prompt || i.name,
          dataUrl: i.dataUrl!,
          mimeType: i.mimeType,
          aspectRatio: "1:1",
          createdAt: i.createdAt,
        })),
    [libraryItems]
  );

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const playSpeechForMessage = async (
    msg: ChatMessage,
    onDoneCallback?: () => void
  ) => {
    stopVoicePlayback();
    const speakText = msg.content.trim();
    if (!speakText) {
      onDoneCallback?.();
      return;
    }

    const profile = getActiveVoiceProfile(voiceSettings, msg.voiceIdentity);
    setLoadingTtsId(msg.id);
    onActivityChange("speaking");

    await voiceAudioController.play({
      text: speakText,
      profile,
      provider: voiceSettings.provider,
      muted: voiceSettings.muted,
      onStatusChange: (status) => {
        setPlaybackStatus(status);
        if (status === "playing") {
          setLoadingTtsId(null);
          setSpeakingId(msg.id);
        } else if (status === "paused") {
          setLoadingTtsId(null);
          setSpeakingId(msg.id);
        } else if (status === "idle") {
          setLoadingTtsId(null);
          setSpeakingId(null);
        }
      },
      onAmplitude: onSpeechAmplitude,
      onError: (errMsg) => {
        setVoiceBanner(errMsg);
        setTimeout(() => setVoiceBanner(null), 3200);
      },
      onDone: () => {
        setSpeakingId(null);
        setLoadingTtsId(null);
        setPlaybackStatus("idle");
        onSpeechAmplitude(0);
        if (!isStreaming) onActivityChange("idle");
        onDoneCallback?.();
      },
    });
  };

  const handleToggleVoicePlayback = async (msg: ChatMessage) => {
    if (speakingId === msg.id || loadingTtsId === msg.id) {
      stopVoicePlayback();
      return;
    }
    await playSpeechForMessage(msg);
  };

  const handleCaptureScreen = async () => {
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        setVoiceBanner("Screen capture is not supported in this browser.");
        setTimeout(() => setVoiceBanner(null), 2800);
        return;
      }
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const video = document.createElement("video");
      video.srcObject = stream;
      await video.play();

      const canvas = document.createElement("canvas");
      canvas.width = Math.min(1600, video.videoWidth || 1280);
      canvas.height = Math.round(
        (canvas.width / Math.max(1, video.videoWidth || 1280)) *
          (video.videoHeight || 720)
      );
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
      for (const track of stream.getTracks()) track.stop();

      const dataUrl = canvas.toDataURL("image/png");
      const attId = `scr-${Date.now()}`;
      setAttachments((prev) => [
        ...prev,
        {
          id: attId,
          name: `screen-${new Date().toLocaleTimeString()}.png`,
          mimeType: "image/png",
          kind: "image",
          previewUrl: dataUrl,
          dataBase64: dataUrl.split(",")[1] ?? "",
          sizeBytes: Math.round((dataUrl.length * 3) / 4),
        },
      ]);
      onSaveLibraryItem({
        id: `lib-${attId}`,
        name: `Screen Capture (${new Date().toLocaleTimeString()})`,
        kind: "image",
        mimeType: "image/png",
        sizeBytes: Math.round((dataUrl.length * 3) / 4),
        dataUrl,
        source: "screen",
        createdAt: Date.now(),
      });
      setWorkspaceTab("chat");
    } catch {
      // Cancelled screen picker
    }
  };

  const handleShare = async (msg: ChatMessage) => {
    const roleLabel = msg.role === "user" ? "User" : "AETHER";
    if (navigator.share) {
      try {
        await navigator.share({
          title: `AETHER – ${roleLabel}`,
          text: msg.content,
        });
        return;
      } catch {
        // Fallback to modal
      }
    }
    setShareTarget({ text: msg.content, roleLabel });
  };

  const handlePhotoFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    const next: ChatAttachment[] = [];
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith("image/")) continue;
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ""));
        reader.readAsDataURL(file);
      });
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      next.push({
        id,
        name: file.name,
        mimeType: file.type,
        kind: "image",
        previewUrl: dataUrl,
        dataBase64: dataUrl.split(",")[1] ?? "",
        sizeBytes: file.size,
      });
      onSaveLibraryItem({
        id: `lib-${id}`,
        name: file.name,
        kind: "image",
        mimeType: file.type,
        sizeBytes: file.size,
        dataUrl,
        source: "upload",
        createdAt: Date.now(),
      });
    }
    setAttachments((prev) => [...prev, ...next]);
  };

  const handleGenericFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    const next: ChatAttachment[] = [];
    for (const file of Array.from(fileList)) {
      if (file.type.startsWith("image/")) {
        await handlePhotoFiles({
          0: file,
          length: 1,
          item: () => file,
        } as unknown as FileList);
        continue;
      }
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      if (file.type === "application/pdf") {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ""));
          reader.readAsDataURL(file);
        });
        next.push({
          id,
          name: file.name,
          mimeType: "application/pdf",
          kind: "file",
          dataBase64: dataUrl.split(",")[1] ?? "",
          sizeBytes: file.size,
        });
        onSaveLibraryItem({
          id: `lib-${id}`,
          name: file.name,
          kind: "document",
          mimeType: "application/pdf",
          sizeBytes: file.size,
          dataUrl,
          source: "upload",
          createdAt: Date.now(),
        });
      } else {
        const textContent = await file.text();
        next.push({
          id,
          name: file.name,
          mimeType: file.type || "text/plain",
          kind: "file",
          textContent,
          sizeBytes: file.size,
        });
        onSaveLibraryItem({
          id: `lib-${id}`,
          name: file.name,
          kind: "document",
          mimeType: file.type || "text/plain",
          sizeBytes: file.size,
          textContent: textContent.slice(0, 120000),
          source: "upload",
          createdAt: Date.now(),
        });
      }
    }
    setAttachments((prev) => [...prev, ...next]);
  };

  const dispatchMessage = async (textToSend: string, atts: ChatAttachment[]) => {
    const trimmed = textToSend.trim();
    if ((!trimmed && atts.length === 0) || isStreaming) return;

    const aerisCmd = atts.length === 0 ? parseAerisVoiceCommand(trimmed) : null;
    if (aerisCmd && trimmed.split(/\s+/).length <= 5 && onAerisVoiceCommand) {
      onAerisVoiceCommand(aerisCmd);
      setVoiceBanner(`AERIS: Executed "${aerisCmd.replace(/_/g, " ")}"`);
      setTimeout(() => setVoiceBanner(null), 2400);
      return;
    }

    if (trimmed.toLowerCase().startsWith("/image ") && atts.length === 0) {
      const prompt = trimmed.slice(7).trim();
      if (prompt) {
        await onGenerateInlineImage(prompt);
        return;
      }
    }

    await onSendMessage(
      trimmed || "Analyze the attached content.",
      atts,
      { deepThinking, webSearch: true }
    );
  };

  const startMediaRecorderFallback = (autoSubmitTranscript: boolean) => {
    navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((stream) => {
        mediaStreamRef.current = stream;
        const recorder = new MediaRecorder(stream);
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onstop = async () => {
          for (const t of stream.getTracks()) t.stop();
          mediaStreamRef.current = null;
          const blob = new Blob(chunks, {
            type: recorder.mimeType || "audio/webm",
          });
          setVoiceBanner("Transcribing audio...");
          try {
            const dataUrl = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result ?? ""));
              reader.readAsDataURL(blob);
            });
            const resp = await fetch("/api/transcribe", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                audioBase64: dataUrl.split(",")[1] ?? "",
                mimeType: blob.type || "audio/webm",
              }),
            });
            if (resp.ok) {
              const data = (await resp.json()) as { text?: string };
              const spoken = data.text?.trim() ?? "";
              if (spoken) {
                const aerisCmd = parseAerisVoiceCommand(spoken);
                if (aerisCmd && spoken.split(/\s+/).length <= 5 && onAerisVoiceCommand) {
                  onAerisVoiceCommand(aerisCmd);
                } else if (autoSubmitTranscript) {
                  await dispatchMessage(spoken, []);
                } else {
                  setInput((prev) =>
                    prev ? `${prev.replace(/\s+$/, "")} ${spoken}` : spoken
                  );
                }
              }
            }
          } finally {
            setRecording(false);
            setMicPaused(false);
            setVoiceBanner(null);
            if (!isStreaming) onActivityChange("idle");
          }
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
        setRecording(true);
        setMicPaused(false);
        setVoiceBanner("Recording voice — tap Stop when done");
        onActivityChange("listening");
      })
      .catch(() => {
        setVoiceConversationMode(false);
        setRecording(false);
        setVoiceBanner("Microphone permission unavailable");
        setTimeout(() => setVoiceBanner(null), 2600);
      })
      .finally(() => {
        isStartingMicRef.current = false;
      });
  };

  // Concurrent-typing-safe SpeechRecognition: NEVER overwrites user-typed text!
  const startSingleVoiceTurn = (autoSubmitTranscript: boolean) => {
    if (isStartingMicRef.current) return;
    isStartingMicRef.current = true;
    stopVoicePlayback();
    stopActiveMicEngine();

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.continuous = !autoSubmitTranscript;
        rec.interimResults = true;
        const profLang = voiceSettings.profiles[voiceSettings.activeVoice].language;
        rec.lang = profLang === "auto" ? "en-IN" : profLang;
        finalizedIndexRef.current = 0;
        let autoTurnTranscript = "";

        rec.onresult = (event) => {
          let newFinal = "";
          let interim = "";

          for (let i = finalizedIndexRef.current; i < event.results.length; i++) {
            const resItem = event.results[i];
            const piece = resItem?.[0]?.transcript ?? "";
            if (resItem?.isFinal) {
              newFinal += piece + " ";
              finalizedIndexRef.current = i + 1;
            } else {
              interim += piece;
            }
          }

          const cleanFinal = newFinal.trim();
          const cleanInterim = interim.trim();

          if (autoSubmitTranscript) {
            if (cleanFinal) {
              autoTurnTranscript = `${autoTurnTranscript} ${cleanFinal}`.trim();
            }
            setInterimTranscript(cleanInterim || autoTurnTranscript);
          } else {
            // Functional state append preserves any concurrent manual edits in <textarea>!
            if (cleanFinal) {
              const aerisCmd = parseAerisVoiceCommand(cleanFinal);
              if (aerisCmd && cleanFinal.split(/\s+/).length <= 5 && onAerisVoiceCommand) {
                onAerisVoiceCommand(aerisCmd);
                setVoiceBanner(`AERIS: ${aerisCmd.replace(/_/g, " ")}`);
              } else {
                setInput((prev) =>
                  prev ? `${prev.replace(/\s+$/, "")} ${cleanFinal}` : cleanFinal
                );
              }
            }
            setInterimTranscript(cleanInterim);
          }
        };

        rec.onerror = (ev) => {
          const errCode = ev.error || "";
          if (errCode === "not-allowed" || errCode === "service-not-allowed") {
            stopActiveMicEngine();
            startMediaRecorderFallback(autoSubmitTranscript);
            return;
          }
          setRecording(false);
          setInterimTranscript("");
          setVoiceBanner(null);
          if (!isStreaming) onActivityChange("idle");
        };

        rec.onend = () => {
          recognitionRef.current = null;
          setRecording(false);
          setMicPaused(false);
          setInterimTranscript("");
          setVoiceBanner(null);
          if (!isStreaming) onActivityChange("idle");
          if (autoSubmitTranscript && autoTurnTranscript.trim()) {
            void dispatchMessage(autoTurnTranscript.trim(), []);
          }
        };

        recognitionRef.current = rec;
        rec.start();
        setRecording(true);
        setMicPaused(false);
        setVoiceBanner(
          autoSubmitTranscript
            ? "Voice mode active — speak naturally"
            : "Dictating — you can also type while speaking"
        );
        onActivityChange("listening");
        isStartingMicRef.current = false;
        return;
      } catch {
        // Fallback below
      }
    }

    startMediaRecorderFallback(autoSubmitTranscript);
  };

  const toggleMicrophone = () => {
    if (recording || micPaused) {
      stopActiveMicEngine();
      if (!isStreaming) onActivityChange("idle");
      return;
    }
    startSingleVoiceTurn(voiceConversationMode);
  };

  const pauseOrResumeMic = () => {
    if (micPaused) {
      setMicPaused(false);
      startSingleVoiceTurn(voiceConversationMode);
    } else {
      stopActiveMicEngine();
      setMicPaused(true);
      setVoiceBanner("Dictation paused — tap Resume to continue");
    }
  };

  const toggleVoiceConversation = () => {
    if (voiceConversationMode) {
      setVoiceConversationMode(false);
      stopActiveMicEngine();
      stopVoicePlayback();
    } else {
      setWorkspaceTab("chat");
      setVoiceConversationMode(true);
      startSingleVoiceTurn(true);
    }
  };

  const submitMessage = () => {
    const trimmed = input.trim();
    if ((!trimmed && attachments.length === 0) || isStreaming) return;
    const atts = [...attachments];
    setInput("");
    setInterimTranscript("");
    setAttachments([]);
    setPlusOpen(false);
    void dispatchMessage(trimmed, atts);
  };

  const connectedModelsList = useMemo(
    () => routedModels.filter((m) => m.connected && m.enabled),
    [routedModels]
  );

  return (
    <div className="flex h-[calc(100vh-61px)] w-full overflow-hidden bg-black text-neutral-100">
      {/* Clean Monochrome Sidebar */}
      <aside
        className={`${
          sidebarOpen
            ? "fixed inset-y-0 left-0 z-40 flex w-72 pt-16 md:static md:pt-0"
            : "hidden md:flex md:w-72"
        } flex-col border-r border-neutral-800 bg-[#09090b] shrink-0`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-neutral-800 p-3">
          <button
            type="button"
            onClick={() => {
              setWorkspaceTab("chat");
              onNewConversation(activeChatProjectId ?? undefined);
              setSidebarOpen(false);
            }}
            className="flex flex-1 min-h-[42px] items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-neutral-200 transition-colors cursor-pointer"
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span>New Chat</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="md:hidden min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-neutral-400 hover:bg-neutral-900 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Workspace Section Switcher */}
        <div className="border-b border-neutral-800 p-2 space-y-0.5">
          {(
            [
              { id: "chat", label: "Chat", icon: MessageSquare },
              { id: "images", label: "Images", icon: Wand2 },
              {
                id: "library",
                label: `Library${libraryItems.length ? ` (${libraryItems.length})` : ""}`,
                icon: Library,
              },
              {
                id: "projects",
                label: `Projects${chatProjects.length ? ` (${chatProjects.length})` : ""}`,
                icon: FolderKanban,
              },
              { id: "models", label: "AI Models & Router", icon: Cpu },
              { id: "integrations", label: "Plugins & APIs", icon: Plug },
              { id: "datacenter", label: "Data & Profile", icon: Database },
              { id: "hub", label: "Workspace Hub", icon: Boxes },
            ] as const
          ).map((navItem) => {
            const Icon = navItem.icon;
            const active = workspaceTab === navItem.id;
            return (
              <button
                key={navItem.id}
                type="button"
                onClick={() => {
                  setWorkspaceTab(navItem.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-neutral-800 text-white"
                    : "text-neutral-400 hover:bg-neutral-900 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{navItem.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search Chats */}
        <div className="border-b border-neutral-800 p-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-neutral-800 bg-black px-2.5 py-2">
            <Search className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
            <input
              type="text"
              value={historyQuery}
              onChange={(e) => setHistoryQuery(e.target.value)}
              placeholder="Search chats..."
              aria-label="Search chats"
              className="w-full bg-transparent text-xs text-white placeholder:text-neutral-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Conversation History */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredConversations.length === 0 ? (
            <p className="p-3 text-xs text-neutral-500">No matching chats.</p>
          ) : (
            filteredConversations.map((conv) => {
              const isActive =
                conv.id === activeConversation?.id && workspaceTab === "chat";
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                    isActive
                      ? "bg-neutral-800/90 text-white border border-neutral-700"
                      : "text-neutral-400 hover:bg-neutral-900 hover:text-white border border-transparent"
                  }`}
                >
                  {renamingConvId === conv.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (renameText.trim()) {
                          onRenameConversation(conv.id, renameText.trim());
                        }
                        setRenamingConvId(null);
                      }}
                      className="flex-1"
                    >
                      <input
                        autoFocus
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onBlur={() => setRenamingConvId(null)}
                        className="w-full rounded border border-neutral-600 bg-black px-1.5 py-1 text-xs text-white focus:outline-none"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.id);
                        setWorkspaceTab("chat");
                        setSidebarOpen(false);
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="truncate font-medium">{conv.title}</div>
                    </button>
                  )}

                  <div className="flex items-center gap-0.5 shrink-0 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingConvId(conv.id);
                        setRenameText(conv.title);
                      }}
                      aria-label={`Rename ${conv.title}`}
                      className="rounded p-1.5 text-neutral-400 hover:bg-neutral-800 hover:text-white cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteConversation(conv.id)}
                      aria-label={`Delete ${conv.title}`}
                      className="rounded p-1.5 text-neutral-400 hover:bg-neutral-800 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Sidebar Footer: Quick Memory Modal */}
        <div className="border-t border-neutral-800 p-2.5">
          <button
            type="button"
            onClick={() => setMemoryOpen(true)}
            className="flex w-full min-h-[40px] items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-neutral-300 hover:bg-neutral-900 hover:text-white transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-neutral-300" />
              <span>Memory Quick View</span>
            </span>
            {memoryPrefs.notes.length > 0 && (
              <span className="text-[11px] text-neutral-500 tabular-nums">
                {memoryPrefs.notes.length}
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden bg-black">
        {/* Clean Minimal Monochrome Subheader */}
        <div className="flex items-center justify-between gap-2 border-b border-neutral-800 bg-[#09090b] px-3 sm:px-5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-neutral-800 bg-black text-neutral-200 hover:text-white cursor-pointer"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            <h1 className="font-display text-sm sm:text-base font-semibold text-white truncate">
              {workspaceTab === "chat"
                ? activeConversation?.title ?? "New Conversation"
                : workspaceTab === "images"
                ? "Images"
                : workspaceTab === "library"
                ? "Library"
                : workspaceTab === "projects"
                ? "Projects"
                : workspaceTab === "models"
                ? "AI Models & Router"
                : workspaceTab === "datacenter"
                ? "Data & Profile"
                : workspaceTab === "hub"
                ? "Workspace Hub"
                : "Plugins & APIs"}
            </h1>
            {workspaceTab === "chat" && activeProject && (
              <span className="hidden lg:inline-flex items-center gap-1 rounded-md border border-neutral-700 bg-neutral-900 px-2 py-0.5 text-[11px] text-neutral-200 shrink-0">
                <FolderKanban className="h-3 w-3" />
                <span>{activeProject.name}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Quick Model Router Picker */}
            {workspaceTab === "chat" && (
              <select
                aria-label="Select AI Model Routing Mode"
                value={
                  modelRouterPref.mode === "locked" && modelRouterPref.provider
                    ? `${modelRouterPref.provider}::${modelRouterPref.model ?? ""}`
                    : "auto"
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "auto") {
                    onUpdateModelRouterPref({
                      mode: "auto",
                      speedBias: modelRouterPref.speedBias ?? "balanced",
                    });
                  } else {
                    const [prov, mod] = val.split("::");
                    onUpdateModelRouterPref({
                      mode: "locked",
                      provider: prov as AiChatProviderId,
                      model: mod,
                      speedBias: modelRouterPref.speedBias ?? "balanced",
                    });
                  }
                }}
                className="hidden sm:block max-w-[175px] min-h-[36px] rounded-xl border border-neutral-800 bg-black px-2.5 py-1 text-[11px] font-medium text-neutral-200 focus:border-neutral-600 focus:outline-none cursor-pointer"
              >
                <option value="auto">Auto Router</option>
                {connectedModelsList.map((m) => (
                  <option
                    key={`${m.provider}-${m.model}`}
                    value={`${m.provider}::${m.model}`}
                  >
                    {m.providerName}: {m.model}
                  </option>
                ))}
              </select>
            )}

            {/* Dual Voice Identity Switcher: AIRA (AERIS) / ATLAS (CORE) */}
            <div className="hidden sm:inline-flex items-center rounded-xl border border-neutral-800 bg-black p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() =>
                  onUpdateVoiceSettings({ ...voiceSettings, activeVoice: "aira" })
                }
                className={`rounded-lg px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                  voiceSettings.activeVoice === "aira"
                    ? "bg-white text-black"
                    : "text-neutral-400 hover:text-white"
                }`}
                title="AIRA – AERIS Female Voice"
              >
                AIRA
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateVoiceSettings({ ...voiceSettings, activeVoice: "atlas" })
                }
                className={`rounded-lg px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                  voiceSettings.activeVoice === "atlas"
                    ? "bg-white text-black"
                    : "text-neutral-400 hover:text-white"
                }`}
                title="ATLAS – AETHER Core Male Voice"
              >
                ATLAS
              </button>
            </div>

            {speakingId && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    playbackStatus === "paused"
                      ? voiceAudioController.resume()
                      : voiceAudioController.pause()
                  }
                  title={playbackStatus === "paused" ? "Resume audio" : "Pause audio"}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-neutral-700 bg-black px-2.5 py-1.5 text-xs text-white cursor-pointer"
                >
                  {playbackStatus === "paused" ? (
                    <Play className="h-3.5 w-3.5" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={stopVoicePlayback}
                  aria-label="Stop voice reply"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-neutral-600 bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-white cursor-pointer"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span className="hidden sm:inline">Stop</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                const nextMuted = !voiceSettings.muted;
                onUpdateVoiceSettings({ ...voiceSettings, muted: nextMuted });
                voiceAudioController.updateGain(
                  voiceSettings.profiles[voiceSettings.activeVoice].volume,
                  nextMuted
                );
              }}
              title={voiceSettings.muted ? "Unmute audio" : "Mute audio"}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl border border-neutral-800 bg-black text-neutral-300 hover:text-white cursor-pointer"
            >
              {voiceSettings.muted ? (
                <VolumeX className="h-3.5 w-3.5 text-rose-400" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenVoiceSettings}
              title="Open Voice Settings"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl border border-neutral-800 bg-black text-neutral-300 hover:text-white cursor-pointer"
            >
              <Sliders className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={toggleVoiceConversation}
              aria-label="Toggle voice conversation mode"
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                voiceConversationMode
                  ? "border-white bg-white text-black"
                  : "border-neutral-800 bg-black text-neutral-300 hover:border-neutral-600 hover:text-white"
              }`}
            >
              <AudioLines className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {voiceConversationMode ? "Voice On" : "Voice"}
              </span>
            </button>
          </div>
        </div>

        {/* Lazy-Loaded Specialized Modules */}
        {workspaceTab === "images" && (
          <Suspense fallback={<TabLoader />}>
            <ImagesStudio
              gallery={generatedGallery}
              onImageCreated={onSaveGeneratedImage}
              onOpenIntegrations={() => setWorkspaceTab("integrations")}
            />
          </Suspense>
        )}

        {workspaceTab === "library" && (
          <Suspense fallback={<TabLoader />}>
            <LibraryView
              items={libraryItems}
              chatProjects={chatProjects}
              conversations={conversations}
              memoryPrefs={memoryPrefs}
              onSaveItem={onSaveLibraryItem}
              onDeleteItem={onDeleteLibraryItem}
              onAttachToChat={(item) => {
                setAttachments((prev) => [
                  ...prev,
                  {
                    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                    name: item.name,
                    mimeType: item.mimeType,
                    kind: item.kind === "image" ? "image" : "file",
                    previewUrl: item.kind === "image" ? item.dataUrl : undefined,
                    dataBase64: item.dataUrl?.split(",")[1],
                    textContent: item.textContent,
                    sizeBytes: item.sizeBytes,
                  },
                ]);
                setWorkspaceTab("chat");
              }}
            />
          </Suspense>
        )}

        {workspaceTab === "projects" && (
          <Suspense fallback={<TabLoader />}>
            <ProjectsView
              projects={chatProjects}
              conversations={conversations}
              activeProjectId={activeChatProjectId}
              onSelectProject={onSelectChatProject}
              onCreateProject={onCreateChatProject}
              onUpdateProject={onUpdateChatProject}
              onDeleteProject={onDeleteChatProject}
              onStartChatInProject={(projectId) => {
                onSelectChatProject(projectId);
                onNewConversation(projectId);
                setWorkspaceTab("chat");
              }}
              onOpenConversation={(convId) => {
                onSelectConversation(convId);
                setWorkspaceTab("chat");
              }}
            />
          </Suspense>
        )}

        {workspaceTab === "models" && (
          <Suspense fallback={<TabLoader />}>
            <ModelsRouterView
              routerPref={modelRouterPref}
              onUpdateRouterPref={onUpdateModelRouterPref}
              onStatusChanged={() => {
                void refreshRoutedModels();
                onIntegrationsChanged();
              }}
            />
          </Suspense>
        )}

        {workspaceTab === "integrations" && (
          <Suspense fallback={<TabLoader />}>
            <IntegrationsView
              onStatusChanged={() => {
                void refreshRoutedModels();
                onIntegrationsChanged();
              }}
            />
          </Suspense>
        )}

        {workspaceTab === "datacenter" && (
          <Suspense fallback={<TabLoader />}>
            <DataControlCenterView
              userProfile={userProfile}
              onUpdateUserProfile={onUpdateUserProfile}
              conversations={conversations}
              onDeleteConversation={onDeleteConversation}
              onClearAllConversations={onClearAllConversations}
              memoryPrefs={memoryPrefs}
              onUpdateMemoryPrefs={onUpdateMemoryPrefs}
              feedbackEntries={feedbackEntries}
              onDeleteFeedbackEntry={onDeleteFeedbackEntry}
              onClearFeedback={onClearFeedback}
              libraryItems={libraryItems}
              onDeleteLibraryItem={onDeleteLibraryItem}
              chatProjects={chatProjects}
              workspaceProjects={workspaceProjects}
              voiceSettings={voiceSettings}
              tasks={tasks}
              onClearTasks={onClearTasks}
              onRestoreBackup={onRestoreBackup}
            />
          </Suspense>
        )}

        {workspaceTab === "hub" && (
          <Suspense fallback={<TabLoader />}>
            <WorkspaceHubView
              libraryItems={libraryItems}
              chatProjects={chatProjects}
              conversations={conversations}
              workspaceProjects={workspaceProjects}
              memoryPrefs={memoryPrefs}
              voiceSettings={voiceSettings}
              workflows={workflows}
              notifications={notifications}
              tasks={tasks}
              feedbackEntries={feedbackEntries}
              onAddTask={onAddTask}
              onToggleTaskStatus={onToggleTaskStatus}
              onDeleteTask={onDeleteTask}
              onCaptureScreenToChat={handleCaptureScreen}
              onSendKnowledgeToChat={(promptText) => {
                setWorkspaceTab("chat");
                setInput(promptText);
              }}
              onAddWorkflow={onAddWorkflow}
              onToggleWorkflow={onToggleWorkflow}
              onDeleteWorkflow={onDeleteWorkflow}
              onRunWorkflow={onRunWorkflow}
              onMarkNotificationsRead={onMarkNotificationsRead}
              onRestoreBackup={onRestoreBackup}
              onOpenVoiceSettings={onOpenVoiceSettings}
              onOpenIntegrations={() => setWorkspaceTab("integrations")}
            />
          </Suspense>
        )}

        {/* Monochrome Black & White Chat View */}
        {workspaceTab === "chat" && (
          <>
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-3.5 py-5 sm:px-8 space-y-6 bg-black"
            >
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center max-w-lg mx-auto px-4">
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                    How can I help you today?
                  </h2>
                  <p className="mt-2 text-xs text-neutral-500">
                    Ask anything, attach images or files, or speak commands naturally.
                  </p>
                </div>
              ) : (
                <div className="mx-auto max-w-3xl space-y-6">
                  {messages.map((msg) => {
                    const isUser = msg.role === "user";
                    const isSpeakingThis = speakingId === msg.id;
                    const isLoadingTtsThis = loadingTtsId === msg.id;
                    const isCopied = copiedId === msg.id;
                    const thoughtOpen = Boolean(expandedThoughts[msg.id]);

                    return (
                      <article
                        key={msg.id}
                        className={`aether-fade-in flex flex-col ${
                          isUser ? "items-end" : "items-start"
                        }`}
                      >
                        <div
                          className={`max-w-[95%] sm:max-w-[85%] rounded-2xl px-4 py-3.5 ${
                            isUser
                              ? "bg-[#262626] border border-neutral-700 text-white"
                              : "bg-[#121215] border border-neutral-800 text-neutral-100"
                          }`}
                        >
                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="mb-3 flex flex-wrap gap-2">
                              {msg.attachments.map((att) =>
                                att.kind === "image" && att.previewUrl ? (
                                  <img
                                    key={att.id}
                                    src={att.previewUrl}
                                    alt={att.name}
                                    className="h-32 w-32 rounded-xl object-cover border border-neutral-700"
                                  />
                                ) : (
                                  <div
                                    key={att.id}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-700 bg-black px-2.5 py-1.5 text-xs text-neutral-200"
                                  >
                                    <FileText className="h-3.5 w-3.5 text-neutral-400" />
                                    <span className="max-w-[180px] truncate">
                                      {att.name}
                                    </span>
                                  </div>
                                )
                              )}
                            </div>
                          )}

                          {msg.generatedImages &&
                            msg.generatedImages.length > 0 && (
                              <div className="mb-3 space-y-2">
                                {msg.generatedImages.map((img) => (
                                  <div
                                    key={img.id}
                                    className="overflow-hidden rounded-xl border border-neutral-700 bg-black"
                                  >
                                    <img
                                      src={img.dataUrl}
                                      alt={img.prompt}
                                      className="max-h-96 w-full object-contain"
                                    />
                                  </div>
                                ))}
                              </div>
                            )}

                          {msg.thoughtSummary && (
                            <div className="mb-3 rounded-xl border border-neutral-800 bg-black">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedThoughts((prev) => ({
                                    ...prev,
                                    [msg.id]: !prev[msg.id],
                                  }))
                                }
                                className="flex w-full min-h-[36px] items-center justify-between px-3 py-2 text-xs font-medium text-neutral-300 cursor-pointer"
                              >
                                <span className="inline-flex items-center gap-1.5">
                                  <Brain className="h-3.5 w-3.5" />
                                  <span>Reasoning Trace</span>
                                </span>
                                {thoughtOpen ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </button>
                              {thoughtOpen && (
                                <div className="border-t border-neutral-800 px-3 py-2 text-xs text-neutral-400 whitespace-pre-wrap">
                                  {msg.thoughtSummary}
                                </div>
                              )}
                            </div>
                          )}

                          {msg.error ? (
                            <p className="text-sm text-rose-300">{msg.error}</p>
                          ) : isUser ? (
                            <p className="text-sm leading-relaxed whitespace-pre-wrap text-white">
                              {msg.content}
                            </p>
                          ) : (
                            <div className="aether-prose aether-prose-mono">
                              {msg.content ? (
                                <ReactMarkdown
                                  remarkPlugins={[remarkGfm]}
                                  components={{
                                    pre({ children }) {
                                      return <>{children}</>;
                                    },
                                    code({ className, children, ...props }) {
                                      const match = /language-(\w+)/.exec(
                                        className || ""
                                      );
                                      const codeText = String(children).replace(
                                        /\n$/,
                                        ""
                                      );
                                      const isBlock =
                                        Boolean(match) ||
                                        codeText.includes("\n");
                                      if (!isBlock) {
                                        return (
                                          <code className={className} {...props}>
                                            {children}
                                          </code>
                                        );
                                      }
                                      const lang = match?.[1] ?? "code";
                                      const key = `${msg.id}-${codeText.slice(0, 24)}`;
                                      return (
                                        <div className="my-3 overflow-hidden rounded-xl border border-neutral-800 bg-black">
                                          <div className="flex items-center justify-between border-b border-neutral-800 bg-[#0d0d0f] px-3 py-1.5 text-[11px] text-neutral-400">
                                            <span className="font-mono">
                                              {lang}
                                            </span>
                                            <button
                                              type="button"
                                              aria-label="Copy code block"
                                              onClick={async () => {
                                                await navigator.clipboard.writeText(
                                                  codeText
                                                );
                                                setCopiedCodeKey(key);
                                                setTimeout(
                                                  () => setCopiedCodeKey(null),
                                                  1500
                                                );
                                              }}
                                              className="inline-flex items-center gap-1 text-neutral-300 hover:text-white cursor-pointer"
                                            >
                                              {copiedCodeKey === key ? (
                                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                                              ) : (
                                                <Copy className="h-3.5 w-3.5" />
                                              )}
                                            </button>
                                          </div>
                                          <pre className="!m-0 !border-0 !rounded-none p-3.5 overflow-x-auto">
                                            <code
                                              className={className}
                                              {...props}
                                            >
                                              {codeText}
                                            </code>
                                          </pre>
                                        </div>
                                      );
                                    },
                                  }}
                                >
                                  {msg.content}
                                </ReactMarkdown>
                              ) : msg.isStreaming ? (
                                <span className="inline-flex items-center gap-2 text-sm text-neutral-400">
                                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                                  <span>Thinking...</span>
                                </span>
                              ) : null}
                            </div>
                          )}

                          {/* Source Conflict Notice */}
                          {msg.conflictNotes && msg.conflictNotes.length > 0 && !msg.isStreaming && (
                            <div className="mt-3 rounded-xl border border-neutral-700 bg-black px-3 py-2 text-[11px] text-neutral-300 space-y-1">
                              <div className="flex items-center gap-1.5 font-medium text-white">
                                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                                <span>Source Comparison Notice</span>
                              </div>
                              {msg.conflictNotes.map((note, idx) => (
                                <p key={idx} className="text-neutral-400">
                                  {note}
                                </p>
                              ))}
                            </div>
                          )}

                          {/* Search Error with Retry */}
                          {msg.searchError && !msg.isStreaming && (
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-700 bg-black px-3 py-2 text-xs text-neutral-200">
                              <span>{msg.searchError}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  onRegenerateResponse(msg.id, {
                                    deepThinking,
                                    webSearch: true,
                                    forceWebSearch: true,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-black hover:bg-neutral-200 cursor-pointer"
                              >
                                <RotateCw className="h-3 w-3" />
                                <span>Retry Search</span>
                              </button>
                            </div>
                          )}

                          {/* Verified Web Sources */}
                          {msg.sources && msg.sources.length > 0 && (
                            <div className="mt-3 border-t border-neutral-800 pt-2.5 flex flex-wrap gap-2">
                              {msg.sources.map((src) => (
                                <a
                                  key={src.uri}
                                  href={src.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-neutral-800 bg-black px-2.5 py-1 text-xs text-neutral-300 hover:border-neutral-600 hover:text-white max-w-[260px]"
                                >
                                  <span className="truncate">{src.title}</span>
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </a>
                              ))}
                            </div>
                          )}

                          {!isUser && !msg.isStreaming && (msg.activeProviderName || msg.activeModel) && (
                            <div className="mt-2 text-[10px] font-mono text-neutral-500">
                              {msg.activeProviderName ?? ""}
                              {msg.activeModel ? ` · ${msg.activeModel}` : ""}
                            </div>
                          )}
                        </div>

                        {/* Monochrome Touch-Friendly Action Bar */}
                        {!msg.isStreaming && (msg.content.trim() || msg.error) && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1">
                            {msg.content.trim() && (
                              <>
                                <button
                                  type="button"
                                  title={isCopied ? "Copied" : "Copy"}
                                  aria-label={isCopied ? "Copied" : "Copy message"}
                                  onClick={() => handleCopy(msg.id, msg.content)}
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-900 hover:text-white transition-colors cursor-pointer"
                                >
                                  {isCopied ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  title={
                                    isSpeakingThis ? "Stop playback" : "Read aloud"
                                  }
                                  aria-label={
                                    isSpeakingThis ? "Stop playback" : "Read message aloud"
                                  }
                                  onClick={() => handleToggleVoicePlayback(msg)}
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-900 hover:text-white transition-colors cursor-pointer"
                                >
                                  {isLoadingTtsThis ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                                  ) : isSpeakingThis ? (
                                    <VolumeX className="h-3.5 w-3.5 text-white" />
                                  ) : (
                                    <Volume2 className="h-3.5 w-3.5" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  title="Share"
                                  aria-label="Share message"
                                  onClick={() => handleShare(msg)}
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-900 hover:text-white transition-colors cursor-pointer"
                                >
                                  <Share2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}

                            {!isUser && (
                              <>
                                <button
                                  type="button"
                                  title="Like response"
                                  aria-label="Like response"
                                  onClick={() => {
                                    setDislikeTargetId(null);
                                    onRateMessage(msg.id, "like");
                                  }}
                                  className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg p-1.5 transition-colors cursor-pointer ${
                                    msg.feedback === "like"
                                      ? "bg-neutral-800 text-white"
                                      : "text-neutral-400 hover:bg-neutral-900 hover:text-white"
                                  }`}
                                >
                                  <ThumbsUp className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  title="Dislike response"
                                  aria-label="Dislike response"
                                  onClick={() => {
                                    setDislikeTargetId((prev) =>
                                      prev === msg.id ? null : msg.id
                                    );
                                    setDislikeDetails("");
                                  }}
                                  className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg p-1.5 transition-colors cursor-pointer ${
                                    msg.feedback === "dislike"
                                      ? "bg-neutral-800 text-amber-300"
                                      : "text-neutral-400 hover:bg-neutral-900 hover:text-white"
                                  }`}
                                >
                                  <ThumbsDown className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  title="Regenerate"
                                  aria-label="Regenerate response"
                                  onClick={() =>
                                    onRegenerateResponse(msg.id, {
                                      deepThinking,
                                      webSearch: true,
                                    })
                                  }
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-900 hover:text-white transition-colors cursor-pointer"
                                >
                                  <RotateCw className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  title={msg.reported ? "Reported" : "Report response"}
                                  aria-label="Report response"
                                  onClick={() =>
                                    onReportMessage(msg.id, "Reported by user")
                                  }
                                  className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg p-1.5 transition-colors cursor-pointer ${
                                    msg.reported
                                      ? "bg-neutral-800 text-rose-400"
                                      : "text-neutral-400 hover:bg-neutral-900 hover:text-rose-400"
                                  }`}
                                >
                                  <Flag className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        )}

                        {/* Inline Dislike Reason Feedback Picker */}
                        {dislikeTargetId === msg.id && (
                          <div className="mt-2 w-full max-w-md rounded-2xl border border-neutral-800 bg-[#0d0d0f] p-3 text-xs space-y-2.5">
                            <div className="font-medium text-white">
                              What could be improved?
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {DISLIKE_REASONS.map((reason) => (
                                <button
                                  key={reason}
                                  type="button"
                                  onClick={() => setDislikeReason(reason)}
                                  className={`rounded-lg border px-2.5 py-1 text-[11px] cursor-pointer ${
                                    dislikeReason === reason
                                      ? "border-white bg-white text-black font-semibold"
                                      : "border-neutral-800 bg-black text-neutral-300"
                                  }`}
                                >
                                  {reason}
                                </button>
                              ))}
                            </div>
                            <input
                              type="text"
                              value={dislikeDetails}
                              onChange={(e) => setDislikeDetails(e.target.value)}
                              placeholder="Optional note (guides future response style)..."
                              className="w-full min-h-[36px] rounded-xl border border-neutral-800 bg-black px-2.5 py-1.5 text-xs text-white focus:border-neutral-600 focus:outline-none"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setDislikeTargetId(null)}
                                className="rounded-lg border border-neutral-800 px-2.5 py-1 text-[11px] text-neutral-400 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onRateMessage(
                                    msg.id,
                                    "dislike",
                                    dislikeReason,
                                    dislikeDetails.trim() || undefined
                                  );
                                  setDislikeTargetId(null);
                                  setDislikeDetails("");
                                }}
                                className="rounded-lg bg-white px-3 py-1 text-[11px] font-semibold text-black hover:bg-neutral-200 cursor-pointer"
                              >
                                Submit Feedback
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Monochrome Android-First Composer Dock */}
            <div className="border-t border-neutral-800 bg-[#09090b] px-3 py-3 sm:px-8">
              <div className="mx-auto max-w-3xl space-y-2.5">
                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {attachments.map((att) => (
                      <div
                        key={att.id}
                        className="relative flex items-center gap-2 rounded-xl border border-neutral-800 bg-black px-2.5 py-1.5 text-xs text-neutral-200"
                      >
                        {att.kind === "image" && att.previewUrl ? (
                          <img
                            src={att.previewUrl}
                            alt={att.name}
                            className="h-8 w-8 rounded object-cover"
                          />
                        ) : (
                          <FileText className="h-4 w-4 text-neutral-400 shrink-0" />
                        )}
                        <span className="max-w-[140px] truncate">{att.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) =>
                              prev.filter((a) => a.id !== att.id)
                            )
                          }
                          aria-label={`Remove ${att.name}`}
                          className="text-neutral-400 hover:text-rose-400 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Live Interim Voice Bar (Separate from <textarea> so typing never gets overwritten!) */}
                {(voiceBanner || recording || micPaused || interimTranscript) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-700 bg-[#141416] px-3 py-2 text-xs text-neutral-100">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          recording
                            ? "bg-white animate-pulse"
                            : "bg-neutral-500"
                        }`}
                      />
                      <span className="truncate">
                        {interimTranscript
                          ? `Hearing: "${interimTranscript}"`
                          : voiceBanner || "Microphone active"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {(recording || micPaused) && (
                        <button
                          type="button"
                          onClick={pauseOrResumeMic}
                          className="rounded-lg border border-neutral-700 bg-black px-2.5 py-1 text-[11px] text-neutral-200 hover:text-white cursor-pointer"
                        >
                          {micPaused ? "Resume" : "Pause"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          stopActiveMicEngine();
                          if (!isStreaming) onActivityChange("idle");
                        }}
                        className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-black hover:bg-neutral-200 cursor-pointer"
                      >
                        Stop
                      </button>
                    </div>
                  </div>
                )}

                <div className="relative flex items-end gap-2 rounded-2xl border border-neutral-800 bg-[#141416] p-2 focus-within:border-neutral-600 transition-colors">
                  {/* Plus (+) Menu */}
                  <div ref={plusMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setPlusOpen((v) => !v)}
                      aria-label="Open attachments and tools menu"
                      aria-expanded={plusOpen}
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-800 bg-black text-neutral-300 hover:border-neutral-600 hover:text-white transition-colors cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>

                    {plusOpen && (
                      <div className="absolute bottom-14 left-0 z-30 w-56 rounded-2xl border border-neutral-700 bg-[#0d0d0f] p-1.5 shadow-2xl">
                        <button
                          type="button"
                          onClick={() => {
                            setPlusOpen(false);
                            setCameraOpen(true);
                          }}
                          className="flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-neutral-200 hover:bg-neutral-800 cursor-pointer"
                        >
                          <Camera className="h-4 w-4 text-neutral-300" />
                          <span>Camera</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setPlusOpen(false);
                            photoInputRef.current?.click();
                          }}
                          className="flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-neutral-200 hover:bg-neutral-800 cursor-pointer"
                        >
                          <ImageIcon className="h-4 w-4 text-neutral-300" />
                          <span>Photo Gallery</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setPlusOpen(false);
                            fileInputRef.current?.click();
                          }}
                          className="flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-neutral-200 hover:bg-neutral-800 cursor-pointer"
                        >
                          <FileUp className="h-4 w-4 text-neutral-300" />
                          <span>File Upload</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setPlusOpen(false);
                            void handleCaptureScreen();
                          }}
                          className="flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-neutral-200 hover:bg-neutral-800 cursor-pointer"
                        >
                          <Monitor className="h-4 w-4 text-neutral-300" />
                          <span>Screen Capture</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setPlusOpen(false);
                            setInput((prev) =>
                              prev.startsWith("/image ") ? prev : `/image ${prev}`
                            );
                            composerRef.current?.focus();
                          }}
                          className="flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-neutral-200 hover:bg-neutral-800 cursor-pointer"
                        >
                          <Sparkles className="h-4 w-4 text-neutral-300" />
                          <span>Generate Image</span>
                        </button>

                        <div className="my-1 border-t border-neutral-800" />

                        <button
                          type="button"
                          onClick={() => setDeepThinking((v) => !v)}
                          className="flex w-full min-h-[40px] items-center justify-between rounded-xl px-3 py-2 text-xs text-neutral-200 hover:bg-neutral-800 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <Brain className="h-4 w-4 text-neutral-300" />
                            <span>Deep Thinking</span>
                          </span>
                          <span
                            className={`text-[11px] font-semibold ${
                              deepThinking
                                ? "text-emerald-400"
                                : "text-neutral-500"
                            }`}
                          >
                            {deepThinking ? "ON" : "OFF"}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Message Input — safely editable even while mic is listening! */}
                  <textarea
                    ref={composerRef}
                    rows={1}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        submitMessage();
                      }
                    }}
                    placeholder="Message AETHER..."
                    aria-label="Message AETHER"
                    className="max-h-40 min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
                  />

                  {/* Microphone Inside Input Box */}
                  <button
                    type="button"
                    onClick={toggleMicrophone}
                    aria-label={recording ? "Stop voice input" : "Microphone input"}
                    title={recording ? "Stop listening" : "Voice input"}
                    className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors shrink-0 cursor-pointer ${
                      recording
                        ? "bg-white text-black animate-pulse"
                        : "text-neutral-400 hover:bg-neutral-800 hover:text-white"
                    }`}
                  >
                    {recording ? (
                      <MicOff className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </button>

                  {/* Send or Stop Button */}
                  {isStreaming ? (
                    <button
                      type="button"
                      onClick={onStopStreaming}
                      aria-label="Stop response"
                      className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-black hover:bg-neutral-200 transition-colors shrink-0 cursor-pointer"
                    >
                      <Square className="h-4 w-4 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={submitMessage}
                      disabled={!input.trim() && attachments.length === 0}
                      aria-label="Send message"
                      className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-black hover:bg-neutral-200 disabled:opacity-35 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => {
                  void handlePhotoFiles(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={(e) => {
                  void handleGenericFiles(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
            </div>
          </>
        )}
      </div>

      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(fileData) => {
          const attId = `cam-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const att: ChatAttachment = {
            id: attId,
            kind: "image",
            name: fileData.name,
            mimeType: fileData.mimeType,
            dataBase64: fileData.dataBase64,
            previewUrl: fileData.previewUrl,
            sizeBytes: fileData.sizeBytes,
          };
          setAttachments((prev) => [...prev, att]);
          if (fileData.previewUrl) {
            onSaveLibraryItem({
              id: `lib-${attId}`,
              name: fileData.name,
              kind: "image",
              mimeType: fileData.mimeType,
              sizeBytes: fileData.sizeBytes,
              dataUrl: fileData.previewUrl,
              source: "camera",
              createdAt: Date.now(),
            });
          }
        }}
      />

      <ShareMessageModal
        onClose={() => setShareTarget(null)}
        text={shareTarget?.text ?? null}
        roleLabel={shareTarget?.roleLabel}
      />

      <MemorySettingsModal
        open={memoryOpen}
        onClose={() => setMemoryOpen(false)}
        memoryPrefs={memoryPrefs}
        onUpdateMemoryPrefs={onUpdateMemoryPrefs}
      />
    </div>
  );
};
