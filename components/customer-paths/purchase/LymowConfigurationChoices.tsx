import BuilderCatalogRow from "./BuilderCatalogRow";
import { matchingBuilderSaleLabel } from "./BuilderPriceDisplay";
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

export default function LymowConfigurationChoices({ product, selection, onSelectVariant, onSelectPackage }: {
  product: CatalogProduct; selection: ProductBuildSelection;
  onSelectVariant: (id: string) => void; onSelectPackage: (id: string) => void;
}) {
  return <section className="mt-8 rounded-[2rem] border border-slate-300 bg-slate-50 p-5 md:p-7" aria-label="Lymow mower packages">
    <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Lymow One Plus packages</p>
    <h4 className="mt-2 text-xl font-black text-slate-950">Choose your mower package</h4>
    <p className="mt-3 text-sm leading-6 text-slate-600">Each mower includes its matching charging configuration. Choose mower-only or add the Enhanced Grass Discharge Kit as a complete package.</p>
    <div className="mt-5 grid gap-2.5">
      {product.variants.flatMap(variant => {
        const pkg = product.packages.find(item => lymowEnhancedPackageVariant(product, item)?.id === variant.id);
        const label = variant.slug === "lymow-one-plus-5a" ? "5A" : variant.slug === "lymow-one-plus-10a" ? "10A" : variant.name;
        return [null, ...(pkg ? [pkg] : [])].map(offering => {
          const selected = selection.variantId === variant.id && selection.packageId === (offering?.id ?? "");
          const available = variant.isAvailable && (!offering || catalogPackageIsAvailable(offering));
          const title = `${label} ${offering ? "+ Enhanced Grass Discharge Kit" : "Mower Only"}`;
          const item = offering ?? variant;
          return <BuilderCatalogRow key={item.id} name={title} description={item.description}
            selected={selected} available={available} item={item} offerName={item.name}
            saleLabel={matchingBuilderSaleLabel(item, [...product.variants, ...product.packages])}
            onSelect={() => offering ? onSelectPackage(offering.id) : onSelectVariant(variant.id)}
            details={<p>Includes the mower and {label} charging configuration{offering ? ", plus one Enhanced Grass Discharge Kit." : ". No Enhanced Grass Discharge Kit included."}</p>} />;
        });
      })}
    </div>
  </section>;
}
