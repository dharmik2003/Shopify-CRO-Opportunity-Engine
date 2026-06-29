// Quantitative signals derived from a store's catalog and pages. The model has
// to cite these, and they're pure functions of StoreEvidence so they're easy to
// unit-test.

import type {
  CroArea,
  Signal,
  SignalSet,
  SignalSeverity,
  ShopifyProduct,
  StoreEvidence,
} from "../types";

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pct(n: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((n / total) * 100);
}

function anyOf(html: string, terms: string[]): boolean {
  return terms.some((t) => html.includes(t));
}

// Severity from a "bad" percentage: higher is worse.
function sevFromBadPct(p: number, warnAt = 30, critAt = 60): SignalSeverity {
  if (p >= critAt) return "critical";
  if (p >= warnAt) return "warn";
  return "info";
}

function priceNum(s: string | null): number {
  if (!s) return NaN;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : NaN;
}

function isFullyOutOfStock(p: ShopifyProduct): boolean {
  return p.variants.length > 0 && p.variants.every((v) => !v.available);
}

function isOnSale(p: ShopifyProduct): boolean {
  return p.variants.some((v) => {
    const cmp = priceNum(v.compare_at_price);
    const price = priceNum(v.price);
    return Number.isFinite(cmp) && Number.isFinite(price) && cmp > price;
  });
}

function handlesOf(products: ShopifyProduct[], limit = 3): string[] {
  return products
    .slice(0, limit)
    .map((p) => p.handle)
    .filter(Boolean);
}

function signal(
  id: string,
  area: CroArea,
  label: string,
  value: string,
  detail: string,
  severity: SignalSeverity,
  sampleHandles?: string[],
): Signal {
  return { id, area, label, value, detail, severity, sampleHandles };
}

function catalogSignals(e: StoreEvidence): Signal[] {
  const out: Signal[] = [];
  const products = e.products;
  const n = products.length;

  out.push(
    signal(
      "catalog.size",
      "catalog",
      "Products analyzed",
      String(n),
      `${n} products were ingested from the public catalog${
        e.productTotalKnown === null ? " (sampled)" : ""
      }.`,
      n === 0 ? "critical" : "info",
    ),
  );
  if (n === 0) return out;

  // Short / missing descriptions (< 200 chars of real text).
  const shortDesc = products.filter(
    (p) => stripHtml(p.body_html).length < 200,
  );
  const shortPct = pct(shortDesc.length, n);
  out.push(
    signal(
      "catalog.short_desc",
      "catalog",
      "Thin product descriptions",
      `${shortPct}%`,
      `${shortDesc.length} of ${n} products have a description under 200 characters of text, which weakens conversion and SEO.`,
      sevFromBadPct(shortPct),
      handlesOf(shortDesc),
    ),
  );

  // Single-image products.
  const fewImages = products.filter((p) => p.images.length < 2);
  const fewImgPct = pct(fewImages.length, n);
  const avgImages =
    products.reduce((s, p) => s + p.images.length, 0) / n;
  out.push(
    signal(
      "catalog.few_images",
      "catalog",
      "Products with < 2 images",
      `${fewImgPct}%`,
      `${fewImages.length} of ${n} products have fewer than 2 images (catalog average ${avgImages.toFixed(
        1,
      )} images/product). Richer imagery lifts add-to-cart rate.`,
      sevFromBadPct(fewImgPct),
      handlesOf(fewImages),
    ),
  );

  // Out-of-stock products.
  const oos = products.filter(isFullyOutOfStock);
  const oosPct = pct(oos.length, n);
  out.push(
    signal(
      "catalog.out_of_stock",
      "catalog",
      "Fully out-of-stock products",
      `${oosPct}%`,
      `${oos.length} of ${n} products have every variant unavailable. If still linked/indexed these are dead-ends that leak traffic.`,
      sevFromBadPct(oosPct, 15, 35),
      handlesOf(oos),
    ),
  );

  // Untagged products (hurt filtering/merchandising automation).
  const untagged = products.filter((p) => p.tags.length === 0);
  const untaggedPct = pct(untagged.length, n);
  out.push(
    signal(
      "catalog.untagged",
      "catalog",
      "Untagged products",
      `${untaggedPct}%`,
      `${untagged.length} of ${n} products have no tags, limiting collection automation, filtering, and recommendations.`,
      sevFromBadPct(untaggedPct, 40, 75),
      handlesOf(untagged),
    ),
  );

  // Discount usage: context for urgency and margin.
  const onSale = products.filter(isOnSale);
  const salePct = pct(onSale.length, n);
  out.push(
    signal(
      "catalog.on_sale",
      "catalog",
      "Products on sale",
      `${salePct}%`,
      `${onSale.length} of ${n} products show a compare-at price. ${
        salePct === 0
          ? "No price anchoring/urgency is used anywhere."
          : salePct > 70
            ? "Near-permanent discounting can erode perceived value and margin."
            : "Discount anchoring is present on part of the catalog."
      }`,
      salePct === 0 || salePct > 70 ? "warn" : "info",
      handlesOf(onSale),
    ),
  );

  // Duplicate titles (often broken variant setup or scraped catalogs).
  const titleCounts = new Map<string, number>();
  for (const p of products) {
    const key = p.title.trim().toLowerCase();
    if (key) titleCounts.set(key, (titleCounts.get(key) ?? 0) + 1);
  }
  const dupes = [...titleCounts.values()].filter((c) => c > 1).length;
  if (dupes > 0) {
    out.push(
      signal(
        "catalog.duplicate_titles",
        "catalog",
        "Duplicate product titles",
        String(dupes),
        `${dupes} product titles appear more than once, which usually signals variants modeled as separate products, which confuses shoppers and search.`,
        dupes > 5 ? "warn" : "info",
      ),
    );
  }

  return out;
}

function collectionsSignals(e: StoreEvidence): Signal[] {
  const out: Signal[] = [];
  const cols = e.collections;
  const n = cols.length;

  out.push(
    signal(
      "collections.count",
      "collections",
      "Collections found",
      String(n),
      n === 0
        ? "No public collections were found, leaving shoppers no curated way to browse."
        : `${n} collections are published for browsing and navigation.`,
      n === 0 ? "critical" : "info",
    ),
  );
  if (n === 0) return out;

  // Thin collections (where products_count is exposed).
  const withCount = cols.filter((c) => typeof c.products_count === "number");
  if (withCount.length > 0) {
    const thin = withCount.filter((c) => (c.products_count ?? 0) < 4);
    const thinPct = pct(thin.length, withCount.length);
    out.push(
      signal(
        "collections.thin",
        "collections",
        "Thin collections (< 4 products)",
        `${thinPct}%`,
        `${thin.length} of ${withCount.length} collections contain fewer than 4 products, creating sparse landing pages that convert poorly.`,
        sevFromBadPct(thinPct),
        thin.map((c) => c.handle).slice(0, 3),
      ),
    );
  }

  // Catalog-to-collection ratio: browsing depth.
  if (e.products.length > 0) {
    const ratio = e.products.length / n;
    out.push(
      signal(
        "collections.ratio",
        "collections",
        "Products per collection",
        ratio.toFixed(1),
        `On average ${ratio.toFixed(
          1,
        )} products per collection. ${ratio > 40 ? "Large, unsegmented collections make it hard for shoppers to narrow down." : "Reasonable segmentation for browsing."}`,
        ratio > 40 ? "warn" : "info",
      ),
    );
  }

  return out;
}

function pdpSignals(e: StoreEvidence): Signal[] {
  const out: Signal[] = [];
  const html = e.samplePdp?.html ?? "";

  if (!html) {
    out.push(
      signal(
        "pdp.unavailable",
        "pdp",
        "PDP not analyzed",
        "n/a",
        "A representative product page could not be fetched, so page-level PDP signals are unavailable.",
        "info",
      ),
    );
  } else {
    const hasReviews = anyOf(html, [
      "judge.me",
      "yotpo",
      "stamped",
      "okendo",
      "loox",
      "reviews.io",
      "product-reviews",
      "spr-badge",
      "star rating",
      "trustpilot",
      "rated",
    ]);
    out.push(
      signal(
        "pdp.reviews",
        "pdp",
        "Reviews / ratings on PDP",
        hasReviews ? "Present" : "Not found",
        hasReviews
          ? "A reviews or ratings widget was detected on the sampled product page."
          : "No reviews or ratings widget was detected on the sampled product page, a major missing trust signal.",
        hasReviews ? "info" : "critical",
      ),
    );

    const hasUrgency = anyOf(html, [
      "left in stock",
      "low stock",
      "selling fast",
      "almost gone",
      "only ",
      "hurry",
      "in high demand",
    ]);
    out.push(
      signal(
        "pdp.urgency",
        "pdp",
        "Urgency / scarcity cues",
        hasUrgency ? "Present" : "Not found",
        hasUrgency
          ? "Scarcity or urgency messaging was detected on the sampled product page."
          : "No scarcity or urgency cues were detected on the sampled product page.",
        hasUrgency ? "info" : "warn",
      ),
    );

    const hasSizeGuide = anyOf(html, ["size guide", "size chart", "sizing"]);
    out.push(
      signal(
        "pdp.size_guide",
        "pdp",
        "Size guide present",
        hasSizeGuide ? "Present" : "Not found",
        hasSizeGuide
          ? "A size guide/chart was detected (reduces apparel/fit returns)."
          : "No size guide/chart was detected on the sampled product page (relevant for apparel & wearables).",
        "info",
      ),
    );
  }

  // Variant richness is catalog-derived but expressed at the PDP level.
  if (e.products.length > 0) {
    const avgVariants =
      e.products.reduce((s, p) => s + p.variants.length, 0) /
      e.products.length;
    out.push(
      signal(
        "pdp.variants",
        "pdp",
        "Average variants per product",
        avgVariants.toFixed(1),
        `Products expose ${avgVariants.toFixed(
          1,
        )} variants on average, which shapes how much option/selection UX the PDP needs.`,
        "info",
      ),
    );
  }

  return out;
}

function cartSignals(e: StoreEvidence): Signal[] {
  const out: Signal[] = [];
  const home = e.homepage?.html ?? "";
  const cart = e.cart?.html ?? "";
  const site = `${home} ${cart} ${e.samplePdp?.html ?? ""}`;

  const freeShip = anyOf(site, ["free shipping", "free delivery", "ships free"]);
  out.push(
    signal(
      "cart.free_shipping",
      "cart",
      "Free-shipping incentive",
      freeShip ? "Present" : "Not found",
      freeShip
        ? "Free-shipping messaging was detected on the storefront."
        : "No free-shipping messaging was detected. A free-shipping threshold is one of the strongest AOV levers.",
      freeShip ? "info" : "warn",
    ),
  );

  const upsell = anyOf(cart || home, [
    "you may also like",
    "recommended",
    "frequently bought",
    "complete the look",
    "add to order",
    "pairs well",
    "upsell",
  ]);
  out.push(
    signal(
      "cart.upsell",
      "cart",
      "Cart upsell / cross-sell",
      upsell ? "Present" : "Not found",
      upsell
        ? "Cross-sell or upsell modules were detected around the cart."
        : "No cart upsell/cross-sell was detected, a missed AOV opportunity.",
      upsell ? "info" : "warn",
    ),
  );

  const express = anyOf(site, [
    "shop pay",
    "shopify_pay",
    "apple pay",
    "google pay",
    "g pay",
    "paypal",
    "amazon pay",
    "accelerated checkout",
  ]);
  out.push(
    signal(
      "cart.express_checkout",
      "cart",
      "Express / accelerated checkout",
      express ? "Present" : "Not found",
      express
        ? "Accelerated checkout buttons (Shop Pay / wallets) were detected."
        : "No accelerated checkout (Shop Pay / wallets) was detected, which can raise checkout friction on mobile.",
      express ? "info" : "warn",
    ),
  );

  const trust = anyOf(site, [
    "secure checkout",
    "money-back",
    "money back",
    "guarantee",
    "satisfaction",
    "30-day",
    "free returns",
  ]);
  out.push(
    signal(
      "cart.trust",
      "cart",
      "Trust / guarantee signals",
      trust ? "Present" : "Not found",
      trust
        ? "Trust signals (guarantees / secure checkout / returns) were detected."
        : "No guarantee, returns, or secure-checkout reassurance was detected near purchase.",
      trust ? "info" : "warn",
    ),
  );

  return out;
}

function merchandisingSignals(e: StoreEvidence): Signal[] {
  const out: Signal[] = [];
  const home = e.homepage?.html ?? "";

  if (home) {
    const hasHeroCta = anyOf(home, [
      "shop now",
      "shop all",
      "buy now",
      "shop the",
      "discover",
      "explore",
    ]);
    out.push(
      signal(
        "merch.hero_cta",
        "merchandising",
        "Homepage primary CTA",
        hasHeroCta ? "Present" : "Not found",
        hasHeroCta
          ? "A clear primary call-to-action was detected on the homepage."
          : "No obvious primary call-to-action was detected on the homepage hero.",
        hasHeroCta ? "info" : "warn",
      ),
    );

    const surfacesBestsellers = anyOf(home, [
      "best seller",
      "bestsell",
      "trending",
      "most popular",
      "featured",
      "new arrivals",
      "shop the collection",
    ]);
    out.push(
      signal(
        "merch.bestsellers",
        "merchandising",
        "Best-sellers / featured on homepage",
        surfacesBestsellers ? "Present" : "Not found",
        surfacesBestsellers
          ? "The homepage surfaces curated/featured products (best-sellers, new arrivals, etc.)."
          : "The homepage does not appear to surface best-sellers or featured products to guide discovery.",
        surfacesBestsellers ? "info" : "warn",
      ),
    );

    const socialProof = anyOf(home, [
      "as seen in",
      "as featured in",
      "reviews",
      "★",
      "stars",
      "press",
      "loved by",
      "customers",
    ]);
    out.push(
      signal(
        "merch.social_proof",
        "merchandising",
        "Homepage social proof",
        socialProof ? "Present" : "Not found",
        socialProof
          ? "Social proof (reviews, press, customer counts) was detected on the homepage."
          : "No homepage social proof (reviews, press, customer counts) was detected.",
        socialProof ? "info" : "warn",
      ),
    );
  }

  // Catalog freshness from created_at timestamps.
  if (e.products.length > 0) {
    const now = Date.now();
    const ninetyDays = 90 * 24 * 60 * 60 * 1000;
    const fresh = e.products.filter((p) => {
      const t = Date.parse(p.created_at);
      return Number.isFinite(t) && now - t < ninetyDays;
    });
    const freshPct = pct(fresh.length, e.products.length);
    out.push(
      signal(
        "merch.freshness",
        "merchandising",
        "New products (last 90 days)",
        `${freshPct}%`,
        `${fresh.length} of ${e.products.length} products were added in the last 90 days. ${
          freshPct === 0
            ? "A static catalog gives repeat visitors no reason to return."
            : "Newness gives merchandising fresh stories to tell."
        }`,
        freshPct === 0 ? "warn" : "info",
      ),
    );
  }

  return out;
}

export function computeSignals(evidence: StoreEvidence): SignalSet {
  const signals = [
    ...catalogSignals(evidence),
    ...collectionsSignals(evidence),
    ...pdpSignals(evidence),
    ...cartSignals(evidence),
    ...merchandisingSignals(evidence),
  ];

  return {
    storeName: evidence.storeName,
    baseUrl: evidence.baseUrl,
    productSampleSize: evidence.productSampleSize,
    signals,
  };
}
