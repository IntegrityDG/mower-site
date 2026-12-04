import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import OptionalServices from "../components/customer-paths/purchase/OptionalServices";
import { buildHasDeferredEquipment, productBuildIsComplete, resolveBuildSelection } from "../lib/catalog/selection";
import { resolveEquipmentCatalogPricing } from "../lib/checkout/equipment-pricing";
import { addOptionalServices, EMPTY_OPTIONAL_SERVICES } from "../lib/checkout/optional-services";
import { checkoutCatalog, checkoutRequest, during, priceRow, publicProduct } from "./helpers/yarbo-preorder-fixture";

const support = { ...EMPTY_OPTIONAL_SERVICES, remoteSupport: true, acceptedSupportTerms: true };

function genericPackage() {
  const catalog = checkoutCatalog();
  const product = { ...catalog.product, id: "bundle", slug: "bundle", brand: "Fixture", admin_managed: true };
  const componentProduct = { ...product, id: "another-machine", slug: "another-machine" };
  const component = { ...catalog.variants[1], id: "future-variant", product_id: componentProduct.id, variant_slug: "another-machine-future" };
  const result = {
    product, variants: [], options: [], variantOptions: [],
    packages: [{ id: "managed", product_id: product.id, package_slug: "managed", package_name: "Example package", description: null, admin_managed: true, public_status: "active", ...priceRow(100000) }],
    packageItems: [{ id: "item", package_id: "managed", option_id: null, component_variant_id: component.id, quantity: 1, included_in_package_price: true }],
    componentProducts: [componentProduct], componentVariants: [component],
  };
  const request = { ...checkoutRequest(), selection: { productId: product.id, variantId: null, purchaseMode: "standard" as const, packageId: "managed", includeBaseProduct: false, options: [] } };
  return { catalog: result, request, component };
}

for (const paymentMethod of ["card", "ach_debit"] as const) {
  test(`${paymentMethod}: preorder stays buyable without Remote Support, never adds the paid line`, () => {
    const request = { ...checkoutRequest(), paymentMethod };
    assert.throws(() => resolveEquipmentCatalogPricing({ ...request, optionalServices: support }, checkoutCatalog(), [], during), /cannot be added to pre-orders/);
    const snapshot = resolveEquipmentCatalogPricing(request, checkoutCatalog(), [], during);
    assert.ok(snapshot.preorder);
    assert.ok(!snapshot.chargeableItems.some(item => item.sku === "IDS-REMOTE-SUPPORT"));
    const installOnly = { ...request, optionalServices: { ...EMPTY_OPTIONAL_SERVICES, install: true, setup: true } };
    assert.equal(addOptionalServices(resolveEquipmentCatalogPricing(installOnly, checkoutCatalog(), [], during), installOnly, true).totalCents, snapshot.totalCents);
    const active = { ...checkoutRequest("y40"), paymentMethod, optionalServices: support };
    const inStockSnapshot = resolveEquipmentCatalogPricing(active, checkoutCatalog(), [], during);
    assert.equal(addOptionalServices(inStockSnapshot, active, true).totalCents, inStockSnapshot.totalCents + 10000);
  });
}

test("the checkout guard covers a different manufacturer's package component even without a separately selected variant", () => {
  const { catalog, request, component } = genericPackage();
  assert.equal(resolveEquipmentCatalogPricing(request, catalog, [], during).subtotalCents, 100000);
  assert.throws(() => resolveEquipmentCatalogPricing({ ...request, optionalServices: support }, catalog, [], during), /cannot be added to pre-orders/);
  component.public_status = "unavailable";
  assert.throws(() => resolveEquipmentCatalogPricing({ ...request, optionalServices: support }, catalog, [], during), /currently unavailable/);
  component.public_status = "active";
  const snapshot = resolveEquipmentCatalogPricing({ ...request, optionalServices: support }, catalog, [], during);
  assert.equal(snapshot.subtotalCents, 100000);
});

test("builder uses the selected machine and package contents, not the product or model name", () => {
  const product = publicProduct();
  const selected = { variantId: "y40p", packageId: "yarbo-pro-snow", purchaseMode: "complete-system" as const, optionQuantities: {} };
  assert.equal(productBuildIsComplete(product, selected), true);
  assert.equal(buildHasDeferredEquipment(resolveBuildSelection(product, selected)), true);
  const available = { ...selected, variantId: "y40" };
  assert.equal(buildHasDeferredEquipment(resolveBuildSelection(product, available)), false);
  const pkg = product.packages.find(p => p.id === selected.packageId)!;
  pkg.items.push({ optionId: "", option: null, component: { id: "future-variant", name: "Another machine", slug: "another-machine", kind: "variant", isAvailable: true, purchaseState: "preorder" }, quantity: 1, includedInPackagePrice: true });
  assert.equal(buildHasDeferredEquipment(resolveBuildSelection(product, available)), true);
  pkg.items.at(-1)!.component!.isAvailable = false;
  pkg.items.at(-1)!.component!.purchaseState = "unavailable";
  assert.equal(productBuildIsComplete(product, available), false);
  assert.equal(buildHasDeferredEquipment(resolveBuildSelection(product, available)), true);
});

test("deferred equipment renders a standalone support link and cannot display a stale support charge or consent", () => {
  const html = renderToStaticMarkup(<OptionalServices value={support} onChange={() => {}} eligibleCheckout remoteSupportDeferred />);
  assert.equal((html.match(/type="checkbox"/g) ?? []).length, 2);
  assert.match(html, /cannot be added to pre-orders/);
  assert.match(html, /href="\/remote-assistance"/);
  assert.doesNotMatch(html, /I authorize the \$100 Remote Support charge|\$100 at checkout/);
});
