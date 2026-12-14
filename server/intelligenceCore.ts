import { getAiClient, getGeminiApiKey } from "./gemini.ts";
import { getIntegrationRecord } from "./integrationsVault.ts";
import {
  type AiChatProviderId,
  type ModelRouterPreference,
  resolveModelCandidates,
} from "./modelRouter.ts";
import { detectLanguage, type VoiceIdentityId } from "./voiceEngine.ts";
import { performLiveWebSearch, type WebSearchResult } from "./webSearch.ts";

export interface IntelligenceSubsystemsSnapshot {
  identityCore: boolean;
  userProfileManager: boolean;
  perceptionCore: boolean;
  workingMemory: boolean;
  longTermMemory: boolean;
  reasoningEngine: boolean;
  planningDecisionEngine: boolean;
  learningAdaptationEngine: boolean;
  selfMonitoringVerification: boolean;
  knowledgeManagementCore: boolean;
  // Backward compatible subsystem flags
  memoryEngine: boolean;
  knowledgeEngine: boolean;
  planningEngine: boolean;
  agentEngine: boolean;
  researchEngine: boolean;
  toolExecutionEngine: boolean;
  modelManagementEngine: boolean;
  voiceIntelligenceEngine: boolean;
  personalizationEngine: boolean;
  securityPermissionEngine: boolean;
}

export const INTELLIGENCE_SUBSYSTEMS: IntelligenceSubsystemsSnapshot = {
  identityCore: true,
  userProfileManager: true,
  perceptionCore: true,
  workingMemory: true,
  longTermMemory: true,
  reasoningEngine: true,
  planningDecisionEngine: true,
  learningAdaptationEngine: true,
  selfMonitoringVerification: true,
  knowledgeManagementCore: true,
  memoryEngine: true,
  knowledgeEngine: true,
  planningEngine: true,
  agentEngine: true,
  researchEngine: true,
  toolExecutionEngine: true,
  modelManagementEngine: true,
  voiceIntelligenceEngine: true,
  personalizationEngine: true,
  securityPermissionEngine: true,
};

export interface UserProfileContextInput {
  displayName?: string;
  preferredLanguage?: "auto" | "en-IN" | "hi-IN" | "en-US";
  responseStyle?: "concise" | "balanced" | "detailed";
  roleOrFocus?: string;
}

export interface OrchestratedPlan {
  enginesActivated: string[];
  autoDeepThinking: boolean;
  shouldSearchWeb: boolean;
  detectedLanguage: "en-IN" | "hi-IN" | "en-US";
  systemInstruction: string;
  selectedProvider: AiChatProviderId | "builtin";
  selectedModel: string;
  candidates: Array<{ provider: AiChatProviderId; model: string; providerName: string }>;
  lockedModelError?: string;
  webResults: WebSearchResult[];
  conflictNotes: string[];
  searchError?: string;
}

export function classifyPromptCapabilities(params: {
  prompt: string;
  deepThinkingRequested: boolean;
  webSearchRequested: boolean;
  hasAttachments: boolean;
  hasMemoryContext: boolean;
  hasKnowledgeContext: boolean;
}): {
  engines: string[];
  autoDeepThinking: boolean;
  needsWebResearch: boolean;
  isCoding: boolean;
  needsConfirmationGate: boolean;
} {
  const lower = params.prompt.toLowerCase();
  const engines = [
    "Identity Core",
    "Perception Core",
    "Reasoning Engine",
    "Self-Monitoring & Verification",
  ];

  if (params.hasMemoryContext) engines.push("Working & Long-Term Memory");
  if (params.hasKnowledgeContext) engines.push("Knowledge Management Core");

  const isPlanning =
    /\b(plan|roadmap|schedule|strategy|step by step|steps to|architecture|workflow|organize|goal)\b/i.test(
      lower
    );
  const isCoding =
    /\b(code|bug|debug|typescript|javascript|python|react|api|sql|regex|function|refactor|compile)\b/i.test(
      lower
    );
  const isMathOrData =
    /\b(calculate|math|equation|probability|statistics|analyze data|csv|json|chart|compute)\b/i.test(
      lower
    ) || /\d+\s*[\^*/+\-]\s*\d+/.test(lower);
  const isResearch =
    params.webSearchRequested &&
    (/\b(latest|recent|today|current|news|price|cost|best|top|compare|vs|versus|review|recommend|search|find|who is|what is|verify)\b/i.test(
      lower
    ) ||
      params.prompt.includes("?") ||
      params.prompt.trim().split(/\s+/).length >= 5) &&
    !/^(hi|hello|hey|namaste|ok|thanks)[!.\s]*$/i.test(lower);

  const needsConfirmationGate =
    /\b(place order|buy|sell|transfer funds|send email|delete account|wipe|drop table|trade)\b/i.test(
      lower
    );

  if (isPlanning) engines.push("Planning & Decision Engine");
  if (isCoding || isMathOrData) engines.push("Tool Execution Engine");
  if (isResearch) engines.push("Web Research Core");
  if (params.hasAttachments) engines.push("Vision & File Perception");

  const autoDeepThinking =
    params.deepThinkingRequested ||
    isPlanning ||
    (isCoding && params.prompt.length > 90) ||
    /\b(prove|analyze deeply|tradeoff|compare in detail|system design)\b/i.test(lower);

  return {
    engines,
    autoDeepThinking,
    needsWebResearch: Boolean(isResearch),
    isCoding,
    needsConfirmationGate,
  };
}

export async function orchestrateIntelligenceTurn(params: {
  prompt: string;
  deepThinking: boolean;
  webSearch: boolean;
  forceWebSearch: boolean;
  hasAttachments: boolean;
  hasImages?: boolean;
  memoryContext: string;
  knowledgeContext: string;
  customBehavior: string;
  feedbackGuidance?: string;
  userProfile?: UserProfileContextInput;
  modelRouterPref?: ModelRouterPreference;
  forceOffline: boolean;
  voiceIdentity?: VoiceIdentityId;
  signal?: AbortSignal;
}): Promise<OrchestratedPlan> {
  const detectedLanguage =
    params.userProfile?.preferredLanguage && params.userProfile.preferredLanguage !== "auto"
      ? params.userProfile.preferredLanguage
      : detectLanguage(params.prompt, "auto");

  const classification = classifyPromptCapabilities({
    prompt: params.prompt,
    deepThinkingRequested: params.deepThinking,
    webSearchRequested: params.webSearch,
    hasAttachments: params.hasAttachments,
    hasMemoryContext: Boolean(params.memoryContext.trim()),
    hasKnowledgeContext: Boolean(params.knowledgeContext.trim()),
  });

  const routing = resolveModelCandidates({
    preference: params.modelRouterPref,
    hasImages: Boolean(params.hasImages),
    needsDeepThinking: classification.autoDeepThinking,
    isCoding: classification.isCoding,
    forceOffline: params.forceOffline,
  });

  const shouldSearchWeb = params.forceWebSearch || classification.needsWebResearch;
  let webResults: WebSearchResult[] = [];
  let conflictNotes: string[] = [];
  let searchError: string | undefined;

  if (shouldSearchWeb) {
    const res = await performLiveWebSearch(params.prompt, params.signal);
    webResults = res.results;
    conflictNotes = res.conflictNotes;
    if (webResults.length === 0 && res.errors.length > 0) {
      searchError = "Live web search could not reach external search providers right now.";
    }
  }

  const primaryCandidate = routing.candidates[0];
  const connectedProviderSummary =
    routing.candidates.length > 0
      ? routing.candidates.map((c) => `${c.providerName} (${c.model})`).join(", ")
      : "Built-in Local Fallback (no external model API connected for this turn)";

  const activeSpeaker =
    params.voiceIdentity === "atlas"
      ? "Active Identity: AETHER Core (ATLAS — strategic, focused, authoritative, precise)."
      : "Active Identity: AERIS / AIRA (warm, graceful, loyal, calm, emotionally expressive).";

  const langGuidance =
    detectedLanguage === "hi-IN"
      ? "Language: The user communicates in Hindi / Hinglish. Respond naturally in clear Hindi (or Hinglish matching the user's register) while keeping code and technical terms accurate."
      : "Language: Respond in clear, natural English matching the user's tone.";

  const styleGuidance =
    params.userProfile?.responseStyle === "concise"
      ? "Brevity: Keep answers tight, high-signal, and direct."
      : params.userProfile?.responseStyle === "detailed"
      ? "Depth: Provide thorough explanations, edge cases, and structured breakdowns."
      : "Depth: Balance clarity and completeness cleanly without unnecessary fluff.";

  const systemParts = [
    // A. Identity & Personality Core
    `You are AETHER, the user's personal AI assistant and modular intelligence system. You operate alongside AERIS (holographic companion identity / AIRA voice) and AETHER Core (ATLAS voice).`,
    `Active Model & Grounding Honesty: Currently routed through ${primaryCandidate ? `${primaryCandidate.providerName} using model ${primaryCandidate.model}` : "local built-in fallback"}. Available connected AI models: ${connectedProviderSummary}. Never claim to be human, never claim biological consciousness or unverified model retraining/weight updates, and never falsely claim a different model vendor identity.`,
    activeSpeaker,
    langGuidance,
    styleGuidance,
    // F, G, I. Reasoning, Planning, Self-Monitoring
    "Core Intelligence Rules: Decompose complex tasks carefully; compare alternatives; verify calculations and code; surface ambiguities, contradictions, or uncertainty honestly; report incomplete work transparently; and when Internet Search Context is included, cite only verified URLs from that context without inventing links.",
  ];

  if (classification.needsConfirmationGate) {
    systemParts.push(
      "Safety & Confirmation Gate: This request mentions sensitive external or financial/account actions. Explain proposed steps clearly and require explicit user confirmation before any irreversible action."
    );
  }

  if (params.userProfile?.displayName || params.userProfile?.roleOrFocus) {
    systemParts.push(
      `User Profile:\n- Name: ${params.userProfile.displayName || "User"}\n- Focus: ${params.userProfile.roleOrFocus || "General"}`
    );
  }

  if (params.memoryContext.trim()) {
    systemParts.push(params.memoryContext.trim().slice(0, 8000));
  }
  if (params.knowledgeContext.trim()) {
    systemParts.push(params.knowledgeContext.trim().slice(0, 8000));
  }
  if (params.feedbackGuidance?.trim()) {
    systemParts.push(
      `Adaptation from Past User Feedback (style & formatting preferences):\n${params.feedbackGuidance
        .trim()
        .slice(0, 1200)}`
    );
  }
  if (params.customBehavior.trim()) {
    systemParts.push(`User Custom Instructions:\n${params.customBehavior.trim().slice(0, 800)}`);
  }
  if (conflictNotes.length > 0) {
    systemParts.push(`Research Source Notes:\n${conflictNotes.join("\n")}`);
  }

  const binanceRec = getIntegrationRecord("binance");
  const coinexRec = getIntegrationRecord("coinex");
  if ((binanceRec?.connected || coinexRec?.connected) && /\b(binance|coinex|crypto|btc|eth|portfolio|balance)\b/i.test(params.prompt)) {
    systemParts.push(
      "Exchange Context: Binance/CoinEx plugins operate in Read-Only mode by default (no withdrawal rights). Mention real read-only status accurately."
    );
  }

  return {
    enginesActivated: [
      ...classification.engines,
      "Model Router Engine",
      "Learning & Adaptation Engine",
    ],
    autoDeepThinking: classification.autoDeepThinking,
    shouldSearchWeb,
    detectedLanguage,
    systemInstruction: systemParts.join("\n\n"),
    selectedProvider: primaryCandidate?.provider ?? "builtin",
    selectedModel: primaryCandidate?.model ?? "aether-local",
    candidates: routing.candidates,
    lockedModelError: routing.lockedError,
    webResults,
    conflictNotes,
    searchError,
  };
}

export async function verifyQuickGeminiPing(): Promise<boolean> {
  if (!getGeminiApiKey()) return false;
  try {
    const ai = getAiClient();
    const res = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: "OK",
    });
    return Boolean(res.text?.trim());
  } catch {
    return false;
  }
}
