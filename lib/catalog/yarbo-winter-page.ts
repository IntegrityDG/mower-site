import { productBuildIsComplete } from "./selection";
import type { CatalogProduct, ProductBuildSelection } from "./types";
import { yarboCorePrice, yarboCoreVariants, YARBO_Y40_SLUG, YARBO_Y40P_SLUG } from "./yarbo-core";
import { yarboPackageForCore } from "./yarbo-sale-packages";

export const YARBO_WINTER_PATH = "/equipment/yarbo/snow-blower-gen-2";
export const YARBO_WINTER_CARD = "yarbo-snow-blower";
export const YARBO_WINTER_CORES = [YARBO_Y40_SLUG, YARBO_Y40P_SLUG] as const;

export function yarboWinterOffer(product: CatalogProduct, coreSlug: string, now = Date.now()) {
  if (product.slug !== "yarbo" || product.salesMode !== "self_service") return null;
  if (!YARBO_WINTER_CORES.some((slug) => slug === coreSlug)) return null;
  const core = yarboCoreVariants(product).find((item) => item.slug === coreSlug);
  const card = product.packages.find((item) => item.slug === YARBO_WINTER_CARD);
  if (!core || !card || !card.items.some((item) => item.includedInPackagePrice && (item.component?.slug ?? item.option?.slug) === "yarbo-snow-blower-module" && item.quantity === 1)) return null;
  const offer = yarboPackageForCore(product, card, core.id, now);
  const price = yarboCorePrice(product, core, offer);
  const selection: ProductBuildSelection = {
    variantId: core.id, packageId: offer.id, purchaseMode: "complete-system", optionQuantities: {},
  };
  if (!price || price.currentPriceCents === null || price.currentPriceCents <= 0 ||
      !productBuildIsComplete(product, selection)) return null;
  return { core, card, offer, price, selection };
}

export function yarboWinterBuildHref(coreSlug: typeof YARBO_WINTER_CORES[number]) {
  const query = new URLSearchParams({ product: "yarbo", package: YARBO_WINTER_CARD, core: coreSlug });
  return "/?" + query.toString() + "#location-and-customer-path";
}

export function isYarboWinterBuildSearch(search: string) {
  const query = new URLSearchParams(search);
  return query.get("product") === "yarbo" && query.get("package") === YARBO_WINTER_CARD;
}

export function yarboWinterSelectionFromSearch(product: CatalogProduct, search: string, now = Date.now()) {
  if (!isYarboWinterBuildSearch(search)) return null;
  const core = new URLSearchParams(search).get("core");
  return core ? yarboWinterOffer(product, core, now)?.selection ?? null : null;
}

