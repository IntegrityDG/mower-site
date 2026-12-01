import assert from "node:assert/strict";
import test from "node:test";
import type { CatalogPackage, CatalogPrice, CatalogProduct, CatalogVariant } from "../lib/catalog/types";
import { productBuildIsComplete, resolveBuildSelection } from "../lib/catalog/selection";
import { yarboWinterBuildHref, yarboWinterOffer, yarboWinterSelectionFromSearch, YARBO_WINTER_CORES, YARBO_WINTER_PATH } from "../lib/catalog/yarbo-winter-page";
import sitemap from "../app/sitemap";

const start = "2026-11-01T06:00:00Z";
const end = "2026-12-01T06:00:00Z";
const during = Date.parse("2026-11-29T18:00:00Z");
const base: CatalogPrice = { regularPriceCents: 569900, salePriceCents: null, currentPriceCents: 569900, showPublicPrice: true, contactForPricing: false, promotionLabel: null, saleIsActive: false };

function product() {
  const cores = YARBO_WINTER_CORES.map((slug, i) => ({ ...base, slug, id: slug, name: i ? "Y40P Core" : "Y40 Core", isAvailable: true, purchaseState: i ? "preorder" : "available" } as CatalogVariant));
  const card: CatalogPackage = { ...base, id: "snow-card", slug: "yarbo-snow-blower", name: "Yarbo Snow Blower Gen 2", isAvailable: true, items: [{ id: "snow", quantity: 1, includedInPackagePrice: true, option: null, component: { id: "snow", slug: "yarbo-snow-blower-module", name: "Snow Blower Gen 2", kind: "option", isAvailable: true } }], corePrices: cores.map((core, i) => ({ ...base, id: core.id, coreVariantId: core.id, priceMode: "core_specific", isAvailable: true, publicStatus: "active", currentPriceCents: i ? 739900 : 569900 })) } as CatalogPackage;
  const salePrice: CatalogPrice = { ...base, regularPriceCents: null, salePriceCents: 619900, currentPriceCents: 619900, saleStartsAt: start, saleEndsAt: end, saleIsActive: true };
  const sale: CatalogPackage = { ...card, ...salePrice, id: "snow-promo", slug: "yarbo-snow-blower-promo", corePrices: [{ ...salePrice, id: "price-promo", coreVariantId: cores[1].id, priceMode: "core_specific", isAvailable: true, publicStatus: "active" }] };
  return { ...base, id: "yarbo", slug: "yarbo", salesMode: "self_service", isAvailable: true, publicStatus: "active", name: "Yarbo", brand: "Yarbo", homepageSummary: null, fullDescription: null, capabilityLevel: null, propertyScale: null, customerGuidance: null, brochureUrl: null, videoUrl: null, imageUrl: "/logo.png", imageAlt: "Yarbo", sortOrder: 0, page: null, media: [], variants: cores, packages: [sale, card], optionGroups: [], ungroupedOptions: [] } as CatalogProduct;
}

test("winter landing URL is permanent; both Core links open the exact complete system", () => {
  assert.equal(sitemap().filter(row => row.url.endsWith(YARBO_WINTER_PATH)).length, 1);
  const catalog = product();
  for (const core of YARBO_WINTER_CORES) {
    const href = new URL(yarboWinterBuildHref(core), "https://integrityautomowers.com");
    assert.equal(href.hash, "#location-and-customer-path");
    const selection = yarboWinterSelectionFromSearch(catalog, href.search, Date.parse(end));
    assert.ok(selection);
    assert.equal(selection.variantId, core);
    assert.equal(selection.purchaseMode, "complete-system");
    assert.equal(selection.packageId, "snow-card");
    assert.equal(productBuildIsComplete(catalog, selection), true);
    assert.equal(resolveBuildSelection(catalog, selection).selectedVariant?.slug, core);
  }
});

test("the exact active promotion is picked for its Core and the expired promotion is not", () => {
  const catalog = product();
  assert.equal(yarboWinterOffer(catalog, "yarbo-y40", during)?.selection.packageId, "snow-card");
  assert.equal(yarboWinterOffer(catalog, "yarbo-y40p", during)?.selection.packageId, "snow-promo");
  assert.equal(yarboWinterOffer(catalog, "yarbo-y40p", during)?.price.currentPriceCents, 619900);
  const expired = yarboWinterOffer(catalog, "yarbo-y40p", Date.parse(end));
  assert.equal(expired?.selection.packageId, "snow-card");
  assert.equal(expired?.price.currentPriceCents, 739900);
});

test("an unavailable Core or an unknown bundle cannot silently switch the product", () => {
  const catalog = product();
  catalog.variants[1].isAvailable = false;
  assert.equal(yarboWinterOffer(catalog, "yarbo-y40p", during), null);
  assert.equal(yarboWinterOffer(catalog, "invented-core", during), null);
  assert.equal(yarboWinterSelectionFromSearch(catalog, "?product=yarbo&package=other&core=yarbo-y40"), null);
  catalog.packages = catalog.packages.filter(item => item.id !== "snow-card");
  assert.equal(yarboWinterOffer(catalog, "yarbo-y40", during), null);
});
