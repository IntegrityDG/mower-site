import { useId } from "react";
import BuilderPriceDisplay, { matchingBuilderSaleLabel } from "./BuilderPriceDisplay";
import { catalogPackageIsAvailable } from "@/lib/catalog/availability";
import { LYMOW_ENHANCED_DISCHARGE_KIT_SLUG, lymowEnhancedPackageVariant } from "@/lib/catalog/lymow-enhanced-packages";
import type { CatalogProduct, ProductBuildSelection } from "@/lib/catalog/types";

/** One atomic choice keeps the existing physical configuration identity intact. */
export function selectLymowConfiguration(product: CatalogProduct, current: ProductBuildSelection,
  variantId: string, packageId = "", pinnedVariantId?: string): ProductBuildSelection | null {
  if (product.slug !== "lymow-one-plus" || (pinnedVariantId && variantId !== pinnedVariantId)) return null;
  const variant = product.variants.find(item => item.id === variantId);
  if (!variant?.isAvailable) return null;
  const pkg = packageId ? product.packages.find(item => item.id === packageId) : null;
  if (packageId && (!pkg || !catalogPackageIsAvailable(pkg) || lymowEnhancedPackageVariant(product, pkg)?.id !== variantId)) return null;
  const kitIds = new Set([...product.ungroupedOptions, ...product.optionGroups.flatMap(group => group.options)]
    .filter(option => option.slug === LYMOW_ENHANCED_DISCHARGE_KIT_SLUG).map(option => option.id));
  const included = new Set(pkg?.items.map(item => item.optionId) ?? []);
  return { ...current, variantId, packageId, purchaseMode: undefined, includeBaseProduct: false,
    optionQuantities: Object.fromEntries(Object.entries(current.optionQuantities).filter(([id]) => !kitIds.has(id) && !included.has(id))) };
}


const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** The kit is a bundle choice, not a second separately priced cart line. */
export default function LymowConfigurationChoices({ product, selection, onSelectVariant, onSelectPackage }: {
  product: CatalogProduct; selection: ProductBuildSelection;
  onSelectVariant: (id: string) => void; onSelectPackage: (id: string) => void;
}) {
  const groupName = useId();
  const priceFamily = [...product.variants, ...product.packages];
  return <section className="mt-8 rounded-[2rem] border border-slate-300 bg-slate-50 p-4 md:p-7" aria-label="Lymow mower packages">
    <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Lymow One Plus packages</p>
    <h4 data-checkout-stop="standard-packages" className="mt-2 text-xl font-black text-slate-950">Choose your mower package</h4>
    <p className="mt-2 text-sm leading-6 text-slate-600">Each mower includes its matching charger. Choose mower only or add the Enhanced Grass Discharge Kit on the same card.</p>
    <div className="mt-4 grid gap-3">
      {product.variants.map(variant => {
        const pkg = product.packages.find(item => lymowEnhancedPackageVariant(product, item)?.id === variant.id);
        const label = variant.slug === "lymow-one-plus-5a" ? "5A" : variant.slug === "lymow-one-plus-10a" ? "10A" : variant.name;
        const selected = selection.variantId === variant.id;
        const enhanced = selected && Boolean(pkg && selection.packageId === pkg.id);
        const offer = enhanced && pkg ? pkg : variant;
        const canSelectKit = Boolean(variant.isAvailable && pkg && catalogPackageIsAvailable(pkg));
        const base = variant.showPublicPrice && !variant.contactForPricing ? variant.currentPriceCents : null;
        const bundled = pkg?.showPublicPrice && !pkg.contactForPricing ? pkg.currentPriceCents : null;
        const delta = base != null && bundled != null ? bundled - base : null;
        const kitPrice = delta == null ? "Contact for pricing" : delta === 0 ? "No extra cost" : delta > 0 ? `+${currency.format(delta / 100)}` : `${currency.format(-delta / 100)} less`;
        const price = { item: offer, offerName: offer.name, saleLabel: matchingBuilderSaleLabel(offer, priceFamily) };
        const control = "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border bg-white px-2 py-2.5 text-sm leading-tight has-[:checked]:border-emerald-700 has-[:checked]:bg-emerald-50 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-65 sm:px-3";
        return <article key={variant.id} data-testid="lymow-unit-card" className={`min-w-0 rounded-xl border p-3 sm:p-4 ${selected ? "border-emerald-700 bg-emerald-50/50 ring-1 ring-emerald-700" : "border-slate-300 bg-white"}`}>
          <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,16rem)] sm:items-start">
            <div>
              <h5 className="font-black text-slate-950">One Plus | {label}</h5>
              {selected && <span className="mt-1 inline-block text-xs font-bold text-emerald-800">Selected</span>}
              {!variant.isAvailable && <span className="mt-1 block text-sm font-bold text-amber-800">Unavailable</span>}
            </div>
            <BuilderPriceDisplay {...price} layout="row" hideMissingMsrp exactCents />
          </div>
          <fieldset aria-label={`${label} package`} className="mt-3 grid min-w-0 gap-2 border-t border-slate-200 pt-3 md:grid-cols-2">
            <legend className="sr-only">{label} package</legend>
            <label className={control}>
              <input className="size-4 shrink-0 accent-emerald-700" type="radio" name={groupName} value={variant.id}
                aria-label={`${label} mower only`} checked={selected && !enhanced} disabled={!variant.isAvailable}
                onChange={() => onSelectVariant(variant.id)} />
              <span className="font-bold">Mower only</span>
              <span className="ml-auto shrink-0 text-xs font-semibold text-slate-600">Base package</span>
            </label>
            <label className={control}>
              <input className="size-4 shrink-0 accent-emerald-700" type="radio" name={groupName} value={pkg?.id ?? `${variant.id}-unavailable-kit`}
                aria-label={`${label} with Enhanced Grass Discharge Kit`} checked={enhanced} disabled={!canSelectKit}
                onChange={() => { if (canSelectKit && pkg) onSelectPackage(pkg.id); }} />
              <span className="font-bold">Enhanced Discharge</span>
              <span className="ml-auto shrink-0 whitespace-nowrap font-bold text-emerald-900">{canSelectKit ? kitPrice : "Unavailable"}</span>
            </label>
          </fieldset>
          <BuilderPriceDisplay {...price} layout="row-notes" className="mt-2 border-t border-slate-200 pt-2" />
          {enhanced && pkg?.description && <p className="mt-2 text-xs leading-5 text-slate-600">{pkg.description}</p>}
        </article>;
      })}
    </div>
  </section>;
}
