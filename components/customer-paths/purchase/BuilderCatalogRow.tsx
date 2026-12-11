import type { ReactNode } from "react";
import CatalogCardImage from "@/components/equipment/CatalogCardImage";
import { catalogCardImage } from "@/lib/catalog/card-image";
import { priceLabel } from "@/lib/catalog/pricing";
import type { CatalogOption, CatalogPrice, CatalogProduct } from "@/lib/catalog/types";
import BuilderPriceDisplay from "./BuilderPriceDisplay";

const buttonClass = "min-h-11 rounded-lg border bg-white px-3 text-sm font-bold text-emerald-900 disabled:cursor-not-allowed disabled:opacity-50";

export function builderCanShowMsrp(product: CatalogProduct) {
  return product.salesMode !== "quote_only" && product.brand?.toLowerCase() !== "pandag";
}

/** Default presentation for catalog-driven builder items. Checkout owns all identities and prices. */
export default function BuilderCatalogRow({ name, description, details, caption, selected, available = true, item, saleLabel, offerName, showMsrp = true, hidePrice = false, optionImage, action, onSelect, notice }: {
  name: string; description?: string | null; details?: ReactNode; caption?: string | null;
  selected?: boolean; available?: boolean; item?: CatalogPrice; saleLabel?: string; offerName?: string;
  showMsrp?: boolean; hidePrice?: boolean; optionImage?: { option: CatalogOption; product: CatalogProduct };
  action?: ReactNode; onSelect?: () => void; notice?: string;
}) {
  const image = optionImage ? catalogCardImage({ ...optionImage.option, publicPromotion: null }, { slug: optionImage.product.slug }) : null;
  const hasAction = Boolean(action || onSelect);
  const priceProps = { offerName: offerName ?? name, saleLabel };
  return (
    <article data-testid="builder-catalog-row" className={`rounded-xl border p-3 sm:px-4 ${selected ? "border-emerald-500 bg-emerald-50/50" : "border-slate-200 bg-white"}`}>
      <div className={`grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 md:gap-x-5 ${hasAction ? "md:grid-cols-[minmax(0,1fr)_minmax(8rem,13rem)_auto]" : "md:grid-cols-[minmax(0,1fr)_minmax(8rem,13rem)]"}`}>
        <div className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1">
          {image && <CatalogCardImage image={image} thumbnail />}
          <div className="min-w-0">
            {caption && <p className="text-xs font-bold uppercase text-emerald-800">{caption}</p>}
            <h5 className="break-words font-black text-slate-950">{name}</h5>
            {!available && <p className="mt-1 text-xs font-black text-amber-800">Unavailable</p>}
            {description && !details && <p className="mt-0.5 hidden text-sm leading-snug text-slate-600 md:block">{description}</p>}
            {description && !details && <details className="mt-1 text-sm text-slate-600 md:hidden">
              <summary className="w-fit cursor-pointer font-semibold">Details</summary>
              <p className="mt-1 leading-snug">{description}</p>
            </details>}
          </div>
        </div>
        <div className={hasAction ? "min-w-0" : "col-span-2 min-w-0 md:col-span-1"}>
          {item && !hidePrice && (showMsrp
            ? <BuilderPriceDisplay item={item} {...priceProps} layout="row" hideMissingMsrp />
            : available && <p className="font-black text-emerald-800">{priceLabel(item)}</p>)}
        </div>
        {onSelect ? <button type="button" aria-label={`Select ${name}`} aria-pressed={Boolean(selected)}
          disabled={!available} onClick={onSelect} className={buttonClass}>{!available ? "Unavailable" : selected ? "Selected" : "Select"}</button> : action}
      </div>
      {item && showMsrp && !hidePrice && <BuilderPriceDisplay item={item} {...priceProps} layout="row-notes" className="mt-2 border-t border-slate-200 pt-2" />}
      {notice && <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 text-xs font-bold text-amber-950">{notice}</p>}
      {details && <details className="mt-2 border-t border-slate-200 pt-2 text-sm text-slate-700">
        <summary className="w-fit cursor-pointer font-semibold">{optionImage ? "Details" : "Package details"}</summary>
        <div className="mt-2 space-y-2">{description && <p>{description}</p>}{details}</div>
      </details>}
    </article>
  );
}

export function BuilderQuantity({ option, available = option.isAvailable, quantity, onChange, editable = false }: {
  option: CatalogOption; available?: boolean; quantity: number; onChange: (quantity: number) => void; editable?: boolean;
}) {
  const min = Math.max(0, option.minimumQuantity ?? 0);
  const max = option.maximumQuantity ?? Number.POSITIVE_INFINITY;
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.trunc(n)));
  const style = "h-11 w-11 rounded-lg border bg-white font-black disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:w-10";
  return <div className="flex shrink-0 items-center gap-1">
    <button type="button" className={style} disabled={!available || quantity <= min} aria-label={`Decrease ${option.name} quantity`} onClick={() => onChange(clamp(quantity - 1))}>−</button>
    {editable
      ? <input type="number" min={min} max={option.maximumQuantity ?? undefined} value={quantity} disabled={!available} aria-label={`${option.name} quantity`} onChange={e => onChange(clamp(Number(e.target.value)))} className="w-12 rounded border bg-white text-center font-black tabular-nums" />
      : <span className="min-w-5 text-center font-black tabular-nums" aria-live="polite">{quantity}</span>}
    <button type="button" className={style} disabled={!available || quantity >= max} aria-label={`Increase ${option.name} quantity`} onClick={() => onChange(clamp(quantity + 1))}>+</button>
  </div>;
}
