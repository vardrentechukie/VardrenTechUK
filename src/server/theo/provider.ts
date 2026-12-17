import "server-only";
import { FunctionCallingConfigMode, GoogleGenAI, type Content, type Part } from "@google/genai";
import type { TheoConfig } from "@/domain/theo/config";

/**
 * The model provider. One interface, two Google routes chosen by configuration:
 *  - vertex:           Vertex AI in a named region (for example europe-west2, London). The route for live customer data.
 *  - gemini-developer: the Gemini Developer API with an API key. For development and synthetic data only; config.ts refuses it in live mode.
 * No grounding, search, file or caching features are used. Credentials are read from the server environment and never leave it.
 */
export type ModelMessage = Content;
export type ModelRequest = {
  system: string;
  contents: ModelMessage[];
  tools: { name: string; description: string; parametersJsonSchema: unknown }[];
  maxOutputTokens: number;
  signal?: AbortSignal;
};
export type ModelEvent =
  | { type: "text"; text: string }
  | { type: "done"; parts: Part[]; calls: { name: string; args: unknown }[]; inputTokens: number; outputTokens: number };
export interface TheoModel { stream(request: ModelRequest): AsyncGenerator<ModelEvent>; }

export class ProviderError extends Error {
  constructor(readonly kind: "unavailable" | "rejected" | "misconfigured", message: string) { super(message); }
}

type Ready = Extract<TheoConfig, { ready: true }>;

function client(config: Ready, env: Record<string, string | undefined>) {
  if (config.provider === "vertex") {
    let credentials: Record<string, unknown> | undefined;
    if (env.THEO_VERTEX_CREDENTIALS_JSON) {
      try { credentials = JSON.parse(env.THEO_VERTEX_CREDENTIALS_JSON); } catch { throw new ProviderError("misconfigured", "Theo is not configured correctly."); }
    }
    return new GoogleGenAI({ vertexai: true, project: config.project, location: config.location, googleAuthOptions: credentials ? { credentials } : undefined, httpOptions: { timeout: 60_000 } });
  }
  return new GoogleGenAI({ apiKey: env.GEMINI_API_KEY, httpOptions: { timeout: 60_000 } });
}

export function createGeminiModel(config: Ready, env: Record<string, string | undefined> = process.env): TheoModel {
  const ai = client(config, env);
  return {
    async *stream(request) {
      let response;
      try {
        response = await ai.models.generateContentStream({
          model: config.model,
          contents: request.contents,
          config: {
            systemInstruction: request.system,
            temperature: 0.2,
            maxOutputTokens: request.maxOutputTokens,
            abortSignal: request.signal,
            tools: request.tools.length ? [{ functionDeclarations: request.tools }] : undefined,
            toolConfig: request.tools.length ? { functionCallingConfig: { mode: FunctionCallingConfigMode.AUTO } } : undefined,
            automaticFunctionCalling: { disable: true },
          },
        });
      } catch (error) { throw classify(error); }
      const parts: Part[] = [];
      const calls: { name: string; args: unknown }[] = [];
      let inputTokens = 0, outputTokens = 0;
      try {
        for await (const chunk of response) {
          if (chunk.usageMetadata) { inputTokens = chunk.usageMetadata.promptTokenCount ?? inputTokens; outputTokens = (chunk.usageMetadata.candidatesTokenCount ?? 0) + (chunk.usageMetadata.thoughtsTokenCount ?? 0) || outputTokens; }
          for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
            parts.push(part);
            if (part.functionCall?.name) calls.push({ name: part.functionCall.name, args: part.functionCall.args ?? {} });
            else if (part.text && !part.thought) yield { type: "text", text: part.text };
          }
        }
      } catch (error) { throw classify(error); }
      yield { type: "done", parts, calls, inputTokens, outputTokens };
    },
  };
}

function classify(error: unknown) {
  const status = typeof (error as { status?: unknown })?.status === "number" ? (error as { status: number }).status : 0;
  if (status === 400 || status === 403 || status === 404) return new ProviderError("rejected", "Theo could not answer that request.");
  return new ProviderError("unavailable", "Theo is temporarily unavailable.");
}
