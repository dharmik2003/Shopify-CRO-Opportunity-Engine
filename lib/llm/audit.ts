// Generates the opportunity list. The model proposes and rates them; the
// ranking happens in lib/analysis/score.ts.

import type { Opportunity, SignalSet, StoreEvidence } from "../types";
import { rankOpportunities } from "../analysis/score";
import { generateStructured, normalizeArea } from "./client";
import { buildDigest } from "./digest";
import { OpportunitiesSchema } from "./schemas";

const SYSTEM = `You are a senior Conversion Rate Optimization (CRO) consultant for Shopify direct-to-consumer brands.

You are given REAL evidence gathered from a specific store's catalog and pages. Your job is to produce a prioritized CRO audit that is specific to THIS store.

Hard rules:
- Ground every opportunity in the supplied evidence. Each "evidence" field MUST cite a concrete number or signal from the input (e.g. "62% of products have fewer than 2 images").
- Never give generic best-practice advice that isn't tied to this store's data. If the evidence doesn't support a point, don't raise it.
- Cover a range of areas (catalog, collections, pdp, cart, merchandising) where the evidence warrants it, and don't pile everything into one area.
- Be concrete and actionable: a merchant should know exactly what to change.
- Rate impact, confidence, and effort as integers from 1 to 5.
  - impact: expected lift in conversion/revenue (5 = largest).
  - confidence: how sure you are it will help given the evidence (5 = very sure).
  - effort: implementation work required (5 = hardest).
- Return between 6 and 10 opportunities, ordered by your judgment of value.`;

export async function generateOpportunities(
  evidence: StoreEvidence,
  signalSet: SignalSet,
): Promise<Opportunity[]> {
  const digest = buildDigest(evidence, signalSet);

  const user = `Here is the evidence for the store to audit:\n\n${digest}\n\nProduce the prioritized CRO opportunities now.`;

  const result = await generateStructured(OpportunitiesSchema, {
    system: SYSTEM,
    user,
    maxTokens: 4000,
  });

  const raws = result.opportunities.map((o) => ({
    ...o,
    area: normalizeArea(o.area),
  }));

  return rankOpportunities(raws);
}
