const SHOPIFY_MARKERS = [
  "cdn.shopify.com",
  "/cdn/shop/",
  "shopify.theme",
  "myshopify.com",
  "shopify-section",
  "x-shopify",
];

export function looksLikeShopify(html: string): boolean {
  const h = html.toLowerCase();
  return SHOPIFY_MARKERS.some((m) => h.includes(m));
}

// Try og:site_name, then <title>, then fall back to the host.
export function storeNameFromHtml(html: string, fallbackHost: string): string {
  const ogSite = html.match(
    /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i,
  );
  if (ogSite?.[1]) return decodeEntities(ogSite[1].trim());

  const title = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (title?.[1]) {
    // Titles are often "Brand — tagline" or "Brand | tagline"; keep the brand.
    const raw = decodeEntities(title[1].trim());
    return raw.split(/[|–—\-–—]/)[0].trim() || raw;
  }
  return fallbackHost;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ");
}
