export type ActivePage = "dashboard" | "chatbot" | "editor" | "voice";

export type ChatbotWorkspaceTab =
  | "chat"
  | "images"
  | "library"
  | "projects"
  | "models"
  | "integrations"
  | "datacenter"
  | "hub";

export type CoreVisualMode = "core" | "hologram";

export type AetherActivityState =
  | "idle"
  | "listening"
  | "searching"
  | "thinking"
  | "speaking"
  | "coding";

export type VoiceIdentityId = "aira" | "atlas";

export type VoiceProviderId =
  | "auto"
  | "gemini-tts"
  | "openai-tts"
  | "elevenlabs"
  | "browser-speech";

export type VoiceLanguage = "auto" | "en-IN" | "hi-IN" | "en-US";

export type VoiceEmotion =
  | "adaptive"
  | "warm"
  | "calm"
  | "confident"
  | "cheerful"
  | "serious";

export interface VoiceProfileConfig {
  id: VoiceIdentityId;
  name: "AIRA" | "ATLAS";
  belongsTo: "AERIS" | "AETHER Core";
  voiceType: "Female" | "Male";
  speed: number;
  pitch: number;
  volume: number;
  language: VoiceLanguage;
  emotion: VoiceEmotion;
}

export interface VoiceSettingsState {
  activeVoice: VoiceIdentityId;
  syncWithVisualMode: boolean;
  provider: VoiceProviderId;
  muted: boolean;
  autoSpeakReplies: boolean;
  profiles: Record<VoiceIdentityId, VoiceProfileConfig>;
}

export interface VoiceProviderStatus {
  provider: Exclude<VoiceProviderId, "auto">;
  label: string;
  available: boolean;
  reason: string;
}

export type ProviderMode =
  | "online-gemini"
  | "online-openai"
  | "online-claude"
  | "online-multi"
  | "online-opensource"
  | "online-web-fallback"
  | "offline-builtin";

export interface ProviderStatus {
  mode: ProviderMode;
  online: boolean;
  activeProvider: string;
  modelLabel: string;
  configuredProviders: {
    gemini: boolean;
    openai: boolean;
    anthropic: boolean;
    openrouter: boolean;
    groq: boolean;
    mistral: boolean;
    deepseek: boolean;
    opensource_llm: boolean;
  };
  capabilities: {
    chat: boolean;
    deepThinking: boolean;
    webSearch: boolean;
    vision: boolean;
    tts: boolean;
    imageGeneration: boolean;
    codingAgent: boolean;
  };
}

export type AiChatProviderId =
  | "gemini"
  | "openai"
  | "anthropic"
  | "openrouter"
  | "groq"
  | "mistral"
  | "deepseek"
  | "opensource_llm";

export interface ModelRouterPreference {
  mode: "auto" | "locked";
  provider?: AiChatProviderId;
  model?: string;
  speedBias?: "fast" | "balanced" | "quality";
}

export interface RoutedModelCandidate {
  provider: AiChatProviderId;
  providerName: string;
  model: string;
  connected: boolean;
  enabled: boolean;
  supportsVision: boolean;
  supportsThinking: boolean;
}

export interface UserProfileState {
  displayName: string;
  preferredLanguage: "auto" | "en-IN" | "hi-IN" | "en-US";
  responseStyle: "concise" | "balanced" | "detailed";
  roleOrFocus: string;
  saveChatHistory: boolean;
  retentionDays: number;
}

export interface ChatFeedbackEntry {
  id: string;
  conversationId: string;
  messageId: string;
  rating: "like" | "dislike" | "report";
  reason?: string;
  details?: string;
  promptSnippet: string;
  responseSnippet: string;
  modelUsed?: string;
  createdAt: number;
}

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  kind: "image" | "file";
  previewUrl?: string;
  dataBase64?: string;
  textContent?: string;
  sizeBytes: number;
}

export interface GeneratedImageArtifact {
  id: string;
  prompt: string;
  dataUrl: string;
  mimeType: string;
  aspectRatio: string;
  createdAt: number;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  thoughtSummary?: string;
  attachments?: ChatAttachment[];
  generatedImages?: GeneratedImageArtifact[];
  sources?: GroundingSource[];
  conflictNotes?: string[];
  deepThinking?: boolean;
  webSearch?: boolean;
  searchError?: string;
  searchQuery?: string;
  voiceIdentity?: VoiceIdentityId;
  detectedLanguage?: "en-IN" | "hi-IN" | "en-US";
  enginesUsed?: string[];
  activeProviderName?: string;
  activeModel?: string;
  feedback?: "like" | "dislike";
  feedbackReason?: string;
  reported?: boolean;
  createdAt: number;
  isStreaming?: boolean;
  error?: string;
}

export interface ChatConversation {
  id: string;
  title: string;
  projectId?: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface LibraryItem {
  id: string;
  name: string;
  kind: "image" | "document";
  mimeType: string;
  sizeBytes: number;
  dataUrl?: string;
  textContent?: string;
  tags?: string[];
  collection?: string;
  source: "upload" | "camera" | "generated-image" | "project" | "screen";
  prompt?: string;
  projectId?: string;
  createdAt: number;
}

export interface ChatProjectFile {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  textContent?: string;
  dataUrl?: string;
  createdAt: number;
}

export interface ChatProject {
  id: string;
  name: string;
  description: string;
  instructions: string;
  files: ChatProjectFile[];
  createdAt: number;
  updatedAt: number;
}

export type IntegrationProviderId =
  | "gemini"
  | "openai"
  | "anthropic"
  | "openrouter"
  | "groq"
  | "mistral"
  | "deepseek"
  | "opensource_llm"
  | "elevenlabs"
  | "binance"
  | "coinex"
  | "github"
  | "gitlab"
  | "replit"
  | "tavily_search"
  | "brave_search"
  | "google_calendar"
  | "gmail_api"
  | "todoist_tasks"
  | "custom_api";

export type IntegrationCategory =
  | "ai"
  | "voice"
  | "exchange"
  | "developer"
  | "productivity"
  | "research"
  | "custom";

export interface IntegrationItem {
  id: IntegrationProviderId;
  name: string;
  category: IntegrationCategory;
  connected: boolean;
  enabled: boolean;
  managedByServer: boolean;
  maskedKey?: string;
  endpointUrl?: string;
  modelName?: string;
  availableModels?: string[];
  permissions: {
    readData: boolean;
    generateContent: boolean;
    executeActions: boolean;
  };
  lastTestedAt?: number;
  lastTestStatus?: "ok" | "error" | "untested";
  lastTestMessage?: string;
  lastLatencyMs?: number;
  usageCount?: number;
}

export interface PluginLogEntry {
  id: string;
  providerId: string;
  action: string;
  status: "ok" | "error" | "blocked";
  message: string;
  latencyMs?: number;
  timestamp: number;
}

export interface WebSearchResultItem {
  title: string;
  url: string;
  snippet: string;
  source:
    | "Wikipedia"
    | "Hacker News"
    | "Stack Overflow"
    | "GitHub"
    | "Tavily"
    | "Brave"
    | "Web";
}

export interface WorkspaceFile {
  path: string;
  content: string;
}

export interface FileSnapshot {
  id: string;
  path: string;
  content: string;
  label: string;
  timestamp: number;
}

export type ProjectCategory =
  | "website"
  | "web"
  | "game"
  | "mobile"
  | "node"
  | "python";

export interface WorkspaceProject {
  id: string;
  name: string;
  category: ProjectCategory;
  files: WorkspaceFile[];
  openTabs: string[];
  activePath: string;
  updatedAt: number;
}

export interface DiagnosticItem {
  file: string;
  line: number;
  column: number;
  severity: "error" | "warning";
  message: string;
  source: string;
}

export interface TerminalEntry {
  id: string;
  type: "command" | "stdout" | "stderr" | "info" | "preview";
  text: string;
  timestamp: number;
}

export interface AgentToolStep {
  id: string;
  name: string;
  detail: string;
  status: "running" | "done" | "error";
}

export interface CodingAgentMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  steps?: AgentToolStep[];
  createdAt: number;
  isStreaming?: boolean;
  error?: string;
}

export interface AetherMemoryPreferences {
  enabled: boolean;
  autoLearn: boolean;
  notes: string[];
  customBehavior: string;
}

export interface AetherWorkflow {
  id: string;
  name: string;
  trigger: "manual" | "interval" | "on_chat";
  intervalMinutes?: number;
  prompt: string;
  enabled: boolean;
  lastRunAt?: number;
  lastSummary?: string;
}

export interface AetherNotificationItem {
  id: string;
  title: string;
  detail: string;
  category: "workflow" | "voice" | "system" | "security";
  createdAt: number;
  read: boolean;
}

export interface TaskManagerItem {
  id: string;
  title: string;
  priority: "high" | "medium" | "low";
  status: "pending" | "in_progress" | "completed";
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface KnowledgeGraphEdge {
  sourceLabel: string;
  sourceType: "Library" | "Project" | "Conversation" | "Memory";
  targetLabel: string;
  sharedTag: string;
}

export interface DataSummaryReport {
  format: "csv" | "json" | "text";
  rows: number;
  columns: string[];
  numericColumns: Array<{
    name: string;
    min: number;
    max: number;
    avg: number;
  }>;
  nullCount: number;
  previewRows: string[][];
}
