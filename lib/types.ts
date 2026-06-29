export type CroArea =
  | "catalog"
  | "collections"
  | "pdp"
  | "cart"
  | "merchandising";

export const CRO_AREAS: CroArea[] = [
  "catalog",
  "collections",
  "pdp",
  "cart",
  "merchandising",
];

export const CRO_AREA_LABELS: Record<CroArea, string> = {
  catalog: "Catalog",
  collections: "Collections",
  pdp: "Product Pages (PDP)",
  cart: "Cart & Checkout",
  merchandising: "Merchandising",
};

// Shopify storefront shapes (only the fields we use).

export interface ShopifyImage {
  src: string;
}

export interface ShopifyVariant {
  id: number;
  title: string;
  price: string; // Shopify returns money as a string
  compare_at_price: string | null;
  available: boolean;
  sku: string | null;
}

export interface ShopifyProduct {
  id: number;
  title: string;
  handle: string;
  body_html: string;
  vendor: string;
  product_type: string;
  tags: string[];
  created_at: string;
  published_at: string | null;
  images: ShopifyImage[];
  variants: ShopifyVariant[];
}

export interface ShopifyCollection {
  id: number;
  handle: string;
  title: string;
  products_count?: number;
  body_html?: string;
}

export interface PageProbe {
  url: string;
  ok: boolean;
  status: number;
  html: string; // lowercased and truncated
}

export interface StoreEvidence {
  inputUrl: string;
  baseUrl: string;
  storeName: string;
  isShopify: boolean;
  productSampleSize: number;
  productTotalKnown: number | null; // null when we only sampled the catalog
  products: ShopifyProduct[];
  collections: ShopifyCollection[];
  homepage: PageProbe | null;
  samplePdp: PageProbe | null;
  cart: PageProbe | null;
  fetchedAt: string;
  notes: string[];
}

export type SignalSeverity = "info" | "warn" | "critical";

export interface Signal {
  id: string;
  area: CroArea;
  label: string;
  value: string; // headline value, e.g. "62%" or "12 of 48"
  detail: string;
  severity: SignalSeverity;
  sampleHandles?: string[]; // example products this was derived from
}

export interface SignalSet {
  storeName: string;
  baseUrl: string;
  productSampleSize: number;
  signals: Signal[];
}

export type PriorityBand = "high" | "medium" | "low";

// What the model returns, before we attach the priority score.
export interface RawOpportunity {
  area: CroArea;
  title: string;
  problem: string;
  recommendation: string;
  evidence: string;
  impact: number; // 1-5
  confidence: number; // 1-5
  effort: number; // 1-5
  rationale: string;
}

export interface Opportunity extends RawOpportunity {
  priority: number; // 0-100
  priorityBand: PriorityBand;
}

export interface ExperimentBrief {
  opportunityTitle: string;
  hypothesis: string;
  control: string;
  variant: string;
  primaryMetric: string;
  secondaryMetrics: string[];
  targetAudience: string;
  sampleSizeNote: string;
  risks: string;
}

export interface CompetitorGap {
  area: CroArea;
  dimension: string;
  you: string;
  competitor: string;
  takeaway: string;
}

export interface CompetitorComparison {
  competitorName: string;
  competitorUrl: string;
  summary: string;
  gaps: CompetitorGap[];
}

export interface AuditResult {
  store: {
    name: string;
    url: string;
    productSampleSize: number;
    productTotalKnown: number | null;
    isShopify: boolean;
    notes: string[];
  };
  signals: Signal[];
  opportunities: Opportunity[];
  experiments: ExperimentBrief[];
  competitor: CompetitorComparison | null;
  model: string;
  generatedAt: string;
}
