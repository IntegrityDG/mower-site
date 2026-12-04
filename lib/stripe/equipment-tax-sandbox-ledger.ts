import "server-only";
import { getSupabaseServiceClient } from "@/lib/supabase";
import type { CheckoutRecord } from "@/lib/checkout/order-repository";
import { getStripeConfiguration } from "./config";
import { allowEquipmentTaxSandbox, usesLiveEquipmentTaxDatabase } from "./equipment-tax-sandbox";
import { getStripeServerClient } from "./server";

type Ledger = { saleId?: string; reversalId?: string; partialRefundReview?: boolean };

async function ledger(p_order_id: string, p_sale_id?: string, p_reversal_id?: string, p_review = false): Promise<Ledger> {
  const result = await getSupabaseServiceClient().rpc("checkout_equipment_tax_sandbox_ledger",
    { p_order_id, p_sale_id, p_reversal_id, p_review });
  if (result.error || !result.data) throw new Error("Unable to persist the equipment tax sandbox ledger.");
  return result.data as Ledger;
}

function shouldRecord(record: CheckoutRecord) {
  if (!record.snapshot.taxQuote || record.snapshot.taxCents === 0) return false;
  const config = getStripeConfiguration();
  // A live tax posting must still complete for an existing paid order when
  // new live quotes are switched off during a rollback.
  const expected = record.snapshot.taxQuote.sandbox ? allowEquipmentTaxSandbox(process.env, config) :
    (config.livemode && config.appBaseUrl === "https://integrityautomowers.com" && usesLiveEquipmentTaxDatabase(process.env));
  if (!expected ||
    !Number.isSafeInteger(record.snapshot.taxCents) || record.snapshot.taxCents < 0) {
    throw new Error("Equipment tax ledger environment does not match the stored quote mode.");
  }
  return true;
}

export async function postEquipmentTaxSandboxSale(record: CheckoutRecord) {
  if (!shouldRecord(record)) return;
  const saved = await ledger(record.orderId);
  if (saved.saleId) return saved.saleId;
  const reference = `ids-tax-sale:${record.orderId}`;
  const transaction = await getStripeServerClient().tax.transactions.createFromCalculation({
    calculation: record.snapshot.taxQuote!.calculationId, reference,
  }, { idempotencyKey: reference });
  if (transaction.livemode === record.snapshot.taxQuote!.sandbox || transaction.type !== "transaction" || transaction.reference !== reference ||
    !/^tax_[A-Za-z0-9]+$/.test(transaction.id)) throw new Error("Unexpected sandbox tax sale response.");
  return (await ledger(record.orderId, transaction.id)).saleId;
}

export async function postEquipmentTaxSandboxRefund(record: CheckoutRecord, cumulativeRefunded: number) {
  if (!shouldRecord(record)) return;
  if (!Number.isSafeInteger(cumulativeRefunded) || cumulativeRefunded <= 0 || cumulativeRefunded > record.totalCents)
    throw new Error("Invalid sandbox tax refund amount.");
  // Stripe's charge event supplies a cumulative dollar amount, not its merchandise
  // lines or the refunded tax. Don't invent a partial tax adjustment.
  const saleId = await postEquipmentTaxSandboxSale(record);
  if (!saleId) throw new Error("Missing original sandbox tax sale.");
  if (cumulativeRefunded < record.totalCents) {
    await ledger(record.orderId, undefined, undefined, true);
    return;
  }
  if ((await ledger(record.orderId)).reversalId) return;
  const reference = `ids-tax-full-refund:${record.orderId}`;
  const reversal = await getStripeServerClient().tax.transactions.createReversal({
    original_transaction: saleId, reference, mode: "full",
  }, { idempotencyKey: reference });
  if (reversal.livemode === record.snapshot.taxQuote!.sandbox || reversal.type !== "reversal" || reversal.reference !== reference ||
    reversal.reversal?.original_transaction !== saleId || !/^tax_[A-Za-z0-9]+$/.test(reversal.id)) {
    throw new Error("Unexpected sandbox tax reversal response.");
  }
  await ledger(record.orderId, undefined, reversal.id);
}
