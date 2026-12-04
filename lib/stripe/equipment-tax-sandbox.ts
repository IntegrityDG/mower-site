import type Stripe from "stripe";
import { contiguousUsShippingStateCode } from "@/lib/checkout/shipping-destination";
import { allocateDiscountedBankItems } from "@/lib/checkout/payment-pricing";
import { CheckoutRejectionError, type OrderPriceSnapshot, type StructuredShippingAddress } from "@/lib/checkout/types";

const ORIGIN = "integrityautomowers.com";
const PRODUCTION_DB_HOST = "zyualbcbjchuhajyrpvw.supabase.co";
// Stripe General - Tangible Goods; never inherit the account’s digital-services preset.
const TANGIBLE_GOODS_TAX_CODE = "txcd_99999999";
const NONTAXABLE_TAX_CODE = "txcd_00000000";
const SUPPORT_SOURCE_ID = "ids-remote-support-v1";
const validId = /^taxcalc_[A-Za-z0-9]+$/;
type QuoteStripe = { create(params: Stripe.Tax.CalculationCreateParams): Promise<Stripe.Tax.Calculation> };

export function allowEquipmentTaxSandbox(env: Record<string, string | undefined>, config: { livemode: boolean; appBaseUrl: string }) {
  if (env.IDS_EQUIPMENT_TAX_SANDBOX !== "enabled") return false;
  // This experiment may not operate in production, ordinary live Stripe, or on the live IDS database.
  const deployed = new URL(config.appBaseUrl);
  const dbValue = env.SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
  const db = dbValue ? new URL(dbValue) : null;
  if (config.livemode || [ORIGIN, "www." + ORIGIN].includes(deployed.hostname) || env.VERCEL_ENV === "production" ||
      env.IDS_TAX_SANDBOX_DATABASE_URL !== dbValue || !db || db.hostname === PRODUCTION_DB_HOST ||
      !["http:", "https:"].includes(db.protocol) || db.username || db.password || db.search || db.hash ||
      !env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) {
    throw new Error("Equipment tax sandbox requires an isolated test Stripe account and database.");
  }
  return true;
}

// Live collection is opt-in and must never be enabled in a preview.
export function allowEquipmentTaxLive(env: Record<string, string | undefined>, config: { livemode: boolean; appBaseUrl: string }) {
  if (env.IDS_EQUIPMENT_TAX_LIVE !== "enabled") return false;
  if (env.IDS_EQUIPMENT_TAX_SANDBOX === "enabled" || !config.livemode || env.VERCEL_ENV !== "production" ||
      config.appBaseUrl !== "https://" + ORIGIN || !env.STRIPE_SECRET_KEY?.startsWith("sk_live_") ||
      !usesLiveEquipmentTaxDatabase(env)) {
    throw new Error("Live equipment tax requires the canonical production site, Stripe, and database.");
  }
  return true;
}

export function usesLiveEquipmentTaxDatabase(env: Record<string, string | undefined>) {
  return (env.SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL)?.replace(/\/$/, "") === "https://" + PRODUCTION_DB_HOST;
}

export async function quoteEquipmentTaxSandbox(
  snapshot: OrderPriceSnapshot,
  shipping: StructuredShippingAddress,
  stripe: QuoteStripe,
  live = false,
): Promise<OrderPriceSnapshot> {
  // The current first-month Remote Support line is an optional, separately
  // billed service. Installation and setup selected here are booking requests,
  // not charges. Keep this rule tightly scoped; never infer another fee’s treatment.
  const optional = snapshot.optionalServices;
  const fees = snapshot.chargeableItems.filter(item => item.itemType === "fee");
  const equipment = snapshot.chargeableItems.filter(item => item.itemType !== "fee");
  const remoteSupport = optional?.remoteSupport === true;
  const supportLine = fees[0];
  const supportMatches =
    fees.length === 1 && supportLine.sourceId === SUPPORT_SOURCE_ID &&
    supportLine.sku === "IDS-REMOTE-SUPPORT" && !supportLine.includedInPackagePrice &&
    supportLine.quantity === 1 && supportLine.unitAmountCents === 10000 &&
    supportLine.extendedAmountCents === 10000 && optional?.acceptedSupportTerms === true &&
    ["card", "ach_debit"].includes(snapshot.paymentMethod) && snapshot.purchaseMode !== "accessories";
  if ((remoteSupport ? !supportMatches : fees.length !== 0) ||
      (snapshot.purchaseMode === "accessories" && (optional?.install || optional?.setup)) ||
      snapshot.feeCents !== 0 || snapshot.shippingCents !== 0 || snapshot.taxCents !== 0) {
    throw new CheckoutRejectionError("INCOMPATIBLE_SELECTION", "This service or fee requires a separate quote. Please contact IDS.");
  }
  const state = contiguousUsShippingStateCode(shipping.state);
  if (!state || shipping.country !== "US") throw new Error("Validated lower-48 address required.");
  const goods = allocateDiscountedBankItems(equipment, snapshot.discountCents);
  const line_items: Stripe.Tax.CalculationCreateParams.LineItem[] = goods.map((item, i) => ({
    amount: item.amountCents, reference: `equipment-${i + 1}`, tax_code: TANGIBLE_GOODS_TAX_CODE, tax_behavior: "exclusive",
  }));
  if (remoteSupport) line_items.push({ amount: supportLine.extendedAmountCents,
    reference: "service-remote-support-v1", tax_code: NONTAXABLE_TAX_CODE, tax_behavior: "exclusive" });
  if (line_items.reduce((sum, item) => sum + item.amount, 0) !== snapshot.totalCents)
    throw new Error("Tax quote lines do not match the checkout subtotal after discounts.");
  const result = await stripe.create({ currency: "usd", customer_details: {
    address_source: "shipping",
    address: { country: "US", state, city: shipping.city, postal_code: shipping.postalCode, line1: shipping.line1,
      ...(shipping.line2 ? { line2: shipping.line2 } : {}) },
  }, line_items });
  if (result.livemode !== live || result.currency !== "usd" || (!result.id || !validId.test(result.id)) ||
      !Number.isSafeInteger(result.tax_amount_exclusive) || result.tax_amount_exclusive < 0 ||
      result.tax_amount_inclusive !== 0 || result.amount_total !== snapshot.totalCents + result.tax_amount_exclusive ||
      !Number.isSafeInteger(result.amount_total)) throw new Error("Stripe tax result did not match the equipment price.");
  // A zero in the approved Missouri retail fixture is not success. Investigate test registration/classification first.
  if (state === "MO" && result.tax_amount_exclusive === 0 && (!live || goods.reduce((sum, item)=>sum+item.amountCents,0)>=100))
    throw new Error("Unexpected zero tax on a Missouri equipment sale.");
  if (live && state === "MO" && result.tax_breakdown?.some(row =>
      row.amount > 0 && (row.tax_rate_details.country !== "US" || row.tax_rate_details.state !== "MO"))) {
    throw new Error("Missouri equipment tax returned an inconsistent jurisdiction.");
  }
  return Object.freeze({ ...snapshot, taxCents: result.tax_amount_exclusive, totalCents: result.amount_total,
    taxQuote: { sandbox: !live, calculationId: result.id } });
}

export function sandboxSalesTaxLine(snapshot: OrderPriceSnapshot) {
  if (snapshot.taxCents === 0) return [];
  if (!snapshot.taxQuote || !validId.test(snapshot.taxQuote.calculationId) ||
      !Number.isSafeInteger(snapshot.taxCents) || snapshot.taxCents < 0) throw new Error("Unverified checkout tax amount.");
  return [{ quantity: 1, price_data: { currency: "usd" as const, unit_amount: snapshot.taxCents,
    product_data: { name: snapshot.taxQuote.sandbox ? "Sales tax (sandbox)" : "Sales tax" } } }];
}


export type SandboxTaxDelivery = { name: string; address: StructuredShippingAddress };

export function stripeSandboxDeliveryPolicy(snapshot: OrderPriceSnapshot, delivery?: SandboxTaxDelivery) {
  if (!snapshot.taxQuote) return {
    checkout: { shipping_address_collection: { allowed_countries: ["US"] as ["US"] } },
    intent: {},
  };
  const address = delivery?.address;
  const state = address && contiguousUsShippingStateCode(address.state);
  if (!address || address.country !== "US" || !state || !delivery?.name) throw new Error("Saved sandbox delivery address is required.");
  return { checkout: {}, intent: { shipping: { name: delivery.name, address: {
    line1: address.line1, ...(address.line2 ? { line2: address.line2 } : {}), city: address.city,
    state, postal_code: address.postalCode, country: address.country,
  } } } };
}
