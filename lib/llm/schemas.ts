// Zod schemas for chat.parse. area is a string (normalized in code) so a stray
// value can't fail the whole response.

import { z } from "zod";

const ratingHint = (what: string, fiveMeans: string) =>
  `${what} on an integer scale of 1-5 (5 = ${fiveMeans}).`;

export const OpportunitySchema = z.object({
  area: z
    .string()
    .describe(
      "Which CRO area this belongs to: one of catalog, collections, pdp, cart, merchandising.",
    ),
  title: z
    .string()
    .describe("A short, specific title for the opportunity (max ~12 words)."),
  problem: z
    .string()
    .describe(
      "The specific problem at this store, grounded in the supplied evidence.",
    ),
  recommendation: z
    .string()
    .describe("A concrete, actionable recommendation a merchant could execute."),
  evidence: z
    .string()
    .describe(
      "Cite the exact signal or data point this is based on (e.g. '62% of products have fewer than 2 images'). Must reference the supplied evidence, never a generic best practice.",
    ),
  impact: z.number().describe(ratingHint("Expected conversion impact", "highest impact")),
  confidence: z
    .number()
    .describe(ratingHint("Confidence the change will help", "very confident")),
  effort: z
    .number()
    .describe(ratingHint("Implementation effort", "hardest / most work")),
  rationale: z
    .string()
    .describe("One sentence explaining the impact/confidence/effort ratings."),
});

export const OpportunitiesSchema = z.object({
  opportunities: z.array(OpportunitySchema),
});

export const ExperimentBriefSchema = z.object({
  opportunityTitle: z
    .string()
    .describe("The title of the opportunity this experiment tests."),
  hypothesis: z
    .string()
    .describe(
      "A falsifiable hypothesis: 'If we [change], then [metric] will [effect] because [reason]'.",
    ),
  control: z.string().describe("The current experience (variant A)."),
  variant: z.string().describe("The proposed test experience (variant B)."),
  primaryMetric: z
    .string()
    .describe("The single primary success metric (e.g. add-to-cart rate)."),
  secondaryMetrics: z
    .array(z.string())
    .describe("Supporting / guardrail metrics to watch."),
  targetAudience: z
    .string()
    .describe("Who is exposed (e.g. all PDP visitors, mobile only)."),
  sampleSizeNote: z
    .string()
    .describe(
      "Rough guidance on traffic, duration, and minimum detectable effect.",
    ),
  risks: z.string().describe("Key risks or guardrails for the test."),
});

export const ExperimentBriefsSchema = z.object({
  briefs: z.array(ExperimentBriefSchema),
});

export const CompetitorGapSchema = z.object({
  area: z
    .string()
    .describe("CRO area: catalog, collections, pdp, cart, or merchandising."),
  dimension: z
    .string()
    .describe("What is being compared (e.g. 'PDP social proof')."),
  you: z.string().describe("How the primary store does on this dimension."),
  competitor: z
    .string()
    .describe("How the competitor does on this dimension."),
  takeaway: z.string().describe("The actionable takeaway for the primary store."),
});

export const CompetitorComparisonSchema = z.object({
  summary: z
    .string()
    .describe("A 2-3 sentence summary of how the two stores compare on CRO."),
  gaps: z.array(CompetitorGapSchema),
});
