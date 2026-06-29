import { fetchJson, fetchText, normalizeBaseUrl } from "./fetcher";
import { looksLikeShopify, storeNameFromHtml } from "./detect";
import type {
  PageProbe,
  ShopifyCollection,
  ShopifyProduct,
  StoreEvidence,
} from "../types";

const PAGE_LIMIT = 250; // Shopify's max page size for products.json
const MAX_PAGES = 2; // sample ~500 products at most to keep things fast
const HTML_CAP = 150_000; // chars of HTML we keep per page

interface RawProductsResponse {
  products?: unknown[];
}
interface RawCollectionsResponse {
  collections?: ShopifyCollection[];
}

function normalizeTags(tags: unknown): string[] {
  if (Array.isArray(tags)) return tags.map((t) => String(t)).filter(Boolean);
  if (typeof tags === "string")
    return tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  return [];
}

function normalizeProduct(raw: any): ShopifyProduct {
  return {
    id: Number(raw?.id ?? 0),
    title: String(raw?.title ?? ""),
    handle: String(raw?.handle ?? ""),
    body_html: String(raw?.body_html ?? ""),
    vendor: String(raw?.vendor ?? ""),
    product_type: String(raw?.product_type ?? ""),
    tags: normalizeTags(raw?.tags),
    created_at: String(raw?.created_at ?? ""),
    published_at: raw?.published_at ? String(raw.published_at) : null,
    images: Array.isArray(raw?.images)
      ? raw.images
          .map((img: any) => ({ src: String(img?.src ?? "") }))
          .filter((img: { src: string }) => img.src)
      : [],
    variants: Array.isArray(raw?.variants)
      ? raw.variants.map((v: any) => ({
          id: Number(v?.id ?? 0),
          title: String(v?.title ?? ""),
          price: String(v?.price ?? "0"),
          compare_at_price:
            v?.compare_at_price != null ? String(v.compare_at_price) : null,
          available: Boolean(v?.available),
          sku: v?.sku ? String(v.sku) : null,
        }))
      : [],
  };
}

async function probe(url: string): Promise<PageProbe> {
  try {
    const res = await fetchText(url);
    return {
      url,
      ok: res.ok,
      status: res.status,
      html: res.text.toLowerCase().slice(0, HTML_CAP),
    };
  } catch {
    return { url, ok: false, status: 0, html: "" };
  }
}

async function fetchProductSample(baseUrl: string): Promise<{
  products: ShopifyProduct[];
  productsJsonReachable: boolean;
  hitCap: boolean;
}> {
  const products: ShopifyProduct[] = [];
  let productsJsonReachable = false;
  let hitCap = false;

  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data, status } = await fetchJson<RawProductsResponse>(
      `${baseUrl}/products.json?limit=${PAGE_LIMIT}&page=${page}`,
    );
    if (status === 200 && data && Array.isArray(data.products)) {
      productsJsonReachable = true;
      const batch = data.products.map(normalizeProduct);
      products.push(...batch);
      if (batch.length < PAGE_LIMIT) break; // last page
      if (page === MAX_PAGES) hitCap = true;
    } else {
      break;
    }
  }

  return { products, productsJsonReachable, hitCap };
}

export async function ingestStore(inputUrl: string): Promise<StoreEvidence> {
  const baseUrl = normalizeBaseUrl(inputUrl);
  const host = new URL(baseUrl).host;
  const notes: string[] = [];

  // Homepage first - we need it for Shopify detection and the store name.
  const homepage = await probe(baseUrl);

  const { products, productsJsonReachable, hitCap } =
    await fetchProductSample(baseUrl);

  const isShopify =
    productsJsonReachable || (homepage.ok && looksLikeShopify(homepage.html));

  if (!isShopify) {
    notes.push(
      "This URL does not look like a Shopify storefront (no public products.json and no Shopify markers in the homepage).",
    );
  } else if (!productsJsonReachable) {
    notes.push(
      "Shopify storefront detected, but products.json is not publicly reachable (it may be password-protected or restricted). Catalog signals are limited.",
    );
  }
  if (hitCap) {
    notes.push(
      `Catalog is large; analysis is based on a sample of the first ${products.length} products.`,
    );
  }

  const sampleHandle = products[0]?.handle;
  const [collectionsRes, samplePdp, cart] = await Promise.all([
    fetchJson<RawCollectionsResponse>(
      `${baseUrl}/collections.json?limit=${PAGE_LIMIT}`,
    ),
    sampleHandle
      ? probe(`${baseUrl}/products/${sampleHandle}`)
      : Promise.resolve(null),
    probe(`${baseUrl}/cart`),
  ]);

  const collections = Array.isArray(collectionsRes.data?.collections)
    ? collectionsRes.data!.collections
    : [];

  return {
    inputUrl,
    baseUrl,
    storeName: homepage.ok ? storeNameFromHtml(homepage.html, host) : host,
    isShopify,
    productSampleSize: products.length,
    productTotalKnown: hitCap ? null : products.length,
    products,
    collections,
    homepage: homepage.ok ? homepage : null,
    samplePdp: samplePdp && samplePdp.ok ? samplePdp : null,
    cart: cart.ok ? cart : null,
    fetchedAt: new Date().toISOString(),
    notes,
  };
}
