import { BONUS_DISCOUNT_LABEL, BONUS_GIFT_LABEL, type BonusOfferChoice } from "@/lib/checkout/bonus-offer";

export default function CheckoutBonusChoice({ choice, giftAvailable, disabled, onChange }: {
  choice: BonusOfferChoice | undefined;
  giftAvailable: boolean;
  disabled: boolean;
  onChange: (choice: BonusOfferChoice | undefined) => void;
}) {
  return (
    <fieldset aria-label="Checkout offer" disabled={disabled} className="mt-6 grid gap-3 sm:grid-cols-2">
      {([[ "discount", BONUS_DISCOUNT_LABEL ], ...(giftAvailable ? [[ "gift", BONUS_GIFT_LABEL ]] : [])] as [BonusOfferChoice, string][]).map(([value, label]) => (
        <label key={value} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-slate-300 bg-white px-4 py-3 font-bold text-slate-950">
          <input type="checkbox" className="h-5 w-5 accent-emerald-700" checked={choice === value} onChange={() => onChange(choice === value ? undefined : value)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
