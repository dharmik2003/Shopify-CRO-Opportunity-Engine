// Builds the compact text digest we feed the model as grounding context.

import { CRO_AREAS, CRO_AREA_LABELS } from "../types";
import type { SignalSet, StoreEvidence } from "../types";

function priceRange(evidence: StoreEvidence): string | null {
  const prices: number[] = [];
  for (const p of evidence.products) {
    for (const v of p.variants) {
      const n = parseFloat(v.price);
      if (Number.isFinite(n) && n > 0) prices.push(n);
    }
  }
  if (prices.length === 0) return null;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return `${min.toFixed(2)} - ${max.toFixed(2)}`;
}

function topProductTypes(evidence: StoreEvidence, limit = 6): string[] {
  const counts = new Map<string, number>();
  for (const p of evidence.products) {
    const t = p.product_type?.trim();
    if (t) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([t, c]) => `${t} (${c})`);
}

export function buildDigest(
  evidence: StoreEvidence,
  signalSet: SignalSet,
): string {
  const lines: string[] = [];

  lines.push(`STORE: ${evidence.storeName} (${evidence.baseUrl})`);
  lines.push(
    `Catalog sample: ${evidence.productSampleSize} products${
      evidence.productTotalKnown === null ? " (sampled subset)" : ""
    }; ${evidence.collections.length} collections.`,
  );

  const types = topProductTypes(evidence);
  if (types.length) lines.push(`Top product types: ${types.join(", ")}.`);

  const range = priceRange(evidence);
  if (range) lines.push(`Variant price range: ${range}.`);

  const examples = evidence.products
    .slice(0, 5)
    .map((p) => p.title)
    .filter(Boolean);
  if (examples.length)
    lines.push(`Example products: ${examples.join("; ")}.`);

  if (evidence.notes.length)
    lines.push(`Ingestion notes: ${evidence.notes.join(" ")}`);

  lines.push("");
  lines.push("EVIDENCE SIGNALS (grouped by area):");

  for (const area of CRO_AREAS) {
    const areaSignals = signalSet.signals.filter((s) => s.area === area);
    if (!areaSignals.length) continue;
    lines.push(`\n[${CRO_AREA_LABELS[area]}]`);
    for (const s of areaSignals) {
      const flag =
        s.severity === "critical" ? " (!)" : s.severity === "warn" ? " (~)" : "";
      lines.push(`- ${s.label}: ${s.value}${flag} - ${s.detail}`);
    }
  }

  return lines.join("\n");
}
