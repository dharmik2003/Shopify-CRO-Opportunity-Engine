// Generate structured A/B experiment briefs for the top-ranked opportunities.

import type { ExperimentBrief, Opportunity } from "../types";
import { generateStructured } from "./client";
import { ExperimentBriefsSchema } from "./schemas";

const SYSTEM = `You are a CRO experimentation lead. Given a set of prioritized CRO opportunities for a Shopify store, write a crisp, runnable A/B test brief for each one.

Rules:
- One brief per opportunity, using the opportunity's exact title.
- The hypothesis must be falsifiable and tied to a metric.
- Pick a single primary metric and a few sensible secondary/guardrail metrics.
- Keep the sample-size guidance practical (traffic, duration, minimum detectable effect) without inventing exact numbers you can't know.
- Be specific to the opportunity, not generic.`;

export async function generateExperimentBriefs(
  topOpportunities: Opportunity[],
): Promise<ExperimentBrief[]> {
  if (topOpportunities.length === 0) return [];

  const list = topOpportunities
    .map(
      (o, i) =>
        `${i + 1}. [${o.area}] ${o.title}\n   Problem: ${o.problem}\n   Recommendation: ${o.recommendation}\n   Evidence: ${o.evidence}`,
    )
    .join("\n\n");

  const user = `Write one A/B experiment brief for each of these top opportunities:\n\n${list}`;

  const result = await generateStructured(ExperimentBriefsSchema, {
    system: SYSTEM,
    user,
    maxTokens: 3000,
  });

  return result.briefs;
}
