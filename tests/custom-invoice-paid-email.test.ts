import assert from "node:assert/strict";
import test from "node:test";
import { deliverPaidInvoiceEmails, paidInvoiceEmailStartTime, type PaidInvoiceEmailDependencies } from "../lib/custom-invoices/paid-email-delivery";
import { paidInvoiceEmailMessage, type PaidInvoiceEmailAudience } from "../lib/custom-invoices/paid-email-content";

const start = "2026-12-09T01:00:00.000Z";
const eventCreated = Date.parse(start) / 1000;
const context = { invoiceNumber: "IDS-INV-EXAMPLE", amountCents: 29900, requestKind: "full" };

test("disabled, test-mode, old, and future-activation events cannot notify", () => {
  const live = { value: start, livemode: true, expectedLivemode: true, eventCreated, now: eventCreated * 1000 };
  assert.equal(paidInvoiceEmailStartTime(live), start);
  for (const change of [{ value: undefined }, { value: "bogus" }, { eventCreated: eventCreated - 1 },
    { livemode: false }, { expectedLivemode: false }, { now: eventCreated * 1000 - 1 }]) {
    assert.equal(paidInvoiceEmailStartTime({ ...live, ...change }), null);
  }
});

test("customer and owner copy do not imply a deposit paid the full invoice", () => {
  for (const audience of ["owner", "customer"] as const) {
    const result = paidInvoiceEmailMessage(audience, { ...context, requestKind: "deposit" });
    assert.match(result.text, /\$299\.00 deposit/);
    assert.doesNotMatch(result.text, /paid in full|pay again/i);
  }
  assert.match(paidInvoiceEmailMessage("customer", context).text, /Thank you/);
});

test("each recipient is independent; retry reuses its key and does not resend the successful email", async () => {
  const sent = new Set<PaidInvoiceEmailAudience>();
  const calls: Array<{to:string; idempotencyKey:string}> = [];
  let fail = true;
  const deps: PaidInvoiceEmailDependencies = {
    ownerEmail: "owner@example.test",
    async claim(audience) {
      return sent.has(audience) ? { state: "sent" } : {
        state: "claimed", token: "test-token", requestId: "test-payment",
        customerEmail: "customer@example.test", context,
      };
    },
    async finish(audience, _token, status) { if (status === "sent") sent.add(audience); },
    async send(data) {
      calls.push(data);
      if (fail && data.to === "customer@example.test") throw new Error("mock provider outage");
    },
    review() { assert.fail("not stale"); },
  };
  await assert.rejects(deliverPaidInvoiceEmails(deps), /requires retry/);
  assert.deepEqual([...sent], ["owner"]);
  fail = false;
  await deliverPaidInvoiceEmails(deps);
  await deliverPaidInvoiceEmails(deps);
  assert.equal(calls.filter(c => c.to === "owner@example.test").length, 1);
  assert.deepEqual(calls.filter(c => c.to === "customer@example.test").map(c => c.idempotencyKey),
    ["custom-invoice-paid/test-payment/customer", "custom-invoice-paid/test-payment/customer"]);
  assert.equal(calls.find(c => c.to === "owner@example.test")?.idempotencyKey, "custom-invoice-paid/test-payment/owner");
});

test("review and already-sent deliveries never emit an email; a busy claim requests retry", async () => {
  const reviewed: string[] = [];
  const deps: PaidInvoiceEmailDependencies = {
    ownerEmail: "owner@example.test",
    claim: async audience => ({ state: audience === "owner" ? "needs_review" : "sent" }),
    finish: async () => assert.fail("no claim"),
    send: async () => assert.fail("no email"),
    review: a => reviewed.push(a),
  };
  await deliverPaidInvoiceEmails(deps);
  assert.deepEqual(reviewed, ["owner"]);
  await assert.rejects(deliverPaidInvoiceEmails({ ...deps, claim: async () => ({ state: "busy" }) }), /requires retry/);
});
