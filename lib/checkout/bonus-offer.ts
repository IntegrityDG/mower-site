import { resolvePaymentAdjustments } from "./payment-pricing";
import { CheckoutRejectionError, type OrderPriceSnapshot } from "./types";

export const BONUS_DISCOUNT_CENTS = 12_500;
export const BONUS_DISCOUNT_LABEL = "$125 Off";
export const BONUS_GIFT_LABEL = "Free Bonus Offer";
export type BonusOfferChoice = "discount" | "gift";
export type BonusGift = "ids_coat" | "ids_merch_pack";
export type SavedBonusOffer =
  | { choice: "discount"; amountCents: number }
  | { choice: "gift"; gift: BonusGift; description?: string };
export type BonusOfferConfig = { enabled: boolean; gift: BonusGift | null; discountCents?: number; description?: string };

export function bonusDiscountLabel(cents: number) {
  return new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:cents%100?2:0,maximumFractionDigits:2}).format(cents/100) + " Off";
}

export function resolveBonusOfferConfig(env: Record<string, string | undefined>): BonusOfferConfig {
  const gift = env.IDS_CHECKOUT_BONUS_GIFT;
  return { enabled: env.IDS_CHECKOUT_BONUS_ENABLED === "true", gift: gift === "ids_coat" || gift === "ids_merch_pack" ? gift : null };
}

export function parseBonusOfferChoice(input: unknown): BonusOfferChoice {
  if (input === "discount" || input === "gift") return input;
  throw new CheckoutRejectionError("INVALID_REQUEST", "Invalid checkout bonus choice.");
}

/** A known mower or complete system is required; accessory carts and module-only selections never qualify. */
export function qualifiesForBonusOffer(productSlug: string, includesMachine: boolean) {
  return includesMachine && (productSlug === "yarbo" || productSlug === "lymow-one-plus");
}

export function applyBonusOffer(snapshot: OrderPriceSnapshot, choice: BonusOfferChoice | undefined, config: BonusOfferConfig): OrderPriceSnapshot {
  if (!choice) return snapshot;
  const amount = choice === "discount" ? (config.discountCents ?? BONUS_DISCOUNT_CENTS) : 0;
  const machine = snapshot.chargeableItems.find(item => item.quantity === 1 && !item.includedInPackagePrice &&
    (item.itemType === "product" || item.itemType === "variant" || item.itemType === "package"));
  if (!config.enabled || !qualifiesForBonusOffer(snapshot.product.slug, Boolean(machine)) ||
      snapshot.purchaseMode === "accessories" || !machine || (!Number.isSafeInteger(amount) || amount < (choice === "discount" ? 1 : 0)) || machine.extendedAmountCents <= amount ||
      snapshot.bonusOffer || snapshot.taxQuote || snapshot.optionalServices) {
    throw new CheckoutRejectionError("INCOMPATIBLE_SELECTION", "The bonus choice is not available for this checkout.");
  }
  if (choice === "gift") {
    if (config.gift !== "ids_coat" && config.gift !== "ids_merch_pack") {
      throw new CheckoutRejectionError("INCOMPATIBLE_SELECTION", "The bonus gift is not currently available.");
    }
    return Object.freeze({ ...snapshot, bonusOffer: { choice: "gift" as const, gift: config.gift, ...(config.description ? { description: config.description } : {}) } });
  }
  if (choice !== "discount") throw new CheckoutRejectionError("INVALID_REQUEST", "Invalid checkout bonus choice.");
  // Write the promotional selling price on the machine itself. Existing bank discount
  // and tax calculations then run on net equipment, never on the support charge.
  const netMachine = machine.extendedAmountCents - amount;
  const chargeableItems = snapshot.chargeableItems.map(item => item === machine ? {
    ...item, unitAmountCents: netMachine, extendedAmountCents: netMachine,
    description: [bonusDiscountLabel(amount), item.description].filter(Boolean).join(" · "),
  } : item);
  const subtotalCents = snapshot.subtotalCents - amount;
  const { discountCents, totalCents } = resolvePaymentAdjustments(subtotalCents, snapshot.paymentMethod);
  return Object.freeze({ ...snapshot, bonusOffer: Object.freeze({ choice: "discount" as const, amountCents: amount }),
    subtotalCents, discountCents, totalCents, chargeableItems: Object.freeze(chargeableItems) });
}

export function publicBonusOffer(offer?: SavedBonusOffer) {
  return offer?.choice === "gift" ? { label: BONUS_GIFT_LABEL, discountCents: 0 }
    : offer?.choice === "discount" ? { label: bonusDiscountLabel(offer.amountCents), discountCents: offer.amountCents } : null;
}

export function bonusGiftFulfillmentLabel(offer?: SavedBonusOffer) {
  if (offer?.choice !== "gift") return null;
  return offer.gift === "ids_coat" ? "IDS coat" : offer.gift === "ids_merch_pack" ? "IDS merch package" : null;
}

export function bonusGiftStripeLine(offer?: SavedBonusOffer) {
  return bonusGiftFulfillmentLabel(offer) ? [{
    quantity: 1, price_data: { currency: "usd" as const, unit_amount: 0, product_data: { name: BONUS_GIFT_LABEL } },
  }] : [];
}
