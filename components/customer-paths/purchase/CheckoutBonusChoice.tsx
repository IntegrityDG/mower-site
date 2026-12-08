import { bonusDiscountLabel, BONUS_GIFT_LABEL, type BonusOfferChoice } from "@/lib/checkout/bonus-offer";

export default function CheckoutBonusChoice({ choice, discountCents, giftAvailable, description, disabled, onChange }: {
  choice: BonusOfferChoice | undefined;
  discountCents: number;
  giftAvailable: boolean;
  description: string;
  disabled: boolean;
  onChange: (choice: BonusOfferChoice | undefined) => void;
}) {
  const options: [BonusOfferChoice,string][] = [
    ...(discountCents > 0 ? [["discount",bonusDiscountLabel(discountCents)] as const] : []),
    ...(giftAvailable ? [["gift",BONUS_GIFT_LABEL] as const] : []),
  ].map(([key,label])=>[key,label]);
  return (
    <fieldset aria-label="Checkout offer" disabled={disabled} className="mt-6 grid gap-3 sm:grid-cols-2">
      {options.map(([value,label]) => (
        <label key={value} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-slate-300 bg-white px-4 py-3 font-bold text-slate-950">
          <input type="checkbox" className="h-5 w-5 accent-emerald-700" checked={choice === value} onChange={() => onChange(choice === value ? undefined : value)} />
          <span>{label}{value === "gift" && description && <span className="block text-sm font-normal text-slate-600">{description}</span>}</span>
        </label>
      ))}
    </fieldset>
  );
}
