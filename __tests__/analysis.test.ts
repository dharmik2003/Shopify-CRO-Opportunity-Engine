import { describe, it, expect } from "vitest";
import {
  clampRating,
  priorityBand,
  priorityScore,
  rankOpportunities,
} from "../lib/analysis/score";
import { computeSignals } from "../lib/analysis/signals";
import type {
  RawOpportunity,
  ShopifyProduct,
  Signal,
  StoreEvidence,
} from "../lib/types";

// --- scoring ---------------------------------------------------------------

describe("priorityScore", () => {
  it("gives the max score to high impact/confidence + low effort", () => {
    expect(priorityScore(5, 5, 1)).toBe(100);
  });

  it("penalizes high effort", () => {
    expect(priorityScore(5, 5, 5)).toBeLessThan(priorityScore(5, 5, 1));
  });

  it("clamps out-of-range ratings", () => {
    expect(clampRating(9)).toBe(5);
    expect(clampRating(0)).toBe(1);
    expect(clampRating(NaN)).toBe(3);
  });

  it("maps scores to bands", () => {
    expect(priorityBand(100)).toBe("high");
    expect(priorityBand(40)).toBe("medium");
    expect(priorityBand(10)).toBe("low");
  });
});

describe("rankOpportunities", () => {
  it("sorts by priority descending", () => {
    const raws: RawOpportunity[] = [
      base({ title: "low", impact: 1, confidence: 2, effort: 5 }),
      base({ title: "high", impact: 5, confidence: 5, effort: 1 }),
      base({ title: "mid", impact: 3, confidence: 3, effort: 3 }),
    ];
    const ranked = rankOpportunities(raws);
    expect(ranked.map((o) => o.title)).toEqual(["high", "mid", "low"]);
    expect(ranked[0].priority).toBeGreaterThan(ranked[1].priority);
  });
});

// --- signals ---------------------------------------------------------------

describe("computeSignals", () => {
  const evidence = makeEvidence();
  const { signals } = computeSignals(evidence);

  const find = (id: string): Signal => {
    const s = signals.find((x) => x.id === id);
    if (!s) throw new Error(`missing signal ${id}`);
    return s;
  };

  it("counts the catalog", () => {
    expect(find("catalog.size").value).toBe("2");
  });

  it("detects the single-image product (50%)", () => {
    expect(find("catalog.few_images").value).toBe("50%");
  });

  it("detects the out-of-stock product (50%)", () => {
    expect(find("catalog.out_of_stock").value).toBe("50%");
  });

  it("detects the on-sale product (50%)", () => {
    expect(find("catalog.on_sale").value).toBe("50%");
  });

  it("flags a missing PDP reviews widget as critical", () => {
    const reviews = find("pdp.reviews");
    expect(reviews.value).toBe("Not found");
    expect(reviews.severity).toBe("critical");
  });
});

// --- fixtures --------------------------------------------------------------

function base(overrides: Partial<RawOpportunity>): RawOpportunity {
  return {
    area: "catalog",
    title: "t",
    problem: "p",
    recommendation: "r",
    evidence: "e",
    impact: 3,
    confidence: 3,
    effort: 3,
    rationale: "why",
    ...overrides,
  };
}

function product(overrides: Partial<ShopifyProduct>): ShopifyProduct {
  return {
    id: 1,
    title: "Product",
    handle: "product",
    body_html: "",
    vendor: "Acme",
    product_type: "Thing",
    tags: [],
    created_at: new Date().toISOString(),
    published_at: new Date().toISOString(),
    images: [],
    variants: [],
    ...overrides,
  };
}

function makeEvidence(): StoreEvidence {
  const productA = product({
    id: 1,
    handle: "a",
    title: "A",
    body_html: "", // thin description
    images: [{ src: "x" }], // single image
    tags: [],
    variants: [
      {
        id: 11,
        title: "Default",
        price: "10.00",
        compare_at_price: null,
        available: false, // out of stock
        sku: "A1",
      },
    ],
  });
  const productB = product({
    id: 2,
    handle: "b",
    title: "B",
    body_html: "x".repeat(300), // healthy description
    images: [{ src: "y" }, { src: "z" }], // two images
    tags: ["sale"],
    created_at: "2010-01-01T00:00:00Z", // old
    variants: [
      {
        id: 21,
        title: "Default",
        price: "10.00",
        compare_at_price: "20.00", // on sale
        available: true,
        sku: "B1",
      },
    ],
  });

  return {
    inputUrl: "example.com",
    baseUrl: "https://example.com",
    storeName: "Example",
    isShopify: true,
    productSampleSize: 2,
    productTotalKnown: 2,
    products: [productA, productB],
    collections: [
      { id: 1, handle: "all", title: "All", products_count: 2 },
    ],
    homepage: {
      url: "https://example.com",
      ok: true,
      status: 200,
      html: "<html>shop now free shipping</html>",
    },
    samplePdp: {
      url: "https://example.com/products/a",
      ok: true,
      status: 200,
      html: "<html>add to cart</html>", // no review widget markers
    },
    cart: {
      url: "https://example.com/cart",
      ok: true,
      status: 200,
      html: "<html>cart</html>",
    },
    fetchedAt: new Date().toISOString(),
    notes: [],
  };
}
