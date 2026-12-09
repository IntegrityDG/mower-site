import "server-only";
import { sendServerEmail } from "@/lib/email";
import { SITE_CONTACT } from "@/lib/site-contact";
import { getSupabaseServiceClient } from "@/lib/supabase";
import { deliverPaidInvoiceEmails, paidInvoiceEmailStartTime, type PaidInvoiceEmailDependencies } from "./paid-email-delivery";

export async function notifyCustomInvoicePaid(input: {
  eventId: string; eventCreated: number; requestId: string; livemode: boolean; expectedLivemode: boolean;
}) {
  const start = paidInvoiceEmailStartTime({
    value: process.env.IDS_CUSTOM_INVOICE_PAID_EMAILS_START_AT, livemode: input.livemode,
    expectedLivemode: input.expectedLivemode, eventCreated: input.eventCreated,
  });
  if (!start) return;
  const client = getSupabaseServiceClient();
  await deliverPaidInvoiceEmails({
    ownerEmail: process.env.NOTIFY_EMAIL,
    async claim(audience) {
      const { data, error } = await client.rpc("custom_invoice_claim_paid_email", {
        p_request_id: input.requestId, p_event_id: input.eventId, p_audience: audience, p_start_at: start,
      });
      if (error || !data) throw new Error("Custom invoice email claim failed.");
      return data as Awaited<ReturnType<PaidInvoiceEmailDependencies["claim"]>>;
    },
    async finish(audience, token, status) {
      const { data, error } = await client.rpc("custom_invoice_finish_paid_email", {
        p_request_id: input.requestId, p_audience: audience, p_claim_token: token, p_status: status,
      });
      if (error || data !== true) throw new Error("Custom invoice email claim was not finalized.");
    },
    async send(message) {
      const result = await sendServerEmail({ ...message, replyTo: SITE_CONTACT.email.display });
      if (!result.data?.id) throw new Error("Custom invoice email acceptance could not be confirmed.");
    },
    review(audience) { console.error("Custom invoice email needs review", { requestId: input.requestId, audience }); },
  });
}
