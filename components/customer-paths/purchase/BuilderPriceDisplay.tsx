import { formatCents, priceLabel } from "@/lib/catalog/pricing";
import type { CatalogPrice } from "@/lib/catalog/types";

/** Inherit a campaign title only from a matching active window or matching sale message/end in this family. */
export function matchingBuilderSaleLabel(item: CatalogPrice, family: readonly CatalogPrice[]) {
  if (!item.saleIsActive || !item.saleEndsAt) return undefined;
  const labels = new Set(family.filter(peer => peer.saleIsActive && peer.saleEndsAt === item.saleEndsAt && (Boolean(item.saleStartsAt) && peer.saleStartsAt === item.saleStartsAt || Boolean(item.publicPromotion?.context === "sale" && item.publicPromotion.message?.trim()) && peer.publicPromotion?.context === "sale" && peer.publicPromotion.message?.trim() === item.publicPromotion?.message?.trim()))
    .map(peer => peer.promotionLabel?.trim() || peer.scheduledSaleLabel?.trim()).filter(Boolean));
  return labels.size === 1 ? [...labels][0] : undefined;
}

/** Presentation only: never derives a selling price or changes order identity. */
export default function BuilderPriceDisplay({ item, fallbackMsrp, offerName, saleLabel, layout = "stack", hideMissingMsrp = false, exactCents = false, className = "", priceClassName = "text-xl font-black text-emerald-700" }: {
  item: CatalogPrice; hideMissingMsrp?: boolean; exactCents?: boolean; fallbackMsrp?: number | null; offerName?: string; saleLabel?: string;
  className?: string; priceClassName?: string; layout?: "stack" | "row" | "row-notes";
}) {
  if (item.contactForPricing || !item.showPublicPrice || item.currentPriceCents === null) {
    return layout === "row-notes" ? null : <p className={className}>{priceLabel(item)}</p>;
  }
  const msrp = item.displayMsrpPriceCents ?? fallbackMsrp;
  const display = (cents: number) => exactCents ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100) : formatCents(cents);
  const sale = item.saleIsActive;
  const titleSale = offerName?.match(/Early Black Friday|Black Friday Encore|Encore Black Friday|Black Friday/i)?.[0];
  const saleName = item.promotionLabel?.trim() || item.scheduledSaleLabel?.trim() || saleLabel || titleSale;
  const phase = saleName?.match(/early.*black friday|black friday.*early/i) ? "Early Black Friday"
    : saleName?.match(/encore.*black friday|black friday.*encore/i) ? "Encore Black Friday"
    : saleName?.match(/main.*black friday|black friday.*main/i) ? "Main Black Friday" : null;
  const label = sale ? phase ? `${phase} Price!` : saleName ? /price!?$/i.test(saleName) ? saleName : `${saleName} Price!` : "Sale Price"
    : item.everydayLowPriceEnabled !== false && item.regularPriceCents !== null ? "IDS Everyday Low Price" : "Current Price";
  const end = item.saleEndsAt ? new Date(item.saleEndsAt) : null;
  const validEnd = end && Number.isFinite(end.getTime());
  const promotion = item.publicPromotion && (!sale || item.publicPromotion.context === "sale") ? item.publicPromotion : null;
  const notes = <>
    {sale && validEnd && end && <p className="mt-1 text-sm font-semibold text-slate-600">Sale ends {new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago", timeZoneName: "short" }).format(end)}</p>}
    {promotion && <div className="mt-3 max-w-xl" data-testid="public-price-promotion">
      {promotion.message && <p className="text-sm font-medium leading-relaxed text-slate-700">{promotion.message}</p>}
      {/* eslint-disable-next-line @next/next/no-img-element -- catalog promotion artwork */}
      {promotion.imageUrl && <img src={promotion.imageUrl} alt="Current pricing promotion" className="mt-3 h-auto max-w-full rounded-lg object-contain" />}
    </div>}
  </>;
  if (layout === "row-notes") return (sale && validEnd || promotion?.message || promotion?.imageUrl) ? <div className={className} data-testid="builder-price-notes">{notes}</div> : null;
  return <div className={className} data-testid="builder-price">
    {layout === "row" ? (
      <div className={`grid min-w-0 items-start gap-2 ${hideMissingMsrp && msrp == null ? "grid-cols-1" : "grid-cols-2"}`}>
        {(!hideMissingMsrp || msrp != null) && <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-600">MSRP</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-600">{msrp == null ? "—" : display(msrp)}</p>
        </div>}
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">{sale ? label : label === "Current Price" ? label : "IDS Price"}</p>
          <p className="mt-0.5 text-base font-black tabular-nums text-slate-950">{display(item.currentPriceCents)}</p>
        </div>
      </div>
    ) : <>
      {msrp != null && <><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Manufacturer MSRP</p><p className="text-sm font-bold text-slate-500 line-through">{formatCents(msrp)}</p></>}
      <p className="mt-2 text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={priceClassName}>{display(item.currentPriceCents)}</p>
    </>}
    {layout === "stack" && notes}

  </div>;
}
