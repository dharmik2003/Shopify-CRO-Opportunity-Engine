import { ingestStore } from "./shopify/ingest";
import { computeSignals } from "./analysis/signals";
import { generateOpportunities } from "./llm/audit";
import { generateExperimentBriefs } from "./llm/experiments";
import { generateCompetitorComparison } from "./llm/competitor";
import { getModel } from "./llm/client";
import type { AuditResult, CompetitorComparison } from "./types";

const EXPERIMENT_TOP_N = 5;

export class NotShopifyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotShopifyError";
  }
}

export interface RunAuditInput {
  url: string;
  competitorUrl?: string;
}

export async function runAudit({
  url,
  competitorUrl,
}: RunAuditInput): Promise<AuditResult> {
  const [primaryEvidence, competitorEvidence] = await Promise.all([
    ingestStore(url),
    competitorUrl ? ingestStore(competitorUrl) : Promise.resolve(null),
  ]);

  if (!primaryEvidence.isShopify && primaryEvidence.products.length === 0) {
    throw new NotShopifyError(
      `${primaryEvidence.baseUrl} does not appear to be a Shopify store with a public catalog. Try a different Shopify storefront URL.`,
    );
  }

  const primarySignals = computeSignals(primaryEvidence);

  const competitorUsable =
    competitorEvidence &&
    (competitorEvidence.isShopify || competitorEvidence.products.length > 0);
  const competitorSignals = competitorUsable
    ? computeSignals(competitorEvidence!)
    : null;

  const [opportunities, competitor] = await Promise.all([
    generateOpportunities(primaryEvidence, primarySignals),
    competitorUsable && competitorSignals
      ? generateCompetitorComparison(
          { evidence: primaryEvidence, signals: primarySignals },
          { evidence: competitorEvidence!, signals: competitorSignals },
        )
      : Promise.resolve<CompetitorComparison | null>(null),
  ]);

  const experiments = await generateExperimentBriefs(
    opportunities.slice(0, EXPERIMENT_TOP_N),
  );

  const notes = [...primaryEvidence.notes];
  if (competitorUrl && !competitorUsable) {
    notes.push(
      "The competitor URL could not be analyzed as a Shopify store, so the comparison was skipped.",
    );
  }

  return {
    store: {
      name: primaryEvidence.storeName,
      url: primaryEvidence.baseUrl,
      productSampleSize: primaryEvidence.productSampleSize,
      productTotalKnown: primaryEvidence.productTotalKnown,
      isShopify: primaryEvidence.isShopify,
      notes,
    },
    signals: primarySignals.signals,
    opportunities,
    experiments,
    competitor,
    model: getModel(),
    generatedAt: new Date().toISOString(),
  };
}
