import { useId } from "react";
import { bonusDiscountLabel, BONUS_GIFT_LABEL, type BonusOfferChoice } from "@/lib/checkout/bonus-offer";

export default function CheckoutBonusChoice({ choice, discountCents, giftAvailable, description, disabled, onChange }: {
  choice: BonusOfferChoice | undefined;
  discountCents: number;
  giftAvailable: boolean;
  description: string;
  disabled: boolean;
  onChange: (choice: BonusOfferChoice | undefined) => void;
}) {
  const headingId = useId();
  const options: [BonusOfferChoice,string][] = [
    ...(discountCents > 0 ? [["discount",bonusDiscountLabel(discountCents)] as const] : []),
    ...(giftAvailable ? [["gift",BONUS_GIFT_LABEL] as const] : []),
  ].map(([key,label])=>[key,label]);
  if (!options.length) return null;

  return (
    <fieldset aria-labelledby={headingId} disabled={disabled} className="mt-6 min-w-0 rounded-[1.5rem] border-2 border-emerald-700 bg-emerald-50 p-4 shadow-sm sm:p-6">
      <h4 id={headingId} className="text-xl font-black tracking-tight text-emerald-950 sm:text-2xl">Checkout Offers</h4>
      <p className="mt-1 text-sm text-emerald-950">{options.length === 2 ? "Choose one, or continue without an offer." : "Optional. You can continue without selecting it."}</p>
      <div className={options.length === 2 ? "mt-4 grid gap-3 sm:grid-cols-2" : "mt-4 grid gap-3"}>
        {options.map(([value, label]) => (
          <label key={value} className={`flex min-h-16 min-w-0 items-center gap-3 rounded-xl border-2 px-4 py-3 text-slate-950 transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald-900 ${disabled ? "cursor-not-allowed" : "cursor-pointer hover:border-emerald-800"} ${choice === value ? "border-emerald-800 bg-emerald-100 ring-1 ring-emerald-800" : "border-emerald-300 bg-white"}`}>
            <input type="checkbox" className="size-6 shrink-0 accent-emerald-800" checked={choice === value} onChange={() => onChange(choice === value ? undefined : value)} />
            <span className="min-w-0 break-words text-lg font-black leading-tight">{label}{value === "gift" && description && <span className="mt-1 block text-sm font-medium text-slate-700">{description}</span>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
