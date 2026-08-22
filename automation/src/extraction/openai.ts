import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { buildExtractionPrompt, extractedSignalSchema, validateExtractedSignal } from "@/lib/radar/extraction";
import type { Env } from "../types";

export async function extractSignal(env: Env, sourceText: string) {
  if (!env.OPENAI_API_KEY) return { ok: false as const, reason: "openai_api_key_missing" };
  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  const response = await client.responses.parse({
    model: env.OPENAI_SIGNAL_MODEL || "gpt-5.6-luna",
    input: buildExtractionPrompt(sourceText),
    text: { format: zodTextFormat(extractedSignalSchema, "sales_radar_signal") }
  });
  return validateExtractedSignal(sourceText, response.output_parsed);
}
