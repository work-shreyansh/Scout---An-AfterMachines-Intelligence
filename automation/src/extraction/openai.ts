import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { buildExtractionPrompt, extractedSignalSchema, validateExtractedSignal, type ExtractionPromptInstructions } from "@/lib/radar/extraction";
import type { Env } from "../types";

export async function extractSignal(env: Env, sourceText: string, instructions?: ExtractionPromptInstructions) {
  if (!env.OPENAI_API_KEY) return { ok: false as const, reason: "openai_api_key_missing" };
  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY, timeout: 25_000, maxRetries: 0 });
  const response = await client.responses.parse({
    model: env.OPENAI_SIGNAL_MODEL || "gpt-5.6-luna",
    input: buildExtractionPrompt(sourceText, instructions),
    text: { format: zodTextFormat(extractedSignalSchema, "sales_radar_signal") }
  }, { timeout: 25_000 });
  return validateExtractedSignal(sourceText, response.output_parsed);
}
