import { BONUS_DISCOUNT_CENTS, type BonusGift } from "./bonus-offer";

export const CHECKOUT_BONUS_DESCRIPTION_MAX = 40;
export const CHECKOUT_BONUS_MAX_DISCOUNT_CENTS = 999_999;
export const BONUS_CAMPAIGNS = {
  ids_coat: { name: "IDS coat", descriptions: /^(?:IDS )?(?:(?:black|gray|blue|navy|winter|insulated|lightweight) )?(?:coat|jacket)$/i },
  ids_merch_pack: { name: "IDS merch package", descriptions: /^(?:IDS )?(?:(?:logo|branded|apparel) )?(?:merch(?:andise)? (?:pack|package)|apparel pack)$/i },
} as const;

export type CheckoutOfferSettings = {
  discountEnabled: boolean; discountCents: number;
  giftEnabled: boolean; gift: BonusGift | null; description: string;
  revision: string;
};

export function validateCheckoutOfferSettings(input: unknown): CheckoutOfferSettings {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid checkout offer settings.");
  const record = input as Record<string, unknown>;
  if (Object.keys(record).some(k => !["discountEnabled","discountCents","giftEnabled","gift","description","revision"].includes(k))) throw new Error("Invalid checkout offer settings.");
  const { discountEnabled, discountCents, giftEnabled, gift, revision } = record;
  const description = typeof record.description === "string" ? record.description.trim() : null;
  if (typeof discountEnabled !== "boolean" || typeof giftEnabled !== "boolean" || typeof discountCents !== "number" ||
      !Number.isSafeInteger(discountCents) || discountCents < 1 || discountCents > CHECKOUT_BONUS_MAX_DISCOUNT_CENTS ||
      (gift !== null && gift !== "ids_coat" && gift !== "ids_merch_pack") ||
      description === null || description.length > CHECKOUT_BONUS_DESCRIPTION_MAX ||
      typeof revision !== "string" || revision.length > 50 || !Number.isFinite(Date.parse(revision))) throw new Error("Enter valid checkout offer settings.");
  if (giftEnabled && !gift) throw new Error("Choose a bonus campaign before turning on the offer.");
  if (description && (!gift || !BONUS_CAMPAIGNS[gift].descriptions.test(description))) {
    throw new Error("Use a short description of the selected bonus campaign, such as IDS coat or IDS merch package.");
  }
  return { discountEnabled, discountCents, giftEnabled, gift, description, revision };
}

export const DEFAULT_CHECKOUT_OFFER_SETTINGS: CheckoutOfferSettings = Object.freeze({
  discountEnabled:false, discountCents:BONUS_DISCOUNT_CENTS, giftEnabled:false, gift:null, description:"", revision:"1970-01-01T00:00:00.000Z",
});

export function publicCheckoutOfferSettings(settings: CheckoutOfferSettings) {
  return {
    discountCents: settings.discountEnabled ? settings.discountCents : 0,
    giftAvailable: settings.giftEnabled && settings.gift !== null,
    description: settings.giftEnabled && settings.gift ? settings.description || BONUS_CAMPAIGNS[settings.gift].name : "",
    revision: settings.revision,
  };
}
export type PublicCheckoutOfferSettings = ReturnType<typeof publicCheckoutOfferSettings>;
