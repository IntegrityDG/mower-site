import "server-only";
import { getSupabaseServiceClient } from "@/lib/supabase";
import { DEFAULT_CHECKOUT_OFFER_SETTINGS, validateCheckoutOfferSettings, type CheckoutOfferSettings } from "./bonus-offer-settings";

const columns = "discount_enabled,discount_cents,gift_enabled,gift,description,updated_at";
const settingsTable = () => getSupabaseServiceClient().schema("catalog_private").from("checkout_offer_settings");
const fromRow = (row: Record<string, unknown>) => validateCheckoutOfferSettings({
  discountEnabled:row.discount_enabled,discountCents:row.discount_cents,giftEnabled:row.gift_enabled,
  gift:row.gift,description:row.description,revision:row.updated_at,
});
export class CheckoutOfferSettingsConflict extends Error {}
export async function readCheckoutOfferSettings() {
  const { data, error } = await settingsTable().select(columns).eq("id","default").single();
  if (error || !data) throw new Error("Checkout offer settings are unavailable.");
  return fromRow(data);
}
export async function readCheckoutOfferSettingsFailSafe() {
  try { return await readCheckoutOfferSettings(); }
  catch { return DEFAULT_CHECKOUT_OFFER_SETTINGS; }
}
export async function saveCheckoutOfferSettings(s: CheckoutOfferSettings) {
  const {data,error} = await settingsTable().update({
    discount_enabled:s.discountEnabled,discount_cents:s.discountCents,gift_enabled:s.giftEnabled,
    gift:s.gift,description:s.description,updated_at:new Date().toISOString(),
  }).eq("id","default").eq("updated_at",s.revision).select(columns).maybeSingle();
  if (error) throw new Error("Unable to save checkout offers.");
  if (!data) throw new CheckoutOfferSettingsConflict("Checkout offers changed in another tab. Reload before saving.");
  return fromRow(data);
}
