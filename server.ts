import "dotenv/config";
import express from "express";
import path from "node:path";
import { createServer as createViteServer } from "vite";
import {
  type Content,
  type FunctionDeclaration,
  type Part,
  ThinkingLevel,
  Type,
} from "@google/genai";
import { getAiClient, getGeminiApiKey } from "./server/gemini.ts";
import {
  checkWorkspaceDiagnostics,
  executeSandboxCommand,
  type SandboxFile,
} from "./server/sandbox.ts";
import { type WebSearchResult } from "./server/webSearch.ts";
import { generateBuiltinResponse } from "./server/localAssistant.ts";
import {
  formatFriendlyAiError,
  getOpenAiApiKey,
  getProviderHealth,
  runLiveSearchWithSynthesis,
} from "./server/aiProviders.ts";
import {
  clearPluginLogs,
  connectIntegration,
  disconnectIntegration,
  discoverProviderModels,
  fetchExchangeReadOnlySummary,
  getPluginLogs,
  getIntegrationRecord,
  type IntegrationPermissions,
  type IntegrationProviderId,
  listIntegrations,
  testIntegrationConnection,
  toggleIntegrationEnabled,
  updateIntegrationPermissions,
} from "./server/integrationsVault.ts";
import {
  getVoiceSystemStatus,
  synthesizeVoiceSpeech,
  type VoiceEmotion,
  type VoiceIdentityId,
  type VoiceLanguage,
  type VoiceProviderId,
} from "./server/voiceEngine.ts";
import {
  INTELLIGENCE_SUBSYSTEMS,
  orchestrateIntelligenceTurn,
  type UserProfileContextInput,
} from "./server/intelligenceCore.ts";
import {
  type ChatAttachmentInput,
  type ChatMessageInput,
  executeRoutedChat,
  listAvailableAiModels,
  type ModelRouterPreference,
} from "./server/modelRouter.ts";

const PORT = Number(process.env.PORT ?? 3000);
const IS_PROD = process.env.NODE_ENV === "production";

interface GroundingSource {
  title: string;
  uri: string;
}

function writeSse(
  res: express.Response,
  event: string,
  payload: Record<string, unknown>
): void {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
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
    const textBody =
      typeof msg.content === "string"
        ? msg.content
        : typeof (msg as unknown as { text?: string }).text === "string"
        ? (msg as unknown as { text: string }).text
        : "";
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

function validateGitHubIdentifier(value: string, label: string): string {
  const trimmed = value.trim();
  if (!/^[a-zA-Z0-9._-]{1,100}$/.test(trimmed)) {
    throw new Error(`Invalid GitHub ${label}.`);
  }
  return trimmed;
}

function parseGitHubRepoSlug(input: string): { owner: string; repo: string } {
  const trimmed = input.trim().replace(/\.git$/i, "").replace(/\/+$/, "");
  const urlMatch = trimmed.match(
    /^https?:\/\/github\.com\/([a-zA-Z0-9._-]+)\/([a-zA-Z0-9._-]+)(?:\/.*)?$/i
  );
  if (urlMatch) {
    return {
      owner: validateGitHubIdentifier(urlMatch[1], "owner"),
      repo: validateGitHubIdentifier(urlMatch[2], "repo"),
    };
  }
  const parts = trimmed.split("/");
  if (parts.length === 2) {
    return {
      owner: validateGitHubIdentifier(parts[0], "owner"),
      repo: validateGitHubIdentifier(parts[1], "repo"),
    };
  }
  throw new Error(
    "Enter a repository as 'owner/repo' or 'https://github.com/owner/repo'."
  );
}

function sanitizeWorkspacePath(rawPath: string): string {
  const cleaned = rawPath.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!cleaned || cleaned.includes("..")) {
    throw new Error(`Invalid file path: ${rawPath}`);
  }
  return cleaned;
}

async function createApp(): Promise<express.Express> {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  // Health & Provider Status
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(getGeminiApiKey()),
      runtime: "node",
      provider: getProviderHealth(),
      subsystems: INTELLIGENCE_SUBSYSTEMS,
    });
  });

  // Dual Voice System Status (AIRA & ATLAS + Real Provider Connectivity)
  app.get("/api/voice/status", (_req, res) => {
    res.json({
      ok: true,
      ...getVoiceSystemStatus(),
    });
  });

  // Live Web Search Endpoint
  app.post("/api/search", async (req, res) => {
    try {
      const { query } = req.body as { query?: string };
      if (!query || !query.trim()) {
        res.status(400).json({ error: "Search query is required." });
        return;
      }
      const data = await runLiveSearchWithSynthesis(query.trim());
      res.json(data);
    } catch (err) {
      const info = formatFriendlyAiError(err);
      res.status(info.status).json({ error: info.friendlyMessage });
    }
  });

  // Unified AETHER Chat Endpoint (Intelligence Core + Model Router + Search + Memory + Cancellation)
  app.post("/api/chat", async (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const requestAbort = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) {
        requestAbort.abort();
      }
    });

    try {
      const {
        messages,
        deepThinking = false,
        webSearch = true,
        forceWebSearch = false,
        memoryContext = "",
        knowledgeContext = "",
        customBehavior = "",
        feedbackGuidance = "",
        userProfile,
        modelRouterPref,
        forceOffline = false,
        voiceIdentity = "aira",
      } = req.body as {
        messages?: ChatMessageInput[];
        deepThinking?: boolean;
        webSearch?: boolean;
        forceWebSearch?: boolean;
        memoryContext?: string;
        knowledgeContext?: string;
        customBehavior?: string;
        feedbackGuidance?: string;
        userProfile?: UserProfileContextInput;
        modelRouterPref?: ModelRouterPreference;
        forceOffline?: boolean;
        voiceIdentity?: VoiceIdentityId;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        writeSse(res, "error", { error: "Messages array is required." });
        res.end();
        return;
      }

      const lastUserEntry = [...messages].reverse().find((m) => m.role === "user");
      const lastUserMsg =
        typeof lastUserEntry?.content === "string"
          ? lastUserEntry.content
          : typeof (lastUserEntry as unknown as { text?: string })?.text === "string"
          ? (lastUserEntry as unknown as { text: string }).text
          : "";
      const hasAttachments = Boolean(lastUserEntry?.attachments?.length);
      const hasImages = Boolean(
        lastUserEntry?.attachments?.some((a) => a.mimeType?.startsWith("image/"))
      );

      const plan = await orchestrateIntelligenceTurn({
        prompt: lastUserMsg,
        deepThinking,
        webSearch,
        forceWebSearch,
        hasAttachments,
        hasImages,
        memoryContext,
        knowledgeContext,
        customBehavior,
        feedbackGuidance,
        userProfile,
        modelRouterPref,
        forceOffline,
        voiceIdentity,
        signal: requestAbort.signal,
      });

      if (requestAbort.signal.aborted) {
        res.end();
        return;
      }

      if (plan.lockedModelError) {
        writeSse(res, "error", { error: plan.lockedModelError });
        res.end();
        return;
      }

      const liveResults: WebSearchResult[] = plan.webResults;
      const searchFailureMessage: string | null = plan.searchError ?? null;

      if (liveResults.length > 0) {
        const sources: GroundingSource[] = liveResults.map((r) => ({
          title: r.title,
          uri: r.url,
        }));
        writeSse(res, "grounding", {
          sources,
          conflictNotes: plan.conflictNotes,
        });
      } else if (searchFailureMessage) {
        writeSse(res, "search_error", {
          error: searchFailureMessage,
          query: lastUserMsg,
        });
      }

      const webContextBlock =
        liveResults.length > 0
          ? `[Live Internet Search Context for this query]\n${liveResults
              .map(
                (r, idx) =>
                  `[${idx + 1}] ${r.title} (${r.source})\nURL: ${r.url}\nSnippet: ${r.snippet}`
              )
              .join("\n\n")}`
          : "";

      const isLocked = modelRouterPref?.mode === "locked";
      for (const candidate of plan.candidates) {
        if (requestAbort.signal.aborted) {
          res.end();
          return;
        }
        try {
          writeSse(res, "meta", {
            providerMode: `online-${candidate.provider}`,
            activeProvider: candidate.provider,
            activeProviderName: candidate.providerName,
            activeModel: candidate.model,
            detectedLanguage: plan.detectedLanguage,
            enginesUsed: plan.enginesActivated,
          });

          await executeRoutedChat({
            provider: candidate.provider,
            model: candidate.model,
            systemInstruction: plan.systemInstruction,
            messages,
            webContext: webContextBlock,
            autoDeepThinking: plan.autoDeepThinking,
            signal: requestAbort.signal,
            onThought: (text) => writeSse(res, "thought", { text }),
            onChunk: (text) => writeSse(res, "chunk", { text }),
          });

          writeSse(res, "done", {});
          res.end();
          return;
        } catch (err) {
          if (requestAbort.signal.aborted) {
            res.end();
            return;
          }
          // If the user explicitly locked a model, do NOT silently switch to another model!
          if (isLocked) {
            const info = formatFriendlyAiError(err);
            writeSse(res, "error", {
              error: `${candidate.providerName} (${candidate.model}) failed: ${info.friendlyMessage}`,
            });
            res.end();
            return;
          }
          // Otherwise Auto Router tries the next available connected candidate
        }
      }

      // Built-in Fallback (with Live Web Results if fetched)
      writeSse(res, "meta", {
        providerMode:
          liveResults.length > 0 ? "online-web-fallback" : "offline-builtin",
        activeProvider: "builtin",
        activeProviderName: "Local Fallback",
        activeModel: "aether-local",
        detectedLanguage: plan.detectedLanguage,
        enginesUsed: plan.enginesActivated,
      });
      const builtInText = generateBuiltinResponse(lastUserMsg, liveResults);
      writeSse(res, "chunk", { text: builtInText });
      if (searchFailureMessage) {
        writeSse(res, "chunk", {
          text: `\n\n*${searchFailureMessage}*`,
        });
      }
      writeSse(res, "done", {});
      res.end();
    } catch (err) {
      if (!requestAbort.signal.aborted) {
        const info = formatFriendlyAiError(err);
        writeSse(res, "error", { error: info.friendlyMessage });
      }
      res.end();
    }
  });

  // Real Image Generation & Editing Endpoint
  app.post("/api/images/generate", async (req, res) => {
    try {
      const {
        prompt,
        aspectRatio = "1:1",
        sourceImageBase64,
        sourceMimeType,
      } = req.body as {
        prompt?: string;
        aspectRatio?: string;
        sourceImageBase64?: string;
        sourceMimeType?: string;
      };

      if (!prompt || !prompt.trim()) {
        res.status(400).json({ error: "Image prompt is required." });
        return;
      }

      const validAspects = ["1:1", "2:3", "3:2", "3:4", "4:3", "9:16", "16:9"];
      const safeAspect = validAspects.includes(aspectRatio) ? aspectRatio : "1:1";

      // 1. Try connected OpenAI image generation if user configured OpenAI in Integrations
      const openAiKey = getOpenAiApiKey();
      const openAiRec = getIntegrationRecord("openai");
      if (
        openAiKey &&
        openAiRec?.connected &&
        openAiRec.permissions.generateContent &&
        !sourceImageBase64
      ) {
        const sizeMap: Record<string, string> = {
          "1:1": "1024x1024",
          "16:9": "1792x1024",
          "9:16": "1024x1792",
        };
        const oaiResp = await fetch("https://api.openai.com/v1/images/generations", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${openAiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "dall-e-3",
            prompt: prompt.trim(),
            n: 1,
            size: sizeMap[safeAspect] ?? "1024x1024",
            response_format: "b64_json",
          }),
        });
        if (oaiResp.ok) {
          const oaiJson = (await oaiResp.json()) as {
            data?: Array<{ b64_json?: string; revised_prompt?: string }>;
          };
          const b64 = oaiJson.data?.[0]?.b64_json;
          if (b64) {
            res.json({
              dataUrl: `data:image/png;base64,${b64}`,
              mimeType: "image/png",
              aspectRatio: safeAspect,
              caption: oaiJson.data?.[0]?.revised_prompt || prompt.trim(),
            });
            return;
          }
        }
      }

      // 2. Try Gemini image model (gemini-3.1-flash-lite-image) when supported by active key
      if (!getGeminiApiKey()) {
        res.status(400).json({
          error:
            "Image generation requires a connected image model (a billing-enabled Gemini key or an OpenAI integration).",
        });
        return;
      }

      const ai = getAiClient();
      const parts: Part[] = [];
      if (sourceImageBase64 && sourceMimeType) {
        parts.push({
          inlineData: {
            data: sourceImageBase64,
            mimeType: sourceMimeType,
          },
        });
      }
      parts.push({ text: prompt.trim() });

      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite-image",
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio: safeAspect,
          },
        },
      });

      let imageDataUrl = "";
      let imageMime = "image/png";
      let caption = "";

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        const p = part as {
          thought?: boolean;
          inlineData?: { data?: string; mimeType?: string };
          text?: string;
        };
        if (p.thought) continue;
        if (p.inlineData?.data) {
          imageMime = p.inlineData.mimeType ?? "image/png";
          imageDataUrl = `data:${imageMime};base64,${p.inlineData.data}`;
        } else if (p.text) {
          caption += p.text;
        }
      }

      if (!imageDataUrl) {
        res.status(502).json({
          error: "The image service responded without an image asset.",
        });
        return;
      }

      res.json({
        dataUrl: imageDataUrl,
        mimeType: imageMime,
        aspectRatio: safeAspect,
        caption: caption.trim() || prompt.trim(),
      });
    } catch (err) {
      const info = formatFriendlyAiError(err);
      res.status(info.status).json({
        error: info.isQuotaOrAuth
          ? "Image generation requires an active billing-enabled Gemini image key or a connected OpenAI integration in Plugins & Integrations."
          : info.friendlyMessage,
      });
    }
  });

  // Dual Voice Text-to-Speech Endpoint (AIRA & ATLAS + Multi-Provider)
  app.post("/api/tts", async (req, res) => {
    try {
      const {
        text,
        voiceIdentity = "aira",
        voiceName,
        provider = "auto",
        language = "auto",
        emotion = "adaptive",
        speed = 1,
        pitch,
      } = req.body as {
        text?: string;
        voiceIdentity?: VoiceIdentityId;
        voiceName?: string;
        provider?: VoiceProviderId;
        language?: VoiceLanguage;
        emotion?: VoiceEmotion;
        speed?: number;
        pitch?: number;
      };

      if (!text || !text.trim()) {
        res.status(400).json({ error: "Text is required for speech playback." });
        return;
      }

      const resolvedIdentity: VoiceIdentityId =
        voiceIdentity === "atlas" || voiceName === "Charon" ? "atlas" : "aira";

      const result = await synthesizeVoiceSpeech({
        text,
        voiceIdentity: resolvedIdentity,
        provider,
        language,
        emotion,
        speed,
        pitch,
      });

      res.json(result);
    } catch (err) {
      const status =
        typeof (err as { statusCode?: number }).statusCode === "number"
          ? (err as { statusCode: number }).statusCode
          : 500;
      const msg = err instanceof Error ? err.message : "TTS failed.";
      res.status(status).json({ error: msg });
    }
  });

  // Audio Transcription endpoint (gemini-3.5-transcribe)
  app.post("/api/transcribe", async (req, res) => {
    try {
      const { audioBase64, mimeType = "audio/webm" } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };
      if (!audioBase64) {
        res.status(400).json({ error: "Audio payload is required." });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: "Transcribe the spoken words accurately. Return only the transcribed text with proper punctuation.",
            },
          ],
        },
      });

      res.json({ text: (response.text ?? "").trim() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Transcription failed.";
      res.status(500).json({ error: msg });
    }
  });

  // Plugins & Integrations Secure Vault API
  app.get("/api/integrations", (_req, res) => {
    res.json({ integrations: listIntegrations() });
  });

  app.post("/api/integrations/connect", (req, res) => {
    try {
      const { id, apiKey, apiSecret, endpointUrl, modelName, permissions } =
        req.body as {
          id?: IntegrationProviderId;
          apiKey?: string;
          apiSecret?: string;
          endpointUrl?: string;
          modelName?: string;
          permissions?: Partial<IntegrationPermissions>;
        };
      if (!id) {
        res.status(400).json({ error: "Integration id is required." });
        return;
      }
      const item = connectIntegration({
        id,
        apiKey,
        apiSecret,
        endpointUrl,
        modelName,
        permissions,
      });
      res.json({ integration: item });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to connect integration.";
      res.status(400).json({ error: msg });
    }
  });

  app.post("/api/integrations/permissions", (req, res) => {
    try {
      const { id, permissions, modelName } = req.body as {
        id?: IntegrationProviderId;
        permissions?: Partial<IntegrationPermissions>;
        modelName?: string;
      };
      if (!id || !permissions) {
        res.status(400).json({ error: "Integration id and permissions are required." });
        return;
      }
      const item = updateIntegrationPermissions(id, permissions, modelName);
      res.json({ integration: item });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update permissions.";
      res.status(400).json({ error: msg });
    }
  });

  app.post("/api/integrations/disconnect", (req, res) => {
    try {
      const { id } = req.body as { id?: IntegrationProviderId };
      if (!id) {
        res.status(400).json({ error: "Integration id is required." });
        return;
      }
      const item = disconnectIntegration(id);
      res.json({ integration: item });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to disconnect.";
      res.status(400).json({ error: msg });
    }
  });

  app.post("/api/integrations/test", async (req, res) => {
    try {
      const { id } = req.body as { id?: IntegrationProviderId };
      if (!id) {
        res.status(400).json({ error: "Integration id is required." });
        return;
      }
      const item = await testIntegrationConnection(id);
      res.json({
        ok: item.lastTestStatus === "ok",
        message: item.lastTestMessage,
        integration: item,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Connection test failed.";
      res.status(400).json({ error: msg });
    }
  });

  app.post("/api/integrations/toggle", (req, res) => {
    try {
      const { id, enabled } = req.body as {
        id?: IntegrationProviderId;
        enabled?: boolean;
      };
      if (!id || typeof enabled !== "boolean") {
        res.status(400).json({ error: "Integration id and enabled boolean are required." });
        return;
      }
      const item = toggleIntegrationEnabled(id, enabled);
      res.json({ integration: item });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Toggle failed.";
      res.status(400).json({ error: msg });
    }
  });

  app.post("/api/integrations/delete", (req, res) => {
    try {
      const { id } = req.body as { id?: IntegrationProviderId };
      if (!id) {
        res.status(400).json({ error: "Integration id is required." });
        return;
      }
      const item = disconnectIntegration(id);
      res.json({ integration: item });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Delete failed.";
      res.status(400).json({ error: msg });
    }
  });

  // Model Router & Live Model Discovery Endpoints
  app.get("/api/models/router", (_req, res) => {
    res.json({ models: listAvailableAiModels() });
  });

  app.get("/api/models/list/:id", async (req, res) => {
    try {
      const id = req.params.id as IntegrationProviderId;
      const result = await discoverProviderModels(id);
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to list models.";
      res.status(400).json({ error: msg, models: [], live: false });
    }
  });

  // Plugin Audit Logs & Read-Only Exchange Data Endpoints
  app.get("/api/plugins/logs", (_req, res) => {
    res.json({ logs: getPluginLogs() });
  });

  app.delete("/api/plugins/logs", (_req, res) => {
    clearPluginLogs();
    res.json({ ok: true });
  });

  app.get("/api/plugins/exchange/:id/summary", async (req, res) => {
    try {
      const id = req.params.id;
      if (id !== "binance" && id !== "coinex") {
        res.status(400).json({ error: "Unsupported exchange." });
        return;
      }
      const symbol = String(req.query.symbol ?? "BTCUSDT");
      const summary = await fetchExchangeReadOnlySummary(id, symbol);
      res.json(summary);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Exchange read failed.";
      res.status(403).json({ error: msg });
    }
  });

  // Sandbox static diagnostics
  app.post("/api/sandbox/check", async (req, res) => {
    try {
      const { files } = req.body as { files?: SandboxFile[] };
      if (!Array.isArray(files)) {
        res.status(400).json({ error: "files array is required." });
        return;
      }
      const diagnostics = await checkWorkspaceDiagnostics(files);
      res.json({ diagnostics });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Diagnostic check failed.";
      res.status(500).json({ error: msg });
    }
  });

  // Sandbox command execution
  app.post("/api/sandbox/exec", async (req, res) => {
    try {
      const { command, files } = req.body as {
        command?: string;
        files?: SandboxFile[];
      };
      if (!command || !Array.isArray(files)) {
        res.status(400).json({ error: "command and files are required." });
        return;
      }
      const result = await executeSandboxCommand(command, files);
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Execution failed.";
      res.status(500).json({ error: msg });
    }
  });

  // Autonomous AI Coding Agent
  app.post("/api/coding-agent", async (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    let clientAborted = false;
    res.on("close", () => {
      if (!res.writableEnded) {
        clientAborted = true;
      }
    });

    try {
      const {
        prompt,
        history = [],
        files = [],
        openFilePath = "",
        previewErrors = [],
        projectType = "web",
      } = req.body as {
        prompt?: string;
        history?: Array<{ role: "user" | "assistant"; content: string }>;
        files?: SandboxFile[];
        openFilePath?: string;
        previewErrors?: string[];
        projectType?: string;
      };

      if (!prompt || !prompt.trim()) {
        writeSse(res, "error", { error: "Prompt is required." });
        res.end();
        return;
      }

      const workspaceMap = new Map<string, string>();
      for (const f of files) {
        try {
          const clean = sanitizeWorkspacePath(f.path);
          workspaceMap.set(clean, f.content);
        } catch {
          // Skip invalid paths
        }
      }

      const agentTools: FunctionDeclaration[] = [
        {
          name: "list_files",
          description: "List all file paths currently in the Code Editor workspace.",
          parameters: { type: Type.OBJECT, properties: {} },
        },
        {
          name: "read_file",
          description: "Read the full contents of a file in the workspace.",
          parameters: {
            type: Type.OBJECT,
            properties: {
              path: { type: Type.STRING, description: "Relative file path." },
            },
            required: ["path"],
          },
        },
        {
          name: "write_file",
          description:
            "Create a new file or write complete contents in the Code Editor workspace (creates parent folders automatically). Prefer patch_file for small edits to existing files.",
          parameters: {
            type: Type.OBJECT,
            properties: {
              path: { type: Type.STRING, description: "Relative file path." },
              content: { type: Type.STRING, description: "Complete file contents." },
            },
            required: ["path", "content"],
          },
        },
        {
          name: "patch_file",
          description:
            "Surgically replace exact target text in an existing file without touching unrelated code.",
          parameters: {
            type: Type.OBJECT,
            properties: {
              path: { type: Type.STRING, description: "Relative file path." },
              oldText: { type: Type.STRING, description: "Exact existing snippet." },
              newText: { type: Type.STRING, description: "Replacement snippet." },
            },
            required: ["path", "oldText", "newText"],
          },
        },
        {
          name: "delete_file",
          description: "Delete a file from the workspace.",
          parameters: {
            type: Type.OBJECT,
            properties: {
              path: { type: Type.STRING, description: "Relative file path." },
            },
            required: ["path"],
          },
        },
        {
          name: "check_diagnostics",
          description:
            "Check static syntax, JSON, HTML/inline-JS, JS/TS esbuild checks, and Python syntax checks.",
          parameters: { type: Type.OBJECT, properties: {} },
        },
        {
          name: "run_command",
          description:
            "Execute a command in the integrated terminal ('ls', 'lint', 'test', 'node <file>', 'tsx <file>', 'python3 <file>').",
          parameters: {
            type: Type.OBJECT,
            properties: {
              command: { type: Type.STRING, description: "Command to run." },
            },
            required: ["command"],
          },
        },
        {
          name: "refresh_preview",
          description: "Refresh Live Preview iframe after writing browser files.",
          parameters: {
            type: Type.OBJECT,
            properties: {
              entryFile: { type: Type.STRING, description: "Entry HTML file." },
            },
          },
        },
      ];

      const projectGuidanceMap: Record<string, string> = {
        website:
          "Target Project Type: Website — build responsive multi-section HTML/CSS/JS pages with semantic structure, crisp typography, accessible navigation, and working interactive forms.",
        web:
          "Target Project Type: Web Application — build a clean modular web app ('index.html', 'styles.css', 'app.js') with stateful interactive components, persistence, and unit tests.",
        game:
          "Target Project Type: Game — build a smooth 60fps HTML5 Canvas / Web Audio game with score, restart, keyboard & touch controls, and logic unit tests.",
        mobile:
          "Target Project Type: Mobile App — build a touch-first mobile web app with >=44px tap targets, bottom navigation or thumb controls, and responsive viewport layout.",
        node:
          "Target Project Type: Node.js / TypeScript — build clean modular '.ts' / '.js' files, 'package.json', and 'node:test' test files, and run them with 'tsx' / 'node' / 'test'.",
        python:
          "Target Project Type: Python — build clean modular '.py' scripts with main execution & unittest/assert checks and run them via 'python3 <file>'.",
      };

      const systemInstruction = [
        "You are AETHER, an autonomous software engineer inside the AETHER Code Editor.",
        projectGuidanceMap[projectType] ?? projectGuidanceMap.web,
        "WORKFLOW RULES:",
        "1. Read existing files first (list_files / read_file) before changing an existing project.",
        "2. Use patch_file for targeted updates to existing files, and write_file for new files or scaffolds.",
        "3. Always run check_diagnostics and relevant tests ('test' or runtime execution) after edits and fix any errors immediately.",
        "4. Call refresh_preview when updating browser-rendered projects (website, web, game, mobile).",
        "5. Respond concisely with the files changed, checks passed, and any clear explanation requested.",
      ].join("\n");

      const workspaceKeys = [...workspaceMap.keys()].sort();
      const contextBanner = [
        `Selected Project Type: ${projectType}`,
        `Open Tab: ${openFilePath || "(none)"}`,
        `Workspace Files (${workspaceKeys.length}): ${
          workspaceKeys.length > 24
            ? `${workspaceKeys.slice(0, 24).join(", ")} ... (+${workspaceKeys.length - 24} more via list_files)`
            : workspaceKeys.join(", ") || "(empty)"
        }`,
        previewErrors.length > 0
          ? `Preview Errors:\n${previewErrors.join("\n")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      const conversationContents: Content[] = [];
      for (const h of history.slice(-8)) {
        if (h.content.trim()) {
          conversationContents.push({
            role: h.role === "assistant" ? "model" : "user",
            parts: [{ text: h.content }],
          });
        }
      }
      conversationContents.push({
        role: "user",
        parts: [{ text: `${contextBanner}\n\nRequest:\n${prompt}` }],
      });

      if (!getGeminiApiKey()) {
        const fileArr: SandboxFile[] = [...workspaceMap.entries()].map(
          ([p, c]) => ({ path: p, content: c })
        );
        const diags = await checkWorkspaceDiagnostics(fileArr);
        writeSse(res, "diagnostics", { diagnostics: diags });
        writeSse(res, "agent_text", {
          text: `Checked ${fileArr.length} file(s): **${diags.length} issue(s)** found. Connect an AI provider key in environment secrets to enable autonomous code generation.`,
        });
        writeSse(res, "done", {});
        res.end();
        return;
      }

      const ai = getAiClient();
      const maxSteps = 12;

      for (let step = 0; step < maxSteps; step++) {
        if (clientAborted) break;
        const response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: conversationContents,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
            tools: [{ functionDeclarations: agentTools }],
          },
        });

        const candidateContent = response.candidates?.[0]?.content;
        const calls = response.functionCalls;

        if (response.text && response.text.trim()) {
          writeSse(res, "agent_text", { text: response.text });
        }

        if (!calls || calls.length === 0) break;
        if (candidateContent) conversationContents.push(candidateContent);

        const responseParts: Part[] = [];
        for (const call of calls) {
          const toolName = call.name ?? "unknown";
          const args = (call.args ?? {}) as Record<string, unknown>;
          writeSse(res, "tool_call", {
            name: toolName,
            args:
              toolName === "write_file"
                ? { path: args.path, bytes: String(args.content ?? "").length }
                : args,
          });

          let resultPayload: Record<string, unknown> = {};
          try {
            if (toolName === "list_files") {
              resultPayload = { files: [...workspaceMap.keys()].sort() };
            } else if (toolName === "read_file") {
              const p = sanitizeWorkspacePath(String(args.path ?? ""));
              resultPayload = workspaceMap.has(p)
                ? { path: p, content: workspaceMap.get(p) }
                : { error: `File not found: ${p}` };
            } else if (toolName === "write_file") {
              const p = sanitizeWorkspacePath(String(args.path ?? ""));
              const content = String(args.content ?? "");
              workspaceMap.set(p, content);
              writeSse(res, "file_write", { path: p, content });
              resultPayload = { ok: true, path: p, bytes: content.length };
            } else if (toolName === "patch_file") {
              const p = sanitizeWorkspacePath(String(args.path ?? ""));
              const oldText = String(args.oldText ?? "");
              const newText = String(args.newText ?? "");
              const current = workspaceMap.get(p);
              if (current === undefined) {
                resultPayload = { error: `File not found: ${p}` };
              } else if (!oldText || !current.includes(oldText)) {
                resultPayload = { error: `Target snippet not found in ${p}.` };
              } else {
                const updated = current.replace(oldText, newText);
                workspaceMap.set(p, updated);
                writeSse(res, "file_write", { path: p, content: updated });
                resultPayload = { ok: true, path: p, bytes: updated.length };
              }
            } else if (toolName === "delete_file") {
              const p = sanitizeWorkspacePath(String(args.path ?? ""));
              const existed = workspaceMap.delete(p);
              if (existed) writeSse(res, "file_delete", { path: p });
              resultPayload = { ok: existed, path: p };
            } else if (toolName === "check_diagnostics") {
              const fileArr: SandboxFile[] = [...workspaceMap.entries()].map(
                ([p, c]) => ({ path: p, content: c })
              );
              const diagnostics = await checkWorkspaceDiagnostics(fileArr);
              writeSse(res, "diagnostics", { diagnostics });
              resultPayload = {
                errorCount: diagnostics.filter((d) => d.severity === "error").length,
                diagnostics,
              };
            } else if (toolName === "run_command") {
              const command = String(args.command ?? "");
              const fileArr: SandboxFile[] = [...workspaceMap.entries()].map(
                ([p, c]) => ({ path: p, content: c })
              );
              const execRes = await executeSandboxCommand(command, fileArr);
              writeSse(res, "terminal_log", { command, ...execRes });
              resultPayload = { ...execRes };
            } else if (toolName === "refresh_preview") {
              const entryFile = String(args.entryFile ?? "index.html");
              writeSse(res, "preview_refresh", { entryFile });
              resultPayload = { ok: true, entryFile };
            } else {
              resultPayload = { error: `Unknown tool: ${toolName}` };
            }
          } catch (toolErr) {
            resultPayload = {
              error: toolErr instanceof Error ? toolErr.message : "Tool execution failed",
            };
          }

          writeSse(res, "tool_result", {
            name: toolName,
            ok: !("error" in resultPayload),
          });
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: toolName,
              response: resultPayload,
            },
          });
        }

        conversationContents.push({ role: "user", parts: responseParts });
      }

      const finalFiles: SandboxFile[] = [...workspaceMap.entries()].map(
        ([p, c]) => ({ path: p, content: c })
      );
      const finalDiagnostics = await checkWorkspaceDiagnostics(finalFiles);
      writeSse(res, "diagnostics", { diagnostics: finalDiagnostics });
      writeSse(res, "done", {});
      res.end();
    } catch (err) {
      const info = formatFriendlyAiError(err);
      writeSse(res, "error", { error: info.friendlyMessage });
      res.end();
    }
  });

  // GitHub Integration endpoints (also reads stored token from backend vault if omitted)
  app.post("/api/github/user", async (req, res) => {
    try {
      const { token } = req.body as { token?: string };
      if (!token || !token.trim()) {
        res.status(400).json({ error: "GitHub Personal Access Token is required." });
        return;
      }
      const headers = {
        Authorization: `Bearer ${token.trim()}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "AETHER-IDE",
      };
      const userRes = await fetch("https://api.github.com/user", { headers });
      if (!userRes.ok) {
        res.status(userRes.status).json({ error: "Invalid GitHub token or unauthorized." });
        return;
      }
      const userData = (await userRes.json()) as { login: string; avatar_url?: string };
      const reposRes = await fetch(
        "https://api.github.com/user/repos?sort=updated&per_page=20",
        { headers }
      );
      const reposData = reposRes.ok
        ? ((await reposRes.json()) as Array<{
            full_name: string;
            default_branch: string;
            private: boolean;
          }>)
        : [];
      res.json({
        login: userData.login,
        avatarUrl: userData.avatar_url,
        repos: reposData.map((r) => ({
          fullName: r.full_name,
          defaultBranch: r.default_branch,
          isPrivate: r.private,
        })),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "GitHub lookup failed.";
      res.status(500).json({ error: msg });
    }
  });

  app.post("/api/github/import", async (req, res) => {
    try {
      const { repo, branch, token } = req.body as {
        repo?: string;
        branch?: string;
        token?: string;
      };
      if (!repo) {
        res.status(400).json({ error: "Repository slug or GitHub URL is required." });
        return;
      }
      const { owner, repo: repoName } = parseGitHubRepoSlug(repo);
      const headers: Record<string, string> = {
        Accept: "application/vnd.github+json",
        "User-Agent": "AETHER-IDE",
      };
      if (token?.trim()) headers.Authorization = `Bearer ${token.trim()}`;

      const metaRes = await fetch(
        `https://api.github.com/repos/${owner}/${repoName}`,
        { headers }
      );
      if (!metaRes.ok) {
        res.status(metaRes.status).json({
          error: `Repository '${owner}/${repoName}' could not be accessed (${metaRes.status}).`,
        });
        return;
      }
      const meta = (await metaRes.json()) as { default_branch: string };
      const targetBranch = branch?.trim()
        ? validateGitHubIdentifier(branch, "branch")
        : meta.default_branch;

      const treeRes = await fetch(
        `https://api.github.com/repos/${owner}/${repoName}/git/trees/${targetBranch}?recursive=1`,
        { headers }
      );
      if (!treeRes.ok) {
        res.status(treeRes.status).json({
          error: `Could not read branch '${targetBranch}' tree.`,
        });
        return;
      }
      const treeData = (await treeRes.json()) as {
        tree: Array<{ path: string; type: string; size?: number }>;
      };

      const textExt = new Set([
        ".ts",
        ".tsx",
        ".js",
        ".jsx",
        ".mjs",
        ".json",
        ".html",
        ".css",
        ".scss",
        ".md",
        ".txt",
        ".py",
        ".yml",
        ".yaml",
        ".toml",
        ".env.example",
        ".gitignore",
        ".svg",
      ]);

      const blobs = treeData.tree
        .filter((item) => {
          if (item.type !== "blob") return false;
          if ((item.size ?? 0) > 200_000) return false;
          if (item.path.includes("node_modules/") || item.path.includes("dist/")) {
            return false;
          }
          const ext = path.extname(item.path).toLowerCase();
          const base = path.basename(item.path).toLowerCase();
          return (
            textExt.has(ext) ||
            base === "dockerfile" ||
            base === "license" ||
            base === ".gitignore" ||
            base === ".env.example"
          );
        })
        .slice(0, 45);

      const importedFiles: SandboxFile[] = [];
      for (const blob of blobs) {
        const fileRes = await fetch(
          `https://api.github.com/repos/${owner}/${repoName}/contents/${blob.path
            .split("/")
            .map(encodeURIComponent)
            .join("/")}?ref=${encodeURIComponent(targetBranch)}`,
          { headers }
        );
        if (!fileRes.ok) continue;
        const fileJson = (await fileRes.json()) as {
          content?: string;
          encoding?: string;
        };
        if (fileJson.content && fileJson.encoding === "base64") {
          const decoded = Buffer.from(
            fileJson.content.replace(/\n/g, ""),
            "base64"
          ).toString("utf8");
          importedFiles.push({
            path: sanitizeWorkspacePath(blob.path),
            content: decoded,
          });
        }
      }

      res.json({
        owner,
        repo: repoName,
        branch: targetBranch,
        files: importedFiles,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "GitHub import failed.";
      res.status(400).json({ error: msg });
    }
  });

  app.post("/api/github/push", async (req, res) => {
    try {
      const { repo, branch = "main", message, files, token } = req.body as {
        repo?: string;
        branch?: string;
        message?: string;
        files?: SandboxFile[];
        token?: string;
      };
      if (!repo || !token?.trim() || !Array.isArray(files) || files.length === 0) {
        res.status(400).json({
          error: "Repository, GitHub token, and at least one file are required.",
        });
        return;
      }

      const { owner, repo: repoName } = parseGitHubRepoSlug(repo);
      const safeBranch = validateGitHubIdentifier(branch, "branch");
      const commitMessage =
        message?.trim() || "Update project files from AETHER Code Editor";

      const headers = {
        Authorization: `Bearer ${token.trim()}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "AETHER-IDE",
      };

      const refRes = await fetch(
        `https://api.github.com/repos/${owner}/${repoName}/git/ref/heads/${safeBranch}`,
        { headers }
      );
      if (!refRes.ok) {
        res.status(refRes.status).json({
          error: `Branch '${safeBranch}' not found on ${owner}/${repoName}.`,
        });
        return;
      }
      const refJson = (await refRes.json()) as { object: { sha: string } };
      const latestCommitSha = refJson.object.sha;

      const commitRes = await fetch(
        `https://api.github.com/repos/${owner}/${repoName}/git/commits/${latestCommitSha}`,
        { headers }
      );
      if (!commitRes.ok) {
        res.status(502).json({ error: "Failed to fetch base commit." });
        return;
      }
      const commitJson = (await commitRes.json()) as { tree: { sha: string } };

      const treeEntries: Array<{
        path: string;
        mode: string;
        type: string;
        sha: string;
      }> = [];

      for (const f of files.slice(0, 60)) {
        const cleanPath = sanitizeWorkspacePath(f.path);
        const blobRes = await fetch(
          `https://api.github.com/repos/${owner}/${repoName}/git/blobs`,
          {
            method: "POST",
            headers,
            body: JSON.stringify({ content: f.content, encoding: "utf-8" }),
          }
        );
        if (!blobRes.ok) continue;
        const blobJson = (await blobRes.json()) as { sha: string };
        treeEntries.push({
          path: cleanPath,
          mode: "100644",
          type: "blob",
          sha: blobJson.sha,
        });
      }

      const newTreeRes = await fetch(
        `https://api.github.com/repos/${owner}/${repoName}/git/trees`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            base_tree: commitJson.tree.sha,
            tree: treeEntries,
          }),
        }
      );
      if (!newTreeRes.ok) {
        res.status(502).json({ error: "Failed to create Git tree." });
        return;
      }
      const newTreeJson = (await newTreeRes.json()) as { sha: string };

      const newCommitRes = await fetch(
        `https://api.github.com/repos/${owner}/${repoName}/git/commits`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            message: commitMessage,
            tree: newTreeJson.sha,
            parents: [latestCommitSha],
          }),
        }
      );
      if (!newCommitRes.ok) {
        res.status(502).json({ error: "Failed to create Git commit." });
        return;
      }
      const newCommitJson = (await newCommitRes.json()) as {
        sha: string;
        html_url: string;
      };

      const updateRefRes = await fetch(
        `https://api.github.com/repos/${owner}/${repoName}/git/refs/heads/${safeBranch}`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({ sha: newCommitJson.sha }),
        }
      );
      if (!updateRefRes.ok) {
        res.status(502).json({ error: "Failed to update branch ref." });
        return;
      }

      res.json({
        ok: true,
        commitSha: newCommitJson.sha,
        commitUrl: newCommitJson.html_url,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "GitHub push failed.";
      res.status(400).json({ error: msg });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  return app;
}

createApp().then((app) => {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AETHER server running on http://0.0.0.0:${PORT}`);
  });
});
