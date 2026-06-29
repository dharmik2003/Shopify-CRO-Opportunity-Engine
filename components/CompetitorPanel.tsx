import { CRO_AREA_LABELS, type CompetitorComparison } from "@/lib/types";
import { AreaTag } from "./ui";

export function CompetitorPanel({
  comparison,
}: {
  comparison: CompetitorComparison;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">
        Competitor comparison
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        vs.{" "}
        <span className="font-medium text-slate-700">
          {comparison.competitorName}
        </span>{" "}
        ({comparison.competitorUrl})
      </p>

      <p className="mt-3 text-sm text-slate-800">{comparison.summary}</p>

      <div className="mt-4 space-y-3">
        {comparison.gaps.map((gap, i) => (
          <div
            key={i}
            className="rounded-lg border border-slate-200 bg-slate-50 p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <AreaTag label={CRO_AREA_LABELS[gap.area]} />
              <span className="text-sm font-semibold text-slate-900">
                {gap.dimension}
              </span>
            </div>
            <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-md bg-white p-3 ring-1 ring-inset ring-slate-200">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  This store
                </div>
                <div className="mt-0.5 text-slate-800">{gap.you}</div>
              </div>
              <div className="rounded-md bg-white p-3 ring-1 ring-inset ring-slate-200">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {comparison.competitorName}
                </div>
                <div className="mt-0.5 text-slate-800">{gap.competitor}</div>
              </div>
            </div>
            <p className="mt-2 text-sm">
              <span className="font-medium text-indigo-700">Takeaway: </span>
              <span className="text-slate-800">{gap.takeaway}</span>
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
