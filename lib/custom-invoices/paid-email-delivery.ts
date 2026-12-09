import { paidInvoiceEmailMessage, type PaidInvoiceEmailAudience, type PaidInvoiceEmailContext } from "./paid-email-content";

type Claim =
  | { state: "skipped" | "sent" | "busy" | "needs_review" }
  | { state: "claimed"; token: string; requestId: string; customerEmail: string; context: PaidInvoiceEmailContext };

export type PaidInvoiceEmailDependencies = {
  claim: (audience: PaidInvoiceEmailAudience) => Promise<Claim>;
  finish: (audience: PaidInvoiceEmailAudience, token: string, status: "sent" | "failed") => Promise<void>;
  send: (input: { to: string; subject: string; text: string; idempotencyKey: string }) => Promise<void>;
  ownerEmail: string | undefined;
  review: (audience: PaidInvoiceEmailAudience) => void;
};

export function paidInvoiceEmailStartTime(input: { value?: string; livemode: boolean; expectedLivemode: boolean; eventCreated: number; now?: number }) {
  const start = input.value ? Date.parse(input.value) : NaN;
  const eventAt = input.eventCreated * 1000;
  if (!input.livemode || !input.expectedLivemode || !Number.isFinite(start) ||
      !Number.isFinite(eventAt) || start > (input.now ?? Date.now()) || eventAt < start) return null;
  return new Date(start).toISOString();
}

export async function deliverPaidInvoiceEmails(deps: PaidInvoiceEmailDependencies) {
  const results = await Promise.allSettled((["owner", "customer"] as const).map(async (audience) => {
    const claim = await deps.claim(audience);
    if (claim.state === "needs_review") deps.review(audience);
    if (claim.state === "busy") throw new Error("Custom invoice email in progress.");
    if (claim.state !== "claimed") return;
    const to = (audience === "owner" ? deps.ownerEmail : claim.customerEmail)?.trim();
    try {
      if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new Error("Custom invoice email recipient unavailable.");
      await deps.send({ to, ...paidInvoiceEmailMessage(audience, claim.context), idempotencyKey: `custom-invoice-paid/${claim.requestId}/${audience}` });
    } catch {
      await deps.finish(audience, claim.token, "failed").catch(() => undefined);
      throw new Error("Custom invoice email delivery failed.");
    }
    // If this write fails after acceptance, retry with the same provider key, not a second message.
    await deps.finish(audience, claim.token, "sent");
  }));
  if (results.some((result) => result.status === "rejected")) throw new Error("Custom invoice email requires retry.");
}
