// Small presentational atoms shared across the report UI.

import type { PriorityBand, SignalSeverity } from "@/lib/types";

const BAND_STYLES: Record<PriorityBand, string> = {
  high: "bg-red-100 text-red-800 ring-red-200",
  medium: "bg-amber-100 text-amber-800 ring-amber-200",
  low: "bg-blue-100 text-blue-800 ring-blue-200",
};

const BAND_LABEL: Record<PriorityBand, string> = {
  high: "High priority",
  medium: "Medium priority",
  low: "Low priority",
};

export function PriorityBadge({
  band,
  score,
}: {
  band: PriorityBand;
  score: number;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${BAND_STYLES[band]}`}
    >
      {BAND_LABEL[band]} · {score}
    </span>
  );
}

const SEVERITY_DOT: Record<SignalSeverity, string> = {
  critical: "bg-red-500",
  warn: "bg-amber-500",
  info: "bg-slate-300",
};

export function SeverityDot({ severity }: { severity: SignalSeverity }) {
  return (
    <span
      className={`inline-block h-2 w-2 shrink-0 rounded-full ${SEVERITY_DOT[severity]}`}
      aria-hidden
    />
  );
}

export function RatingPill({
  label,
  value,
  tone = "slate",
}: {
  label: string;
  value: number;
  tone?: "slate" | "green" | "rose";
}) {
  const tones = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-emerald-100 text-emerald-800",
    rose: "bg-rose-100 text-rose-800",
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${tones[tone]}`}
      title={`${label}: ${value} of 5`}
    >
      <span className="opacity-70">{label}</span>
      <span className="font-semibold">{value}/5</span>
    </span>
  );
}

export function AreaTag({ label }: { label: string }) {
  return (
    <span className="rounded bg-slate-900/5 px-2 py-0.5 text-xs font-medium text-slate-600">
      {label}
    </span>
  );
}
