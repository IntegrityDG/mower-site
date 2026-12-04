import assert from "node:assert/strict";
import test from "node:test";
import { parseCheckoutRequest } from "../lib/checkout/request-schema";
import { isContiguousUsShippingState } from "../lib/checkout/shipping-destination";

const fixture = { requestId: "12121212-1212-4212-8212-121212121212",
  customer: { name: "Synthetic shopper", email: "shopper@example.invalid", phone: null },
  referral: null,
  shippingAddress: { line1: "1 Example St", line2: null, city: "Example", state: "MO", postalCode: "63967", country: "US" } };

for (const paymentMethod of ["card", "ach_debit", "wire_transfer"]) {
  for (const purchaseMode of ["standard", "complete-system", "individual-equipment", "accessories"]) {
    test(`${paymentMethod} ${purchaseMode}: lower-48 gate is independent of product selection`, () => {
      const payload = { ...fixture, paymentMethod, selection: {
        productId: "13131313-1313-4313-8313-131313131313", variantId: null, packageId: null,
        options: [], includeBaseProduct: purchaseMode !== "accessories", purchaseMode,
      } };
      assert.doesNotThrow(() => parseCheckoutRequest(payload));
      for (const [country,state] of [["US","AK"],["US","Hawaii"],["US","DC"],["US","Puerto Rico"],["US","AE"],["US","GU"],["CA","ON"],["GB","MO"]]) {
        assert.throws(() => parseCheckoutRequest({ ...payload, shippingAddress: { ...payload.shippingAddress, country, state } }),
          { code: "UNSUPPORTED_SHIPPING_DESTINATION" });
      }
    });
  }
}
test("supports common entries on both coasts and normalizes state-name case", () => {
  for (const state of [" California ", "mAiNe", "WA", "fl", " missouri "]) {
    assert.equal(isContiguousUsShippingState(state), true);
  }
});
