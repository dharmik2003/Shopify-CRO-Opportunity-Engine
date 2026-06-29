// Compares the primary store against a competitor using both evidence digests.

import type {
  CompetitorComparison,
  SignalSet,
  StoreEvidence,
} from "../types";
import { generateStructured, normalizeArea } from "./client";
import { buildDigest } from "./digest";
import { CompetitorComparisonSchema } from "./schemas";

const SYSTEM = `You are a CRO consultant comparing two Shopify stores using real evidence gathered from each.

Produce a focused competitive gap analysis from the PRIMARY store's perspective:
- Identify the most meaningful differences across catalog, collections, pdp, cart, and merchandising.
- Each gap must be grounded in the supplied evidence for BOTH stores (cite concrete signals/numbers).
- "you" describes the primary store; "competitor" describes the competitor.
- The takeaway must be an actionable next step for the primary store.
- Focus on differences that matter for conversion, not cosmetic ones. Return the 4-8 most important gaps.`;

export async function generateCompetitorComparison(
  primary: { evidence: StoreEvidence; signals: SignalSet },
  competitor: { evidence: StoreEvidence; signals: SignalSet },
): Promise<CompetitorComparison> {
  const user = `PRIMARY STORE\n${buildDigest(primary.evidence, primary.signals)}\n\n----------------------------------------\n\nCOMPETITOR STORE\n${buildDigest(competitor.evidence, competitor.signals)}\n\nProduce the competitive gap analysis from the primary store's perspective.`;

  const result = await generateStructured(CompetitorComparisonSchema, {
    system: SYSTEM,
    user,
    maxTokens: 3000,
  });

  return {
    competitorName: competitor.evidence.storeName,
    competitorUrl: competitor.evidence.baseUrl,
    summary: result.summary,
    gaps: result.gaps.map((g) => ({ ...g, area: normalizeArea(g.area) })),
  };
}
