# Shopify CRO Opportunity Engine

Enter a Shopify store URL and get back a prioritized CRO (conversion rate
optimization) audit across catalog, collections, product pages, cart, and
merchandising, ranked by impact, confidence, and effort.

The goal is recommendations that are specific to the store, not boilerplate
advice. To do that, the app reads the store's actual catalog and pages, derives
quantitative signals from them, and gives those to the model as the basis for
every recommendation.

> Built for the "small but real LLM-powered mini-tool" assignment (Option A).
> See [`project details.txt`](./project%20details.txt).

## Running it

```bash
npm install
cp .env.local.example .env.local   # then set MISTRAL_API_KEY
npm run dev                         # http://localhost:3000
```

Try `allbirds.com`, `gymshark.com`, or `bombas.com`. You can also add a
competitor URL to get a side-by-side gap analysis.

### Environment

| Variable          | Required | Default                | Notes |
| ----------------- | -------- | ---------------------- | ----- |
| `MISTRAL_API_KEY` | yes      | -                      | https://console.mistral.ai/ |
| `MISTRAL_MODEL`   | no       | `mistral-large-latest` | `mistral-medium-latest` for a cheaper run, `mistral-small-latest` for the cheapest |

## How it works

```
URL -> ingest -> StoreEvidence -> signals -> SignalSet -> Mistral -> opportunities
                                                              |
                                                       ICE score/rank
                                                       experiment briefs (top 5)
                                                              |
                                                       JSON -> report UI
```

1. **Ingest.** Shopify exposes the catalog as public JSON (`/products.json`,
   `/collections.json`), so no scraping or API key is needed to read it. The app
   also fetches the homepage, one product page, and the cart page for
   page-level cues. See [`lib/shopify`](./lib/shopify).
2. **Signals.** ~20 deterministic metrics across the five areas, e.g. "51% of
   products have a description under 200 characters", "39% of products are fully
   out of stock", "no reviews widget on the PDP". These are pure functions and
   are unit-tested. See [`lib/analysis/signals.ts`](./lib/analysis/signals.ts).
3. **Model.** The signals are turned into a digest and sent to Mistral via
   `chat.parse` with Zod schemas, so output is structured rather than parsed
   from free text. The model proposes opportunities and rates impact /
   confidence / effort. See [`lib/llm`](./lib/llm).
4. **Ranking.** Priority is computed in code as `(impact * confidence) / effort`
   (normalized 0-100), so the ordering is reproducible rather than left to the
   model. See [`lib/analysis/score.ts`](./lib/analysis/score.ts).
5. **Bonuses.** A competitor comparison runs the same pipeline on a second store,
   and each top opportunity gets an A/B experiment brief.

## Notes and tradeoffs

- The model identifies issues and estimates the ratings; the final ranking is
  done in code so it's consistent across runs.
- The catalog is sampled to the first ~500 products and HTML is truncated to keep
  latency and token use reasonable. When sampling kicks in, both the user and the
  model are told the audit is sample-based.
- Bad inputs fail cheaply: a non-Shopify URL is rejected before any model call,
  a missing key returns a clear error, and an unreadable competitor is skipped
  with a note.
- Page-level signals scan rendered HTML for known markers (review apps, wallet
  buttons, free shipping, etc.). It's fast and dependency-free but can miss
  JS-rendered content. A headless browser would improve coverage. Sampling
  several PDPs instead of one would also strengthen the PDP signals.

## Tests

```bash
npm test
```

Covers the scoring and signal functions (the deterministic core) with no network
or model dependency.

## Project layout

```
app/
  page.tsx              # UI: form + report
  api/audit/route.ts    # POST /api/audit
lib/
  types.ts              # shared types
  pipeline.ts           # orchestration
  shopify/              # fetcher, detect, ingest
  analysis/             # signals + score
  llm/                  # client, schemas, digest, audit, competitor, experiments
components/             # report UI
__tests__/              # unit tests
```

Next.js (App Router), TypeScript, Tailwind, Zod, Mistral (`@mistralai/mistralai`), Vitest.
