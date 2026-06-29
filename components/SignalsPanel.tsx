"use client";

import { useState } from "react";
import { CRO_AREAS, CRO_AREA_LABELS, type Signal } from "@/lib/types";
import { SeverityDot } from "./ui";

export function SignalsPanel({ signals }: { signals: Signal[] }) {
  const [open, setOpen] = useState(false);

  const flagged = signals.filter((s) => s.severity !== "info").length;

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-5 py-4 text-left"
      >
        <span className="font-semibold text-slate-900">
          Evidence signals{" "}
          <span className="font-normal text-slate-500">
            ({signals.length} measured, {flagged} flagged)
          </span>
        </span>
        <span className="text-sm text-slate-500">
          {open ? "Hide" : "Show"} raw evidence
        </span>
      </button>

      {open && (
        <div className="space-y-5 border-t border-slate-100 px-5 py-4">
          {CRO_AREAS.map((area) => {
            const areaSignals = signals.filter((s) => s.area === area);
            if (!areaSignals.length) return null;
            return (
              <div key={area}>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {CRO_AREA_LABELS[area]}
                </h4>
                <ul className="space-y-2">
                  {areaSignals.map((s) => (
                    <li key={s.id} className="flex items-start gap-2 text-sm">
                      <span className="">
                        <SeverityDot severity={s.severity} />
                      </span>
                      <span>
                        <span className="font-medium text-slate-800">
                          {s.label}:
                        </span>{" "}
                        <span className="font-semibold text-slate-900">
                          {s.value}
                        </span>
                        <span className="text-slate-600"> — {s.detail}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
