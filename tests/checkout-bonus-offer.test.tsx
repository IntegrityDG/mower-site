import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import type Stripe from "stripe";
import Choice from "../components/customer-paths/purchase/CheckoutBonusChoice";
import { applyBonusOffer, bonusGiftFulfillmentLabel, bonusGiftStripeLine, publicBonusOffer, resolveBonusOfferConfig } from "../lib/checkout/bonus-offer";
import { DEFAULT_CHECKOUT_OFFER_SETTINGS, publicCheckoutOfferSettings, validateCheckoutOfferSettings } from "../lib/checkout/bonus-offer-settings";
import { safeProjection } from "../lib/checkout/order-projection";
import { readFileSync } from "node:fs";
import { checkoutRequestFingerprint } from "../lib/checkout/idempotency";
import { parseCheckoutRequest } from "../lib/checkout/request-schema";
import { resolvePaymentAdjustments } from "../lib/checkout/payment-pricing";
import { addOptionalServices } from "../lib/checkout/optional-services";
import { buildCardCheckoutSession } from "../lib/stripe/checkout-session";
import { buildAchCheckoutSession } from "../lib/stripe/ach-checkout-session";
import { buildWireCheckoutSession } from "../lib/stripe/wire-checkout-session";
import { quoteEquipmentTaxSandbox } from "../lib/stripe/equipment-tax-sandbox";
import type { CheckoutPaymentMethod, CheckoutRequest, OrderPriceSnapshot } from "../lib/checkout/types";

const config = resolveBonusOfferConfig({ IDS_CHECKOUT_BONUS_ENABLED:"true", IDS_CHECKOUT_BONUS_GIFT:"ids_coat" });
const revision="2026-12-08T18:00:00Z";
const request: CheckoutRequest = {
  requestId:"187d67d1-62fc-4d31-b11f-d4be5f3eaf07", paymentMethod:"card",
  selection:{ productId:"9207e111-5e4e-43c3-a232-cd73e61bd5f6", variantId:null, packageId:null, purchaseMode:"standard", includeBaseProduct:true, options:[] },
  customer:{ name:"Fixture", email:"fixture@example.com", phone:null },
  shippingAddress:{ line1:"1 Sample Road",line2:null,city:"Fixture",state:"MO",postalCode:"63967",country:"US" },
};
function fixture(paymentMethod: CheckoutPaymentMethod, itemType: "product" | "package" | "option" = "package"): OrderPriceSnapshot {
  const amount = 300_005;
  return {
    currency:"usd", paymentMethod, purchaseMode:"standard", product:{ id:request.selection.productId, slug:"lymow-one-plus", name:"Fixture mower" }, variant:null,
    chargeableItems:[{ itemType, sourceId:"fixture-catalog-item", sku:null, name:"Fixture mower", description:null, quantity:1, unitAmountCents:amount, extendedAmountCents:amount, includedInPackagePrice:false, parentSourceId:null }],
    includedPackageComponents:[], ...resolvePaymentAdjustments(amount,paymentMethod), pricedAt:"2026-12-08T18:00:00Z",
    warnings:[], catalogSources:[], safeMetadata:{ phase:"4B2B",discountPolicy:paymentMethod === "wire_transfer" ? "bank-payment-275bps-v1" : "none" },
  };
}
const sessionInput = (snapshot: OrderPriceSnapshot) => ({ snapshot,orderId:"order",attemptId:"attempt",publicReference:"IDS-FIXTURE",customerEmail:null,appBaseUrl:"https://example.com",signingSecret:"fixture-only",returnPath:"/equipment/lymow-one-plus",cancelExpiresAt:1800000,taxDelivery:{ name:"Fixture",address:request.shippingAddress } });
function sessionFor(snapshot: OrderPriceSnapshot) {
  const data = sessionInput(snapshot);
  return snapshot.paymentMethod === "card" ? buildCardCheckoutSession(data) : snapshot.paymentMethod === "ach_debit" ? buildAchCheckoutSession(data) : buildWireCheckoutSession({ ...data,stripeCustomerId:"cus_Fixture" });
}
test("checkout renders only the exact two labels and no more than one checked box", () => {
  const html=renderToStaticMarkup(<Choice choice="gift" discountCents={12500} giftAvailable disabled={false} onChange={()=>{}} />);
  assert.equal((html.match(/type="checkbox"/g)??[]).length,2);
  assert.equal((html.match(/checked=""/g)??[]).length,1);
  assert.match(html,/\$125 Off/);
  assert.match(html,/Free Bonus Offer/);
  assert.match(html, /<span[^>]*>Free Bonus Offer<\/span><\/label>/);
  assert.doesNotMatch(html, /IDS coat|IDS merch package/);
  assert.doesNotMatch(html,/for merchandise/i);
  assert.doesNotMatch(renderToStaticMarkup(<Choice choice={undefined} discountCents={12500} giftAvailable={false} disabled={false} onChange={()=>{}} />), /Free Bonus Offer/);
});
test("server accepts exactly one enum choice; no names, forms, or custom gift info", () => {
  assert.equal(parseCheckoutRequest({ ...request,bonusOffer:"gift",bonusOfferRevision:revision }).bonusOffer,"gift");
  assert.equal(parseCheckoutRequest(request).bonusOffer,undefined);
  assert.throws(()=>parseCheckoutRequest({...request,bonusOffer:"gift"}));
  assert.throws(()=>parseCheckoutRequest({...request,bonusOfferRevision:revision}));
  for (const invalid of [["gift","discount"],{gift:"anything"},null,"anything"]) assert.throws(()=>parseCheckoutRequest({ ...request,bonusOffer:invalid }));
  assert.throws(()=>parseCheckoutRequest({ ...request,bonusOffer:"gift",giftName:"unapproved" }));
  assert.notEqual(checkoutRequestFingerprint({ ...request,bonusOffer:"gift" }),checkoutRequestFingerprint({ ...request,bonusOffer:"discount" }));
});
test("feature is off by default, gift ID allowlisted, and modules and accessories ineligible", () => {
  assert.deepEqual(resolveBonusOfferConfig({}),{ enabled:false,gift:null });
  const invalid = resolveBonusOfferConfig({ IDS_CHECKOUT_BONUS_ENABLED:"true",IDS_CHECKOUT_BONUS_GIFT:"arbitrary" });
  const snapshot=fixture("card");
  assert.throws(()=>applyBonusOffer(snapshot,"gift",invalid));
  assert.throws(()=>applyBonusOffer(snapshot,"discount",resolveBonusOfferConfig({})));
  assert.throws(()=>applyBonusOffer(fixture("card","option"),"gift",config));
  assert.throws(()=>applyBonusOffer({ ...snapshot,purchaseMode:"accessories" },"discount",config));
  assert.strictEqual(applyBonusOffer(snapshot,undefined,config),snapshot);
});
for (const method of ["card","ach_debit","wire_transfer"] as const) {
  for (const choice of ["discount","gift"] as const) {
    test(`${method}: ${choice} survives tax and the hosted payment amount`,async()=>{
      const original=fixture(method);
      let snapshot=applyBonusOffer(original,choice,config);
      const net=original.subtotalCents-(choice==="discount"?12500:0);
      assert.equal(snapshot.subtotalCents,net);
      assert.equal(snapshot.discountCents,resolvePaymentAdjustments(net,method).discountCents);
      assert.equal(snapshot.chargeableItems[0].extendedAmountCents,net);
      assert.equal(publicBonusOffer(snapshot.bonusOffer)?.discountCents,choice==="discount"?12500:0);
      assert.throws(()=>applyBonusOffer(snapshot,choice,config));
      if (method !== "wire_transfer") {
        const supportRequest={ ...request, optionalServices:{ install:false,setup:false,remoteSupport:true,acceptedSupportTerms:true } };
        snapshot=addOptionalServices(snapshot,supportRequest,true);
        assert.equal(snapshot.chargeableItems.at(-1)?.extendedAmountCents,10000);
      }
      const taxed=await quoteEquipmentTaxSandbox(snapshot,request.shippingAddress,{create:async params=>{
        assert.equal(params.line_items.reduce((n,l)=>n+l.amount,0),snapshot.totalCents);
        assert.ok(params.line_items.every(l=>l.amount>0));
        return { id:"taxcalc_Fixture",livemode:false,currency:"usd",tax_amount_inclusive:0,tax_amount_exclusive:2222,amount_total:snapshot.totalCents+2222 } as Stripe.Tax.Calculation;
      }});
      const lines=sessionFor(taxed).line_items!;
      assert.equal(lines.reduce((n,l)=>n+l.quantity!*l.price_data!.unit_amount!,0),taxed.totalCents);
      assert.equal(lines.filter(l=>l.price_data?.product_data?.name==="Free Bonus Offer").length,choice==="gift"?1:0);
      assert.equal(bonusGiftStripeLine(taxed.bonusOffer).at(0)?.price_data.unit_amount,choice==="gift"?0:undefined);
      assert.equal(bonusGiftFulfillmentLabel(taxed.bonusOffer),choice==="gift"?"IDS coat":null);
    });
  }
}

test("gift confirmation projects only public wording; owner notification includes the fulfillment item", () => {
  const snapshot=applyBonusOffer(fixture("card"),"gift",config);
  const view=safeProjection({
    orderId:"order",attemptId:"attempt",customerId:"customer",publicReference:"IDS-FIXTURE",attemptStatus:"succeeded",
    paymentStatus:"paid",orderStatus:"confirmed",fulfillmentStatus:"pending",currency:"usd",
    totalCents:snapshot.totalCents,refundedCents:0,fundedAmountCents:null,amountRemainingCents:null,
    snapshot,sessionId:null,paymentIntentId:null,
  });
  assert.deepEqual(view.bonus,{ label:"Free Bonus Offer",discountCents:0 });
  assert.doesNotMatch(JSON.stringify(view),/ids_coat/);
  const notification=readFileSync("lib/notifications/payment-notifications.ts","utf8");
  assert.match(notification,/\$\{bonus.label\} selected/);
  assert.match(notification,/\.\.\.bonusLines/);
});

test("admin defaults to off, switches independent, campaign descriptions bounded and explicit", () => {
  const defaults=DEFAULT_CHECKOUT_OFFER_SETTINGS;
  assert.deepEqual(publicCheckoutOfferSettings(defaults),{ discountCents:0,giftAvailable:false,description:"",revision:defaults.revision });
  const cash=validateCheckoutOfferSettings({...defaults,discountEnabled:true,discountCents:10350});
  const snapshot=applyBonusOffer(fixture("card"),"discount",{enabled:true,gift:null,discountCents:cash.discountCents});
  assert.deepEqual(publicBonusOffer(snapshot.bonusOffer),{label:"$103.50 Off",discountCents:10350});
  const gift=validateCheckoutOfferSettings({...defaults,giftEnabled:true,gift:"ids_coat",description:"IDS navy jacket"});
  assert.equal(publicCheckoutOfferSettings(gift).description,"IDS navy jacket");
  assert.equal(publicCheckoutOfferSettings(gift).discountCents,0);
  for(const invalid of [{...defaults,giftEnabled:true},{...gift,description:"x".repeat(41)},{...gift,gift:"unlisted"},{...gift,description:"unrelated item"},{...cash,discountCents:0}]) assert.throws(()=>validateCheckoutOfferSettings(invalid));
});
test("operational discounts use authoritative machine price and the admin route authenticates reads and writes",()=>{
  const pricing=readFileSync("lib/checkout/equipment-pricing.ts","utf8");
  assert.match(pricing,/input.bonusOffer === "discount" && activeSalePriceCents/);
  assert.match(pricing,/currentPrice\(withoutBonusStacking\(packagePriceSource\)/);
  const resolver=readFileSync("lib/checkout/pricing-resolver.ts","utf8");
  assert.match(resolver,/settings.revision !== input.bonusOfferRevision/);
  const route=readFileSync("app/api/admin/checkout-offers/route.ts","utf8");
  assert.equal((route.match(/!\(await isReviewAdmin\(\)\)/g)??[]).length,2);
  assert.match(route,/validateCheckoutOfferSettings\(JSON.parse/);
});
