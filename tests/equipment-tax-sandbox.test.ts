import assert from "node:assert/strict";
import test from "node:test";
import type Stripe from "stripe";
import { allowEquipmentTaxLive, allowEquipmentTaxSandbox, quoteEquipmentTaxSandbox } from "../lib/stripe/equipment-tax-sandbox";
import { buildCardCheckoutSession } from "../lib/stripe/checkout-session";
import { buildAchCheckoutSession } from "../lib/stripe/ach-checkout-session";
import { buildWireCheckoutSession } from "../lib/stripe/wire-checkout-session";
import { reconcileCompletedSession } from "../lib/stripe/webhook-policy";
import { reconcileAchIntent } from "../lib/stripe/ach-webhook-policy";
import { reconcileWireIntent } from "../lib/stripe/wire-webhook-policy";
import { resolvePaymentAdjustments } from "../lib/checkout/payment-pricing";
import type { OrderPriceSnapshot, StructuredShippingAddress } from "../lib/checkout/types";

const shipping: StructuredShippingAddress = { line1:"1 Example St", line2:null, city:"Example", state:"Missouri", postalCode:"63967", country:"US" };
const fixtureAmount = 264900;
const base: OrderPriceSnapshot = {
  product: { id: "equipment", slug: "sample-brand", name: "Synthetic mower" }, variant:null, currency:"usd",
  purchaseMode:"standard", chargeableItems:[{ itemType:"product", sourceId:"equipment", sku:null, name:"Synthetic mower",
    description:null, quantity:1, unitAmountCents:fixtureAmount, extendedAmountCents:fixtureAmount,
    includedInPackagePrice:false,parentSourceId:null }],
  includedPackageComponents:[], ...resolvePaymentAdjustments(fixtureAmount, "card"), paymentMethod:"card",
  warnings:[], catalogSources:[], pricedAt:"2026-12-04T17:00:00Z", safeMetadata:{ phase:"4B2B", discountPolicy:"none" },
};
const env = { IDS_EQUIPMENT_TAX_SANDBOX:"enabled", STRIPE_SECRET_KEY:"sk_test_fixture",
  SUPABASE_URL:"http://127.0.0.1:54321", IDS_TAX_SANDBOX_DATABASE_URL:"http://127.0.0.1:54321" };
const config = { livemode:false, appBaseUrl:"http://localhost:3132" };
const testQuote = (overrides: Partial<Stripe.Tax.Calculation> = {}) => ({
  create: async (params: Stripe.Tax.CalculationCreateParams) => {
    assert.equal(params.customer_details?.address_source,"shipping");
    assert.equal(params.customer_details?.address?.state,"MO");
    assert.ok(params.line_items.every(line => line.tax_code === "txcd_99999999" && line.tax_behavior === "exclusive"));
    const preTax=params.line_items.reduce((sum,item)=>sum+item.amount,0);
    const tax=Math.round(preTax*8475/100000);
    return { id:"taxcalc_FixtureOnly", livemode:false, currency:"usd", tax_amount_inclusive:0,
      tax_amount_exclusive:tax, amount_total:preTax+tax, ...overrides } as Stripe.Tax.Calculation;
  },
});
test("sandbox is off by default and cannot activate with live Stripe, the public site, production deploy, or IDS production DB",()=>{
  assert.equal(allowEquipmentTaxSandbox({},config),false);
  assert.equal(allowEquipmentTaxSandbox(env,config),true);
  assert.throws(()=>allowEquipmentTaxSandbox(env,{ ...config,livemode:true }));
  assert.throws(()=>allowEquipmentTaxSandbox(env,{ ...config,appBaseUrl:"https://integrityautomowers.com" }));
  assert.throws(()=>allowEquipmentTaxSandbox({ ...env,VERCEL_ENV:"production" },config));
  const production="https://zyualbcbjchuhajyrpvw.supabase.co";
  assert.throws(()=>allowEquipmentTaxSandbox({ ...env, SUPABASE_URL:production, IDS_TAX_SANDBOX_DATABASE_URL:production },config));
  assert.throws(()=>allowEquipmentTaxSandbox({ ...env, STRIPE_SECRET_KEY:"sk_live_fixture" },config));
});
for(const paymentMethod of ["card","ach_debit","wire_transfer"] as const) {
  test(`${paymentMethod}: frozen tax survives pricing, hosted payment params and paid reconciliation`,async()=>{
    const preTax={ ...base,...resolvePaymentAdjustments(fixtureAmount,paymentMethod),paymentMethod };
    const snapshot=await quoteEquipmentTaxSandbox(preTax,shipping,testQuote());
    assert.equal(snapshot.totalCents,preTax.totalCents+snapshot.taxCents);
    assert.equal(snapshot.taxCents,paymentMethod==="wire_transfer"?21833:22450);
    const input={ snapshot, orderId:"order", attemptId:"attempt", publicReference:"IDS-X",
      customerEmail:null, appBaseUrl:"https://example.com", signingSecret:"fixture",
      returnPath:"/equipment/example",cancelExpiresAt:1800000,taxDelivery:{ name:"Fixture",address:shipping } };
    const params=paymentMethod==="card"?buildCardCheckoutSession(input):paymentMethod==="ach_debit"?
      buildAchCheckoutSession(input):buildWireCheckoutSession({ ...input,stripeCustomerId:"cus_Fixture" });
    assert.equal(params.shipping_address_collection,undefined);
    assert.equal(params.billing_address_collection,"required");
    assert.equal(params.payment_intent_data?.shipping?.address?.state,"MO");
    assert.equal(params.line_items?.at(-1)?.price_data?.product_data?.name,"Sales tax (sandbox)");
    assert.equal(params.line_items?.reduce((sum,i)=>sum+i.quantity!*i.price_data!.unit_amount!,0),snapshot.totalCents);
    const meta={ order_id:"order",attempt_id:"attempt",payment_method:paymentMethod };
    const rec={ orderId:"order",attemptId:"attempt",currency:"usd" as const,totalCents:snapshot.totalCents };
    if(paymentMethod==="card") {
      const session={ livemode:false,status:"complete",mode:"payment",paymentMethodTypes:["card"],clientReferenceId:"order",
        metadata:meta,currency:"usd",amountTotal:snapshot.totalCents,paymentStatus:"paid" };
      assert.equal(reconcileCompletedSession(session,rec,false),"paid");
      assert.throws(()=>reconcileCompletedSession(session,{ ...rec,totalCents:preTax.totalCents },false));
    } else {
      const pi={ livemode:false,status:"succeeded",paymentMethodTypes:[paymentMethod==="ach_debit"?"us_bank_account":"customer_balance"],
        metadata:meta,currency:"usd",amount:snapshot.totalCents,amountReceived:snapshot.totalCents };
      if(paymentMethod==="ach_debit") assert.equal(reconcileAchIntent(pi,rec,false),"paid");
      else assert.equal(reconcileWireIntent(pi,rec,false).kind,"paid");
    }
  });
}
test("reject unavailable, wrong-mode, zero-Missouri and inconsistent tax quotes",async()=>{
  for(const overrides of [{ livemode:true },{ amount_total:1 },{ amount_total:fixtureAmount,tax_amount_exclusive:0 },
    { id:"bad_id" },{ tax_amount_inclusive:5 }]) {
    await assert.rejects(quoteEquipmentTaxSandbox(base,shipping,testQuote(overrides)));
  }
  await assert.rejects(quoteEquipmentTaxSandbox({ ...base, chargeableItems:[{ ...base.chargeableItems[0],itemType:"fee" }] },
    shipping,testQuote()),/requires a separate quote/);
});

test("an otherwise valid zero-tax quote outside Missouri stays zero and adds no Stripe tax line", async () => {
  const idaho = { ...shipping, city: "Boise", state: "ID", postalCode: "83702" };
  const result = await quoteEquipmentTaxSandbox(base, idaho, { create: async params => {
    assert.equal(params.customer_details?.address?.state, "ID");
    assert.equal(params.line_items[0]?.tax_code, "txcd_99999999");
    return { id:"taxcalc_IdahoFixture", livemode:false, currency:"usd", tax_amount_inclusive:0,
      tax_amount_exclusive:0, amount_total:fixtureAmount } as Stripe.Tax.Calculation;
  }});
  assert.equal(result.taxCents, 0);
  const session = buildCardCheckoutSession({snapshot:result,orderId:"order",attemptId:"attempt",
    publicReference:"IDS-X",customerEmail:null,appBaseUrl:"https://example.com",signingSecret:"fixture",
    returnPath:"/equipment/example",cancelExpiresAt:1800000,taxDelivery:{name:"Fixture",address:idaho}});
  assert.equal(session.line_items?.length, 1);
  assert.equal(session.payment_intent_data?.shipping?.address?.state, "ID");
});

test("sandbox separates approved support without discounting its fee; setup and installation are booking-only", async () => {
  const pre = { ...base, ...resolvePaymentAdjustments(fixtureAmount,"ach_debit"), paymentMethod:"ach_debit" as const };
  const support = { itemType:"fee" as const, sourceId:"ids-remote-support-v1",sku:"IDS-REMOTE-SUPPORT", name:"Remote Support — first month",
    description:null,quantity:1,unitAmountCents:10000,extendedAmountCents:10000,includedInPackagePrice:false,parentSourceId:null };
  const snap = {...pre, subtotalCents:pre.subtotalCents+10000,totalCents:pre.totalCents+10000,
    chargeableItems:[...pre.chargeableItems,support], optionalServices:{install:true,setup:true,remoteSupport:true,acceptedSupportTerms:true}};
  const result = await quoteEquipmentTaxSandbox(snap,shipping,{create: async p=>{
    assert.deepEqual(p.line_items.map(i=>[i.amount,i.tax_code]),[[fixtureAmount,"txcd_99999999"],[10000,"txcd_00000000"]]);
    return {id:"taxcalc_MixedFixture",livemode:false,currency:"usd",tax_amount_inclusive:0,tax_amount_exclusive:22450,
      amount_total:snap.totalCents+22450} as Stripe.Tax.Calculation;
  }});
  const hosted=buildAchCheckoutSession({snapshot:result,orderId:"order",attemptId:"attempt",publicReference:"IDS-X",customerEmail:null,
    appBaseUrl:"https://example.com",signingSecret:"fixture",returnPath:"/equipment/example",cancelExpiresAt:1800000,
    taxDelivery:{name:"Fixture",address:shipping}});
  assert.deepEqual(hosted.line_items?.map(l=>l.price_data?.unit_amount),[fixtureAmount,10000,22450]);
  for(const changed of [{...support,sourceId:"unclassified"}, {...support,sku:"different"}, {...support,quantity:2}]) {
    await assert.rejects(quoteEquipmentTaxSandbox({...snap,chargeableItems:[...pre.chargeableItems,changed]},shipping,
      {create:async()=>assert.fail("unclassified service reached Stripe")}),/requires a separate quote/);
  }
  await assert.rejects(quoteEquipmentTaxSandbox({...snap,optionalServices:{...snap.optionalServices,acceptedSupportTerms:false}},shipping,
    {create:async()=>assert.fail("unaccepted service reached Stripe")}),/requires a separate quote/);
});

test("live tax is opt-in and constrained to canonical production Stripe and database", () => {
  const cid = {livemode:true,appBaseUrl:"https://integrityautomowers.com"};
  const liveEnv = {IDS_EQUIPMENT_TAX_LIVE:"enabled",VERCEL_ENV:"production",STRIPE_SECRET_KEY:"sk_live_fixture",
    SUPABASE_URL:"https://zyualbcbjchuhajyrpvw.supabase.co"};
  assert.equal(allowEquipmentTaxLive({},cid),false);
  assert.equal(allowEquipmentTaxLive(liveEnv,cid),true);
  assert.throws(()=>allowEquipmentTaxLive({...liveEnv,VERCEL_ENV:"preview"},cid));
  assert.throws(()=>allowEquipmentTaxLive({...liveEnv,IDS_EQUIPMENT_TAX_SANDBOX:"enabled"},cid));
  assert.throws(()=>allowEquipmentTaxLive({...liveEnv,STRIPE_SECRET_KEY:"sk_test_fixture"},cid));
  assert.throws(()=>allowEquipmentTaxLive({...liveEnv,SUPABASE_URL:"https://another.supabase.co"},cid));
  assert.throws(()=>allowEquipmentTaxLive(liveEnv,{...cid,livemode:false}));
  assert.throws(()=>allowEquipmentTaxLive(liveEnv,{...cid,appBaseUrl:"https://preview.vercel.app"}));
});

test("live checkout rejects a sandbox tax quote and labels a genuine live charge plainly", async () => {
  await assert.rejects(quoteEquipmentTaxSandbox(base,shipping,testQuote(),true));
  const live = await quoteEquipmentTaxSandbox(base,shipping,testQuote({livemode:true}),true);
  assert.equal(live.taxQuote?.sandbox,false);
  const session = buildCardCheckoutSession({snapshot:live,orderId:"order",attemptId:"attempt",
    publicReference:"IDS-X",customerEmail:null,appBaseUrl:"https://integrityautomowers.com",signingSecret:"fixture",
    returnPath:"/equipment/example",cancelExpiresAt:1800000,taxDelivery:{name:"Fixture",address:shipping}});
  assert.equal(session.line_items?.at(-1)?.price_data?.product_data?.name,"Sales tax");
  assert.equal(session.shipping_address_collection,undefined);
});
