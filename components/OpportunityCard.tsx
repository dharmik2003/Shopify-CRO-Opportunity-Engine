"use client";

import { useState } from "react";
import type { ExperimentBrief, Opportunity } from "@/lib/types";
import { CRO_AREA_LABELS } from "@/lib/types";
import { AreaTag, PriorityBadge, RatingPill } from "./ui";

export function OpportunityCard({
  opportunity,
  brief,
  rank,
}: {
  opportunity: Opportunity;
  brief?: ExperimentBrief;
  rank: number;
}) {
  const [showBrief, setShowBrief] = useState(false);

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">
            {rank}
          </span>
          <div>
            <h3 className="text-base font-semibold leading-snug text-slate-900">
              {opportunity.title}
            </h3>
            <div className="mt-1.5 flex items-center gap-2">
              <AreaTag label={CRO_AREA_LABELS[opportunity.area]} />
            </div>
          </div>
        </div>
        <PriorityBadge band={opportunity.priorityBand} score={opportunity.priority} />
      </div>

      <dl className="mt-4 space-y-3 text-sm">
        <div>
          <dt className="font-medium text-slate-500">Problem</dt>
          <dd className="text-slate-800">{opportunity.problem}</dd>
        </div>
        <div>
          <dt className="font-medium text-slate-500">Recommendation</dt>
          <dd className="text-slate-800">{opportunity.recommendation}</dd>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Evidence
          </dt>
          <dd className="mt-0.5 text-slate-700">{opportunity.evidence}</dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <RatingPill label="Impact" value={opportunity.impact} tone="green" />
        <RatingPill label="Confidence" value={opportunity.confidence} tone="slate" />
        <RatingPill label="Effort" value={opportunity.effort} tone="rose" />
      </div>
      <p className="mt-2 text-xs italic text-slate-500">{opportunity.rationale}</p>

      {brief && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setShowBrief((v) => !v)}
            className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            {showBrief ? "Hide experiment brief" : "View A/B experiment brief →"}
          </button>
          {showBrief && <ExperimentBriefView brief={brief} />}
        </div>
      )}
    </article>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-0.5 text-slate-800">{children}</dd>
    </div>
  );
}

function ExperimentBriefView({ brief }: { brief: ExperimentBrief }) {
  return (
    <dl className="mt-3 grid gap-3 rounded-lg bg-indigo-50/60 p-4 text-sm sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label="Hypothesis">{brief.hypothesis}</Field>
      </div>
      <Field label="Control (A)">{brief.control}</Field>
      <Field label="Variant (B)">{brief.variant}</Field>
      <Field label="Primary metric">{brief.primaryMetric}</Field>
      <Field label="Secondary metrics">
        {brief.secondaryMetrics.length
          ? brief.secondaryMetrics.join(", ")
          : "—"}
      </Field>
      <Field label="Target audience">{brief.targetAudience}</Field>
      <Field label="Sample size / duration">{brief.sampleSizeNote}</Field>
      <div className="sm:col-span-2">
        <Field label="Risks & guardrails">{brief.risks}</Field>
      </div>
    </dl>
  );
}
