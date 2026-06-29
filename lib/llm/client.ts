// Wrapper around Mistral's chat.parse for schema-validated output. If the SDK
// doesn't hand back a parsed object we validate the raw content ourselves, and
// we retry once.

import { Mistral } from "@mistralai/mistralai";
import type { z } from "zod";
import { CRO_AREAS, type CroArea } from "../types";

export class MissingApiKeyError extends Error {
  constructor() {
    super(
      "MISTRAL_API_KEY is not set. Copy .env.local.example to .env.local and add your key.",
    );
    this.name = "MissingApiKeyError";
  }
}

export function getModel(): string {
  return process.env.MISTRAL_MODEL?.trim() || "mistral-large-latest";
}

function getClient(): Mistral {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) throw new MissingApiKeyError();
  return new Mistral({ apiKey });
}

// Pull a JSON object/array out of a possibly fenced response.
function extractJson(content: string): string {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const start = content.search(/[[{]/);
  const end = Math.max(content.lastIndexOf("}"), content.lastIndexOf("]"));
  if (start !== -1 && end > start) return content.slice(start, end + 1);
  return content.trim();
}

interface GenerateOptions {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
}

// Run a structured request and return the validated object. Throws
// MissingApiKeyError without a key, or a generic Error if the model never
// returns schema-valid output.
export async function generateStructured<S extends z.ZodTypeAny>(
  schema: S,
  { system, user, maxTokens = 4000, temperature = 0.2 }: GenerateOptions,
): Promise<z.infer<S>> {
  const client = getClient();
  const model = getModel();
  const messages = [
    { role: "system" as const, content: system },
    { role: "user" as const, content: user },
  ];

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await client.chat.parse({
        model,
        messages,
        responseFormat: schema,
        temperature,
        maxTokens,
      });
      const message = res.choices?.[0]?.message;

      // The SDK already validated against the schema in the happy path.
      if (message?.parsed) return message.parsed as z.infer<S>;

      // Otherwise validate the raw content ourselves.
      const content =
        typeof message?.content === "string" ? message.content : "";
      if (content) {
        const parsed = schema.safeParse(JSON.parse(extractJson(content)));
        if (parsed.success) return parsed.data;
        lastError = parsed.error;
      } else {
        lastError = new Error("Empty model response");
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw new Error(
    `Mistral did not return valid structured output: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`,
  );
}

// Map a free-form area string onto a known CroArea.
export function normalizeArea(raw: string): CroArea {
  const s = raw.toLowerCase();
  if (s.includes("pdp") || s.includes("product page") || s.includes("detail"))
    return "pdp";
  if (s.includes("collection") || s.includes("category")) return "collections";
  if (s.includes("cart") || s.includes("checkout")) return "cart";
  if (
    s.includes("merch") ||
    s.includes("home") ||
    s.includes("navigation") ||
    s.includes("discovery")
  )
    return "merchandising";
  if (s.includes("catalog") || s.includes("product")) return "catalog";
  // Default to a known area if it exactly matches, else merchandising.
  return (CRO_AREAS as string[]).includes(s)
    ? (s as CroArea)
    : "merchandising";
}
