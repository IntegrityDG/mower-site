"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BONUS_CAMPAIGNS, CHECKOUT_BONUS_DESCRIPTION_MAX, CHECKOUT_BONUS_MAX_DISCOUNT_CENTS, type CheckoutOfferSettings } from "@/lib/checkout/bonus-offer-settings";
import { bonusDiscountLabel } from "@/lib/checkout/bonus-offer";

export default function CheckoutOffersEditor({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [value,setValue] = useState<CheckoutOfferSettings|null>(null);
  const [amount,setAmount] = useState("");
  const [message,setMessage] = useState("");
  const [saving,setSaving] = useState(false);
  const [reload,setReload] = useState(0);
  const [denied,setDenied] = useState(false);
  useEffect(() => { if (denied) onUnauthorized(); }, [denied,onUnauthorized]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/checkout-offers", {cache:"no-store",signal:controller.signal}).then(async response => {
      if (response.status === 401) { setDenied(true); return; }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Checkout offers could not be loaded.");
      setValue(data.settings);
      setAmount((data.settings.discountCents/100).toFixed(2));
      setMessage("");
    }).catch(error => { if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "Checkout offers could not be loaded."); });
    return () => controller.abort();
  }, [reload]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!value || saving) return;
    const cents = Math.round(Number(amount)*100);
    if (!/^\d{1,4}(?:\.\d{1,2})?$/.test(amount.trim()) || cents < 1 || cents > CHECKOUT_BONUS_MAX_DISCOUNT_CENTS) {
      setMessage("Enter an amount from $0.01 to $9,999.99."); return;
    }
    setSaving(true); setMessage("");
    try {
      const response=await fetch("/api/admin/checkout-offers",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({...value,discountCents:cents})});
      if (response.status===401) { setDenied(true); return; }
      const data=await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to save checkout offers.");
      setValue(data.settings); setAmount((data.settings.discountCents/100).toFixed(2)); setMessage("Checkout offers saved.");
    } catch(error) { setMessage(error instanceof Error ? error.message : "Unable to save checkout offers."); }
    finally { setSaving(false); }
  }

  return <section className="mt-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm" aria-labelledby="checkout-offers">
    <h2 id="checkout-offers" className="text-2xl font-black">Checkout Offers</h2>
    {!value ? <p className="mt-2" role="status">{message || "Loading checkout offers…"}{message && <button type="button" className="ml-3 underline" onClick={()=>setReload(n=>n+1)}>Retry</button>}</p> :
      <form onSubmit={save} className="mt-4">
        <fieldset disabled={saving} className="grid gap-5 md:grid-cols-2">
          <div className="rounded-xl border p-4">
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={value.discountEnabled} onChange={e=>setValue({...value,discountEnabled:e.target.checked})}/> Show discount at checkout</label>
            <label className="mt-3 block text-sm font-bold">Discount amount ($)<input aria-label="Discount amount ($)" type="text" inputMode="decimal" required value={amount} onChange={e=>setAmount(e.target.value)} className="mt-1 block w-full rounded-lg border p-2"/></label>
            <p className="mt-2 text-sm text-slate-600">Label: {bonusDiscountLabel(value.discountCents)}. The discount is for regular-priced machines and bundles.</p>
          </div>
          <div className="rounded-xl border p-4">
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={value.giftEnabled} disabled={!value.gift} onChange={e=>setValue({...value,giftEnabled:e.target.checked})}/> Show Free Bonus Offer</label>
            <label className="mt-3 block text-sm font-bold">Bonus campaign<select value={value.gift??""} onChange={e=>{
              const gift=e.target.value as CheckoutOfferSettings["gift"]|"";
              setValue({...value,gift:gift||null,giftEnabled:gift?value.giftEnabled:false,description:""});
            }} className="mt-1 block w-full rounded-lg border p-2"><option value="">Choose a campaign</option>{Object.entries(BONUS_CAMPAIGNS).map(([key,campaign])=><option key={key} value={key}>{campaign.name}</option>)}</select></label>
            <label className="mt-3 block text-sm font-bold">Short description<input value={value.description} maxLength={CHECKOUT_BONUS_DESCRIPTION_MAX} onChange={e=>setValue({...value,description:e.target.value})} placeholder={value.gift ? BONUS_CAMPAIGNS[value.gift].name : undefined} className="mt-1 block w-full rounded-lg border p-2"/></label>
            <p className="mt-2 text-sm text-slate-600">{value.description.length}/{CHECKOUT_BONUS_DESCRIPTION_MAX}. IDS handles fulfillment from the order email.</p>
          </div>
        </fieldset>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className="rounded-lg bg-emerald-700 px-4 py-2 font-bold text-white disabled:opacity-50">{saving?"Saving…":"Save Checkout Offers"}</button>
          <button type="button" disabled={saving} onClick={()=>{setValue(null);setMessage("");setReload(n=>n+1);}} className="rounded-lg border px-4 py-2 font-bold">Reload</button>
          {message && <p role="status" className="text-sm">{message}</p>}
        </div>
      </form>}
  </section>;
}
