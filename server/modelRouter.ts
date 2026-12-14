import {
  type Content,
  type Part,
  ThinkingLevel,
} from "@google/genai";
import { getAiClient, getGeminiApiKey } from "./gemini.ts";
import {
  getDecryptedSecret,
  getIntegrationRecord,
  incrementIntegrationUsage,
  type IntegrationProviderId,
  listIntegrations,
  recordPluginLog,
  redactSecrets,
  validateExternalEndpointUrl,
} from "./integrationsVault.ts";

export type AiChatProviderId =
  | "gemini"
  | "openai"
  | "anthropic"
  | "openrouter"
  | "groq"
  | "mistral"
  | "deepseek"
  | "opensource_llm";

export interface ChatAttachmentInput {
  name: string;
  mimeType: string;
  dataBase64?: string;
  textContent?: string;
}

export interface ChatMessageInput {
  role: "user" | "assistant";
  content: string;
  attachments?: ChatAttachmentInput[];
}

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

const AI_CHAT_PROVIDERS: AiChatProviderId[] = [
  "gemini",
  "openai",
  "anthropic",
  "openrouter",
  "groq",
  "mistral",
  "deepseek",
  "opensource_llm",
];

export function listAvailableAiModels(): RoutedModelCandidate[] {
  const all = listIntegrations();
  const out: RoutedModelCandidate[] = [];
  for (const id of AI_CHAT_PROVIDERS) {
    const item = all.find((x) => x.id === id);
    if (!item) continue;
    out.push({
      provider: id,
      providerName: item.name,
      model: item.modelName || getDefaultModelForProvider(id),
      connected: item.connected,
      enabled: item.enabled,
      supportsVision: id === "gemini" || id === "openai" || id === "anthropic" || id === "openrouter",
      supportsThinking: id === "gemini" || id === "deepseek" || id === "anthropic",
    });
  }
  return out;
}

export function getDefaultModelForProvider(id: AiChatProviderId): string {
  switch (id) {
    case "gemini":
      return "gemini-4-hydrogen";
    case "openai":
      return "gpt-4o-mini";
    case "anthropic":
      return "claude-3-7-sonnet-latest";
    case "openrouter":
      return "anthropic/claude-3.5-sonnet";
    case "groq":
      return "llama-3.3-70b-versatile";
    case "mistral":
      return "mistral-large-latest";
    case "deepseek":
      return "deepseek-chat";
    case "opensource_llm":
      return "meta-llama/Llama-3.3-70B-Instruct-Turbo";
  }
}

export function resolveModelCandidates(params: {
  preference?: ModelRouterPreference;
  hasImages: boolean;
  needsDeepThinking: boolean;
  isCoding: boolean;
  forceOffline: boolean;
}): {
  locked: boolean;
  candidates: Array<{ provider: AiChatProviderId; model: string; providerName: string }>;
  lockedError?: string;
} {
  if (params.forceOffline) {
    return { locked: false, candidates: [] };
  }

  const all = listIntegrations();
  const activeProviders = AI_CHAT_PROVIDERS.map((id) => {
    const rec = all.find((x) => x.id === id);
    const hasSecret =
      id === "gemini"
        ? Boolean(getGeminiApiKey() || getDecryptedSecret("gemini")?.apiKey)
        : id === "opensource_llm"
        ? Boolean(rec?.connected && rec?.endpointUrl)
        : Boolean(rec?.connected && getDecryptedSecret(id)?.apiKey);
    return {
      id,
      name: rec?.name ?? id,
      connected: hasSecret,
      enabled: rec?.enabled ?? true,
      canGenerate: rec?.permissions.generateContent ?? true,
      model: rec?.modelName || getDefaultModelForProvider(id),
    };
  });

  const pref = params.preference;
  if (pref?.mode === "locked" && pref.provider) {
    const target = activeProviders.find((p) => p.id === pref.provider);
    if (!target || !target.connected) {
      return {
        locked: true,
        candidates: [],
        lockedError: `Locked model provider '${target?.name ?? pref.provider}' is not connected. Connect its API key or switch Model Router to Auto.`,
      };
    }
    if (!target.enabled || !target.canGenerate) {
      return {
        locked: true,
        candidates: [],
        lockedError: `Locked model provider '${target.name}' is currently disabled or lacks Generate permission.`,
      };
    }
    return {
      locked: true,
      candidates: [
        {
          provider: target.id,
          providerName: target.name,
          model: pref.model?.trim() || target.model,
        },
      ],
    };
  }

  const usable = activeProviders.filter((p) => p.connected && p.enabled && p.canGenerate);
  if (usable.length === 0) {
    return { locked: false, candidates: [] };
  }

  // Score by task fit & latency bias
  const scored = usable
    .map((p) => {
      let score = 0;
      if (p.id === "gemini") score += 40;
      if (p.id === "openai") score += 34;
      if (p.id === "anthropic") score += 36;
      if (p.id === "openrouter") score += 28;
      if (p.id === "groq") score += pref?.speedBias === "fast" ? 45 : 26;
      if (p.id === "deepseek") score += params.needsDeepThinking || params.isCoding ? 38 : 24;
      if (p.id === "mistral") score += params.isCoding ? 30 : 22;
      if (params.hasImages && (p.id === "gemini" || p.id === "openai" || p.id === "anthropic")) {
        score += 25;
      }
      if (pref?.provider && p.id === pref.provider) score += 10;
      return { ...p, score };
    })
    .sort((a, b) => b.score - a.score);

  return {
    locked: false,
    candidates: scored.map((s) => ({
      provider: s.id,
      providerName: s.name,
      model: s.model,
    })),
  };
}

function buildGeminiContents(messages: ChatMessageInput[]): Content[] {
  const contents: Content[] = [];
  for (const msg of messages) {
    const parts: Part[] = [];
    if (msg.attachments && msg.attachments.length > 0) {
      for (const att of msg.attachments) {
        if (att.dataBase64 && att.mimeType) {
          parts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: att.dataBase64,
            },
          });
        } else if (att.textContent) {
          parts.push({
            text: `[Attached File: ${att.name}]\n\`\`\`\n${att.textContent.slice(0, 32000)}\n\`\`\``,
          });
        }
      }
    }
    const textBody = typeof msg.content === "string" ? msg.content : "";
    if (textBody.trim()) {
      parts.push({ text: textBody });
    }
    if (parts.length > 0) {
      contents.push({
        role: msg.role === "assistant" ? "model" : "user",
        parts,
      });
    }
  }
  return contents;
}

function buildOpenAiMessages(
  messages: ChatMessageInput[],
  systemInstruction: string,
  webContext?: string
): Array<{ role: "system" | "user" | "assistant"; content: unknown }> {
  const formatted: Array<{ role: "system" | "user" | "assistant"; content: unknown }> = [
    { role: "system", content: systemInstruction },
  ];

  messages.forEach((m, idx) => {
    const isLastUser = idx === messages.length - 1 && m.role === "user";
    let textBody = m.content || "";
    const imageParts: Array<{ type: "image_url"; image_url: { url: string } }> = [];

    if (m.attachments?.length) {
      const fileNotes: string[] = [];
      for (const att of m.attachments) {
        if (att.dataBase64 && att.mimeType.startsWith("image/")) {
          imageParts.push({
            type: "image_url",
            image_url: { url: `data:${att.mimeType};base64,${att.dataBase64}` },
          });
        } else if (att.textContent) {
          fileNotes.push(`[File ${att.name}]:\n${att.textContent.slice(0, 12000)}`);
        } else {
          fileNotes.push(`[Attached ${att.name}]`);
        }
      }
      if (fileNotes.length > 0) {
        textBody = `${fileNotes.join("\n")}\n\n${textBody}`.trim();
      }
    }

    if (isLastUser && webContext) {
      textBody = `${textBody}\n\n${webContext}`;
    }

    if (imageParts.length > 0) {
      formatted.push({
        role: m.role === "assistant" ? "assistant" : "user",
        content: [{ type: "text", text: textBody || "Analyze image." }, ...imageParts],
      });
    } else if (textBody.trim()) {
      formatted.push({
        role: m.role === "assistant" ? "assistant" : "user",
        content: textBody,
      });
    }
  });

  return formatted;
}

async function streamOpenAiCompatibleProvider(params: {
  providerId: AiChatProviderId;
  endpointBase: string;
  apiKey?: string;
  modelName: string;
  systemInstruction: string;
  messages: ChatMessageInput[];
  webContext?: string;
  signal?: AbortSignal;
  onChunk: (text: string) => void;
}): Promise<void> {
  const validated = validateExternalEndpointUrl(params.endpointBase);
  const cleanBase = validated.toString().replace(/\/+$/, "");
  const completionsUrl = cleanBase.endsWith("/chat/completions")
    ? cleanBase
    : cleanBase.endsWith("/v1")
    ? `${cleanBase}/chat/completions`
    : `${cleanBase}/v1/chat/completions`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (params.apiKey) headers.Authorization = `Bearer ${params.apiKey}`;
  if (params.providerId === "openrouter") {
    headers["HTTP-Referer"] = process.env.APP_URL || "https://aether.local";
    headers["X-Title"] = "AETHER Assistant";
  }

  const formattedMessages = buildOpenAiMessages(
    params.messages,
    params.systemInstruction,
    params.webContext
  );

  const timeoutCtrl = new AbortController();
  const timer = setTimeout(() => timeoutCtrl.abort(), 45000);
  const onParentAbort = () => timeoutCtrl.abort();
  params.signal?.addEventListener("abort", onParentAbort, { once: true });

  try {
    const resp = await fetch(completionsUrl, {
      method: "POST",
      headers,
      signal: timeoutCtrl.signal,
      body: JSON.stringify({
        model: params.modelName,
        messages: formattedMessages,
        stream: true,
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(
        `${params.providerId} HTTP ${resp.status}: ${redactSecrets(errText).slice(0, 160)}`
      );
    }

    const contentType = resp.headers.get("content-type") || "";
    if (!contentType.includes("text/event-stream") || !resp.body) {
      const json = (await resp.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = json.choices?.[0]?.message?.content?.trim();
      if (!text) throw new Error(`${params.providerId} returned empty output.`);
      params.onChunk(text);
      return;
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    let emitted = false;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        const payloadStr = line.slice(5).trim();
        if (!payloadStr || payloadStr === "[DONE]") continue;
        try {
          const chunkJson = JSON.parse(payloadStr) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const piece = chunkJson.choices?.[0]?.delta?.content;
          if (piece) {
            emitted = true;
            params.onChunk(piece);
          }
        } catch {
          // Ignore malformed SSE fragment
        }
      }
    }

    if (!emitted) {
      throw new Error(`${params.providerId} stream ended without content.`);
    }
  } finally {
    clearTimeout(timer);
    params.signal?.removeEventListener("abort", onParentAbort);
  }
}

async function streamAnthropicProvider(params: {
  apiKey: string;
  modelName: string;
  systemInstruction: string;
  messages: ChatMessageInput[];
  webContext?: string;
  signal?: AbortSignal;
  onChunk: (text: string) => void;
}): Promise<void> {
  const formattedMessages = params.messages.map((m, idx) => {
    const isLastUser = idx === params.messages.length - 1 && m.role === "user";
    let body = m.content || "";
    if (m.attachments?.length) {
      const notes = m.attachments
        .map((a) =>
          a.textContent
            ? `[File ${a.name}]:\n${a.textContent.slice(0, 12000)}`
            : `[Attached ${a.name}]`
        )
        .join("\n");
      body = `${notes}\n\n${body}`.trim();
    }
    if (isLastUser && params.webContext) {
      body = `${body}\n\n${params.webContext}`;
    }
    return {
      role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: body || "...",
    };
  });

  const timeoutCtrl = new AbortController();
  const timer = setTimeout(() => timeoutCtrl.abort(), 45000);
  const onParentAbort = () => timeoutCtrl.abort();
  params.signal?.addEventListener("abort", onParentAbort, { once: true });

  try {
    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": params.apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      signal: timeoutCtrl.signal,
      body: JSON.stringify({
        model: params.modelName || "claude-3-7-sonnet-latest",
        max_tokens: 4096,
        system: params.systemInstruction,
        messages: formattedMessages,
        stream: true,
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Anthropic HTTP ${resp.status}: ${redactSecrets(errText).slice(0, 160)}`);
    }

    if (!resp.body) throw new Error("Anthropic stream unavailable.");
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    let emitted = false;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const parsed = JSON.parse(payload) as {
            type?: string;
            delta?: { type?: string; text?: string };
          };
          if (parsed.type === "content_block_delta" && parsed.delta?.text) {
            emitted = true;
            params.onChunk(parsed.delta.text);
          }
        } catch {
          // Skip invalid SSE line
        }
      }
    }

    if (!emitted) throw new Error("Anthropic stream completed with no text.");
  } finally {
    clearTimeout(timer);
    params.signal?.removeEventListener("abort", onParentAbort);
  }
}

export async function executeRoutedChat(params: {
  provider: AiChatProviderId;
  model: string;
  systemInstruction: string;
  messages: ChatMessageInput[];
  webContext?: string;
  autoDeepThinking: boolean;
  signal?: AbortSignal;
  onThought?: (text: string) => void;
  onChunk: (text: string) => void;
}): Promise<void> {
  const startedAt = Date.now();

  try {
    if (params.provider === "gemini") {
      const ai = getAiClient();
      const contents = buildGeminiContents(params.messages);
      if (params.webContext) {
        const lastIdx = contents.length - 1;
        const lastContent = lastIdx >= 0 ? contents[lastIdx] : undefined;
        if (lastContent && lastContent.role === "user") {
          lastContent.parts = lastContent.parts ?? [];
          lastContent.parts.push({ text: `\n\n${params.webContext}` });
        }
      }

      const runGemini = async (modelToRun: string, withThinking: boolean) => {
        const config: {
          systemInstruction: string;
          thinkingConfig?: { thinkingLevel: ThinkingLevel; includeThoughts?: boolean };
        } = { systemInstruction: params.systemInstruction };

        if (withThinking && !modelToRun.includes("flash-lite")) {
          config.thinkingConfig = params.autoDeepThinking
            ? { thinkingLevel: ThinkingLevel.XHIGH, includeThoughts: true }
            : { thinkingLevel: ThinkingLevel.LOW };
        }

        const stream = await ai.models.generateContentStream({
          model: modelToRun,
          contents,
          config,
        });

        for await (const chunk of stream) {
          if (params.signal?.aborted) break;
          const parts = chunk.candidates?.[0]?.content?.parts;
          if (Array.isArray(parts)) {
            for (const part of parts) {
              const p = part as { text?: string; thought?: boolean };
              if (p.thought && p.text) {
                params.onThought?.(p.text);
              } else if (p.text) {
                params.onChunk(p.text);
              }
            }
          } else if (chunk.text) {
            params.onChunk(chunk.text);
          }
        }
      };

      try {
        await runGemini(params.model || "gemini-4-hydrogen", true);
      } catch (firstErr) {
        if (params.signal?.aborted) throw firstErr;
        // Safe fallback inside Gemini family only if requested default model failed
        if (params.model !== "gemini-3.5-flash-lite") {
          await runGemini("gemini-3.5-flash-lite", false);
        } else {
          throw firstErr;
        }
      }
    } else if (params.provider === "anthropic") {
      const secret = getDecryptedSecret("anthropic");
      if (!secret?.apiKey) throw new Error("Anthropic API key is missing.");
      await streamAnthropicProvider({
        apiKey: secret.apiKey,
        modelName: params.model,
        systemInstruction: params.systemInstruction,
        messages: params.messages,
        webContext: params.webContext,
        signal: params.signal,
        onChunk: params.onChunk,
      });
    } else {
      const rec = getIntegrationRecord(params.provider);
      const secret = getDecryptedSecret(params.provider);
      const defaultEndpoints: Partial<Record<AiChatProviderId, string>> = {
        openai: "https://api.openai.com/v1",
        openrouter: "https://openrouter.ai/api/v1",
        groq: "https://api.groq.com/openai/v1",
        mistral: "https://api.mistral.ai/v1",
        deepseek: "https://api.deepseek.com/v1",
      };
      const base = rec?.endpointUrl || defaultEndpoints[params.provider];
      if (!base) {
        throw new Error(`Endpoint URL missing for ${params.provider}.`);
      }
      if (!secret?.apiKey && params.provider !== "opensource_llm") {
        throw new Error(`API key missing for ${params.provider}.`);
      }
      await streamOpenAiCompatibleProvider({
        providerId: params.provider,
        endpointBase: base,
        apiKey: secret?.apiKey,
        modelName: params.model,
        systemInstruction: params.systemInstruction,
        messages: params.messages,
        webContext: params.webContext,
        signal: params.signal,
        onChunk: params.onChunk,
      });
    }

    incrementIntegrationUsage(params.provider);
    recordPluginLog({
      providerId: params.provider,
      action: "chat_completion",
      status: "ok",
      message: `Completed response using ${params.model}.`,
      latencyMs: Date.now() - startedAt,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Model execution error";
    recordPluginLog({
      providerId: params.provider,
      action: "chat_completion",
      status: "error",
      message: msg,
      latencyMs: Date.now() - startedAt,
    });
    throw err;
  }
}
