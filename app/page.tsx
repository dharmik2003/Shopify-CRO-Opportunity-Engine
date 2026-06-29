"use client";

import { useEffect, useState } from "react";
import type { AuditResult } from "@/lib/types";
import { AuditReport } from "@/components/AuditReport";

const LOADING_STEPS = [
  "Fetching the storefront & catalog…",
  "Computing evidence signals…",
  "Asking Mistral to prioritize opportunities…",
  "Drafting experiment briefs…",
];

const EXAMPLES = ["allbirds.com", "gymshark.com", "bombas.com"];

const Page = () => {
  const [url, setUrl] = useState("");
  const [competitorUrl, setCompetitorUrl] = useState("");
  const [showCompetitor, setShowCompetitor] = useState(false);

  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);

  useEffect(() => {
    if (!loading) return;
    setStep(0);
    const id = setInterval(
      () => setStep((s) => Math.min(s + 1, LOADING_STEPS.length - 1)),
      2500,
    );
    return () => clearInterval(id);
  }, [loading]);

  const runAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || loading) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          competitorUrl: showCompetitor ? competitorUrl : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
      } else {
        setResult(data as AuditResult);
      }
    } catch {
      setError("Could not reach the audit service.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:py-14">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Shopify CRO Opportunity Engine
        </h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          Enter a Shopify store URL. The tool pulls the store&apos;s real
          catalog and pages, computes quantitative evidence signals, and uses
          Mistral to generate a prioritized conversion-optimization audit,
          ranked by impact, confidence, and effort.
        </p>
      </header>

      <form
        onSubmit={runAudit}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <label
          htmlFor="store-url"
          className="block text-sm font-medium text-slate-700"
        >
          Shopify store URL
        </label>
        <input
          id="store-url"
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="e.g. allbirds.com"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />

        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Try:</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setUrl(ex)}
              className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600 hover:bg-slate-200"
            >
              {ex}
            </button>
          ))}
        </div>

        <div className="mt-4">
          {!showCompetitor ? (
            <button
              type="button"
              onClick={() => setShowCompetitor(true)}
              className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              + Compare against a competitor (optional)
            </button>
          ) : (
            <div>
              <label
                htmlFor="competitor-url"
                className="block text-sm font-medium text-slate-700"
              >
                Competitor store URL
              </label>
              <input
                id="competitor-url"
                type="text"
                value={competitorUrl}
                onChange={(e) => setCompetitorUrl(e.target.value)}
                placeholder="e.g. rothys.com"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading || !url.trim()}
          className="mt-5 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Auditing…" : "Run CRO audit"}
        </button>
      </form>

      {loading && (
        <div className="mt-6 flex items-center gap-3 rounded-lg border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-300 border-t-indigo-600" />
          {LOADING_STEPS[step]}
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {result && <AuditReport key={result.generatedAt} result={result} />}
    </main>
  );
};

export default Page;
