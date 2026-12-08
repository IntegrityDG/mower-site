import assert from "node:assert/strict";
import test from "node:test";

import {
  checkoutPaymentMethodValue,
  formatPaymentCents,
  paymentMethodCheckoutPayload,
} from "./payment-methods";
test("payment estimates keep exact cents", () => {
  assert.equal(formatPaymentCents(354800), "$3,548.00");
  assert.equal(formatPaymentCents(12345), "$123.45");
});

test("checkout payload keeps calculated ACH display fields out of the request", () => {
  const payload = paymentMethodCheckoutPayload("ach");

  assert.deepEqual(payload, { paymentMethod: "ach_debit" });
  assert.equal("discountRate" in payload, false);
  assert.equal("savingsCents" in payload, false);
  assert.equal("discountedAchTotalCents" in payload, false);
  assert.equal("regularCardTotalCents" in payload, false);
});

test("Card and ACH checkout method routing values remain unchanged", () => {
  assert.equal(checkoutPaymentMethodValue("card"), "card");
  assert.equal(checkoutPaymentMethodValue("ach"), "ach_debit");
});
