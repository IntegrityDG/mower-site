"use client";

import { useMemo, useState } from "react";
import type { ConfigurationDestination } from "@/lib/checkout/selection-navigation";
import { yarboPackagesDuringSale, yarboPackageCard, yarboPackageForCore, yarboSaleForCore, yarboSaleExtraNames, yarboSaleLabel } from "@/lib/catalog/yarbo-sale-packages";
import YarboCoreInclusions from "@/components/equipment/YarboCoreInclusions";
import CatalogCardImage from "@/components/equipment/CatalogCardImage";
import { catalogCardImage } from "@/lib/catalog/card-image";

import BuilderPriceDisplay from "./BuilderPriceDisplay";
import BuilderCorePrice from "./BuilderCorePrice";
import CoreAvailabilityBadge from "@/components/equipment/CoreAvailabilityBadge";
import PreorderNotice from "@/components/equipment/PreorderNotice";
import LymowConfigurationChoices from "./LymowConfigurationChoices";
import MultiItemCheckoutHelp from "./MultiItemCheckoutHelp";
import { isLymowEnhancedPackage } from "@/lib/catalog/lymow-enhanced-packages";
import YarboPackageGroupSelector from "./YarboPackageGroupSelector";
import { selectedYarboCore, yarboCoreCanBeSelected, yarboCorePrice, yarboCoreVariants } from "@/lib/catalog/yarbo-core";

import { priceLabel } from "@/lib/catalog/pricing";
import { packageComponentKey, packageComponentName } from "@/lib/catalog/package-components";
import { catalogPackageIsAvailable } from "@/lib/catalog/availability";
import {
  builderAccessoryOptions,
  customerFacingGroupOptions,
  customerFacingUngroupedOptions,
} from "@/lib/catalog/customer-facing-options";
import type {
  CatalogOption,
  CatalogOptionGroup,
  CatalogPackage,
  CatalogProduct,
  ProductBuildSelection,
} from "@/lib/catalog/types";
import {
  YARBO_CORE_ABSENT_NOTICE,
  YARBO_CORE_EQUIPMENT_DESCRIPTION,
  yarboIncludedEquipment,
  isYarboPacManCoreSystem,
  YARBO_MODULE_ONLY_NOTICE,
  groupYarboPackages,
  isYarboProduct,
  selectedYarboIndividualModules,
  yarboCoreIsSelected,
  yarboIndividualModules,
  yarboOptionDisplayName,
  yarboPackageBestFit,
  yarboPackageDisplayName,
  yarboPackageMowerType,
  type YarboPackageGroupKey,
  type YarboPurchaseMode,
} from "@/lib/catalog/yarbo";

type ProductConfigurationProps = {
  product: CatalogProduct;
  selection: ProductBuildSelection;
  onSelectVariant: (variantId: string) => void;
  onSelectPackage: (packageId: string) => void;
  onChangeOptionQuantity: (optionId: string, quantity: number) => void;
  onSelectPurchaseMode: (mode: YarboPurchaseMode) => void;
  onToggleBaseProduct: (selected: boolean) => void;
  onNavigateChoice?: (destination: ConfigurationDestination) => void;
  onContinue?: () => void;
  canContinue?: boolean;
};

const packageFilters = [
  { key: "all", label: "All Packages" },
  { key: "mower", label: "Mower" },
  { key: "pro", label: "Mower Pro" },
  { key: "snow", label: "Snow" },
  { key: "leaf", label: "Leaf" },
  { key: "trimmer", label: "Trimmer" },
] as const;

function packageMatchesFilter(catalogPackage: CatalogPackage, filter: string) {
  if (filter === "all") return true;

  const searchable =
    `${catalogPackage.name} ${catalogPackage.description ?? ""}`.toLowerCase();

  if (filter === "pro") return searchable.includes("pro");
  if (filter === "mower") {
    return searchable.includes("mower") && !searchable.includes("pro");
  }

  return searchable.includes(filter);
}

function quantityForOption(
  selection: ProductBuildSelection,
  option: CatalogOption
) {
  return selection.optionQuantities[option.id] ?? option.defaultQuantity ?? 0;
}

function clampQuantity(option: CatalogOption, value: number) {
  const minimum = Math.max(0, option.minimumQuantity);
  const maximum = option.maximumQuantity ?? Number.POSITIVE_INFINITY;
  return Math.min(maximum, Math.max(minimum, Math.trunc(value)));
}

function groupAppliesToVariant(
  group: CatalogOptionGroup,
  selectedVariantSlug: string | null
) {
  if (group.slug.includes("m1500")) {
    return Boolean(selectedVariantSlug?.includes("m1500"));
  }

  if (group.slug.includes("m3000")) {
    return Boolean(selectedVariantSlug?.includes("m3000"));
  }

  return true;
}

function OptionPrice({ option, product }: { option: CatalogOption; product: CatalogProduct }) {
  if (product.salesMode !== "quote_only" && product.brand?.toLowerCase() !== "pandag" && !option.isIncluded) return <>{!option.isAvailable && <p className="mt-3 text-sm font-black text-amber-800">Unavailable</p>}<BuilderPriceDisplay item={option} offerName={option.name} className="mt-3" /></>;
  return (
    <p className={`mt-3 text-sm font-black ${option.isAvailable ? "text-emerald-700" : "text-amber-800"}`}>
      {!option.isAvailable ? "Unavailable" : option.isIncluded ? "Included" : priceLabel(option)}
    </p>
  );
}

export default function ProductConfiguration({
  product,
  selection,
  onSelectVariant,
  onSelectPackage,
  onChangeOptionQuantity,
  onSelectPurchaseMode,
  onToggleBaseProduct,
  onNavigateChoice,
  onContinue,
  canContinue,
}: ProductConfigurationProps) {
  if (!product.isAvailable) {
    return <p role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-6 font-black text-amber-950">{product.name} is currently unavailable. Choose another product to continue.</p>;
  }
  if (isYarboProduct(product)) {
    return (
      <><YarboConfiguration
        product={product}
        selection={selection}
        onSelectVariant={onSelectVariant}
        onSelectPackage={onSelectPackage}
        onChangeOptionQuantity={onChangeOptionQuantity}
        onSelectPurchaseMode={onSelectPurchaseMode}
        onToggleBaseProduct={onToggleBaseProduct}
        onNavigateChoice={onNavigateChoice}
        onContinue={onContinue}
        canContinue={canContinue}
      />{selection.purchaseMode && <OptionalAccessories product={product} selection={selection} onChangeOptionQuantity={onChangeOptionQuantity} onContinue={onContinue} canContinue={canContinue}/>}</>
    );
  }

  return (
    <><StandardProductConfiguration
      product={product}
      selection={selection}
      onSelectVariant={onSelectVariant}
      onSelectPackage={onSelectPackage}
      onChangeOptionQuantity={onChangeOptionQuantity}
      onNavigateChoice={onNavigateChoice}
    /><OptionalAccessories product={product} selection={selection} onChangeOptionQuantity={onChangeOptionQuantity} onContinue={onContinue} canContinue={canContinue}/></>
  );
}

function OptionalAccessories({
  product, selection, onChangeOptionQuantity, onContinue, canContinue,
}: Pick<ProductConfigurationProps, "product" | "selection" | "onChangeOptionQuantity" | "onContinue" | "canContinue">) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const availableAccessories = builderAccessoryOptions(product);
  const accessories = availableAccessories.filter(option => option.name.toLowerCase().includes(search.toLowerCase()));
  const compact = isYarboProduct(product);
  if (!availableAccessories.length) return null;

  return (
    <section className="mt-8 rounded-[2rem] border border-emerald-200 bg-emerald-50/40 p-5 md:p-7">
      <button type="button" data-checkout-stop="yarbo-accessories" aria-expanded={open} onClick={() => setOpen(value => !value)} className="flex w-full items-center justify-between text-left">
        <span>
          <span className="text-xs font-bold uppercase tracking-[.18em] text-emerald-700">Optional Accessories &amp; Parts</span>
          <span className="mt-2 block text-2xl font-black">Add Optional Accessories &amp; Parts</span>
        </span>
        <span aria-hidden="true" className="text-2xl">{open ? "−" : "+"}</span>
      </button>
      {open && <div className="mt-6">
        <MultiItemCheckoutHelp onContinue={onContinue} canContinue={canContinue} />
        <label className="mt-4 block font-bold">Search accessories
          <input value={search} onChange={event => setSearch(event.target.value)} className="mt-2 w-full rounded-xl border bg-white p-3" />
        </label>
        <div className={compact ? "mt-5 grid gap-2.5" : "mt-5 grid gap-4 lg:grid-cols-2"}>
          {accessories.map(option => {
            const quantity = quantityForOption(selection, option);
            const controls = (
              <div className={compact ? "flex shrink-0 items-center gap-1" : "mt-3 flex items-center gap-3"}>
                <button type="button" disabled={!option.isAvailable || (compact && clampQuantity(option, quantity - 1) === quantity)} aria-label={`Decrease ${option.name} quantity`} onClick={() => onChangeOptionQuantity(option.id, clampQuantity(option, quantity - 1))} className={`${compact ? "h-11 w-11 sm:h-10 sm:w-10" : "h-9 w-9"} rounded-lg border bg-white font-black disabled:cursor-not-allowed disabled:opacity-40`}>−</button>
                <span className="min-w-5 text-center font-black tabular-nums" aria-live="polite">{quantity}</span>
                <button type="button" disabled={!option.isAvailable || (compact && clampQuantity(option, quantity + 1) === quantity)} aria-label={`Increase ${option.name} quantity`} onClick={() => onChangeOptionQuantity(option.id, clampQuantity(option, quantity + 1))} className={`${compact ? "h-11 w-11 sm:h-10 sm:w-10" : "h-9 w-9"} rounded-lg border bg-white font-black disabled:cursor-not-allowed disabled:opacity-40`}>+</button>
              </div>
            );
            if (!compact) return (
              <article key={option.id} className="rounded-2xl border bg-white p-4">
                <CatalogCardImage image={catalogCardImage(option, product)} />
                <h4 className="font-black">{option.name}</h4>
                <p className="mt-2 text-sm leading-6 text-slate-600">{option.description}</p>
                <OptionPrice product={product} option={option} />
                {controls}
              </article>
            );
            const image = catalogCardImage({ ...option, publicPromotion: null }, { slug: product.slug });
            const showPriceRow = !option.isIncluded && product.salesMode !== "quote_only";
            return (
              <article key={option.id} className={`rounded-xl border p-3 sm:px-4 ${quantity > 0 ? "border-emerald-500 bg-emerald-50/50" : "border-slate-200 bg-white"}`}>
                <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 md:grid-cols-[minmax(0,1fr)_minmax(10rem,13rem)_auto] md:gap-x-5">
                  <div className="col-span-2 flex min-w-0 items-start gap-3 md:col-span-1 md:items-center">
                    <CatalogCardImage image={image} thumbnail />
                    <div className="min-w-0">
                      <h4 className="break-words font-black text-slate-950">{option.name}</h4>
                      {option.description && <>
                        <p className="mt-0.5 hidden text-sm leading-snug text-slate-600 md:block">{option.description}</p>
                        <details className="mt-1 text-sm text-slate-600 md:hidden">
                          <summary className="w-fit cursor-pointer font-semibold">Details</summary>
                          <p className="mt-1 leading-snug">{option.description}</p>
                        </details>
                      </>}
                      {!option.isAvailable && showPriceRow && <p className="mt-1 text-xs font-black text-amber-800">Unavailable</p>}
                    </div>
                  </div>
                  {showPriceRow
                    ? <BuilderPriceDisplay item={option} offerName={option.name} layout="row" hideMissingMsrp />
                    : <OptionPrice product={product} option={option} />}
                  {controls}
                </div>
                {showPriceRow && <BuilderPriceDisplay item={option} offerName={option.name} layout="row-notes" className="mt-2 border-t border-slate-200 pt-2" />}
              </article>
            );
          })}
        </div>
        {compact && !accessories.length && <p className="text-sm text-slate-600">No accessories match your search.</p>}
      </div>}
    </section>
  );
}

function YarboConfiguration({
  product,
  selection,
  onSelectVariant,
  onSelectPackage,
  onChangeOptionQuantity,
  onSelectPurchaseMode,
  onToggleBaseProduct,
  onNavigateChoice,
  onContinue,
  canContinue,
}: ProductConfigurationProps) {
  const [activeGroup, setActiveGroup] = useState<YarboPackageGroupKey>("mower-pro");
  const currentPackages = yarboPackagesDuringSale(product);
  const selectedCard = yarboPackageCard(product, selection.packageId);
  const groupedPackages = groupYarboPackages(currentPackages);
  const effectiveActiveGroup = groupedPackages.some(
    (group) => group.key === activeGroup
  )
    ? activeGroup
    : groupedPackages[0]?.key;
  const visibleGroups = groupedPackages.filter(
    (group) => group.key === effectiveActiveGroup
  );
  const visiblePackageCount = groupedPackages.reduce(
    (total, group) => total + group.packages.length,
    0
  );
  const modules = yarboIndividualModules(product);
  const coreSelected = yarboCoreIsSelected(selection);
  const selectedModules = selectedYarboIndividualModules(product, selection);
  const modulesWithoutCore = selectedModules.length > 0 && !coreSelected;
  const individualMode = selection.purchaseMode === "individual-equipment";
  const completeMode = selection.purchaseMode === "complete-system";
  const coreVariants = yarboCoreVariants(product);
  const chosenCore = selectedYarboCore(product, selection.variantId);

  function selectPackage(packageId: string) {
    const catalogPackage = product.packages.find((item) => item.id === packageId);
    if (!catalogPackage || !catalogPackageIsAvailable(catalogPackage)) return;
    onSelectPurchaseMode("complete-system");
    onSelectPackage(packageId);
    onNavigateChoice?.("complete-core");
  }

  function toggleCore() {
    if (!product.isAvailable) return;
    onSelectPurchaseMode("individual-equipment");
    onToggleBaseProduct(!coreSelected);
    if (!coreSelected) onNavigateChoice?.("individual-core");
  }

  function toggleModule(option: CatalogOption) {
    if (!option.isAvailable) return;
    const selected = selectedModules.some(
      ({ option: selectedOption }) => selectedOption.id === option.id
    );

    onSelectPurchaseMode("individual-equipment");
    onChangeOptionQuantity(option.id, selected ? 0 : 1);
  }

  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-[0.25em] text-emerald-700">
        Yarbo Equipment
      </p>

      <h3 className="mt-3 text-2xl font-black tracking-tight text-slate-950 md:text-3xl">
        Choose a complete system or individual Yarbo equipment.
      </h3>

      <p className="mt-4 max-w-4xl leading-7 text-slate-600">
        Complete systems use the selected package price. Individual equipment
        requests price the Yarbo Core and each selected module as separate
        standalone lines.
      </p>

      <div className="mt-7 grid gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={() => { onSelectPurchaseMode("complete-system"); onNavigateChoice?.("complete-packages"); }}
          aria-pressed={completeMode}
          className={`rounded-[2rem] border p-5 text-left transition ${
            completeMode
              ? "border-emerald-700 bg-emerald-50 shadow-lg"
              : "border-slate-300 bg-white hover:border-emerald-500"
          }`}
        >
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
            Complete Yarbo Systems
          </p>
          <p className="mt-2 text-xl font-black text-slate-950">
            Core plus included modules in one package price
          </p>
          <p className="mt-2 leading-6 text-slate-600">
            Choose one of the active Yarbo packages. Package-item modules are
            included in the package price and are not charged separately.
          </p>
        </button>

        <button
          type="button"
          onClick={() => { onSelectPurchaseMode("individual-equipment"); onNavigateChoice?.("individual-equipment"); }}
          aria-pressed={individualMode}
          className={`rounded-[2rem] border p-5 text-left transition ${
            individualMode
              ? "border-emerald-700 bg-emerald-50 shadow-lg"
              : "border-slate-300 bg-white hover:border-emerald-500"
          }`}
        >
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
            Individual Yarbo Equipment
          </p>
          <p className="mt-2 text-xl font-black text-slate-950">
            Select Core and modules manually
          </p>
          <p className="mt-2 leading-6 text-slate-600">
            Choose Yarbo Core, one or more modules, or both. Manual selections
            are not converted into package discounts.
          </p>
        </button>
      </div>

      <PreorderNotice core={chosenCore} />

      {completeMode && <section id="complete-yarbo-systems" className="mt-9">
        <div className="rounded-[2rem] border border-slate-300 bg-slate-50 p-5 md:p-7">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
                Complete Yarbo Systems
              </p>
              <h4 data-checkout-stop="complete-packages" className="mt-2 text-2xl font-black text-slate-950">
                Choose one complete package.
              </h4>
              <p className="mt-2 max-w-4xl leading-7 text-slate-600">
                {YARBO_CORE_EQUIPMENT_DESCRIPTION} Package prices are shown as
                current catalog package prices without calculated savings.
              </p>
            </div>
            <span className="w-fit rounded-full bg-slate-950 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-white">
              {visiblePackageCount} packages
            </span>
          </div>

          {selectedCard && selection.packageId && selection.variantId && yarboPackageForCore(product, selectedCard, selection.variantId).id !== selection.packageId && <p role="status" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">The offer for your selected package has changed. Select the package again to review its current price and included equipment. Your previous order selection has not been changed automatically.</p>}
          <YarboPackageGroupSelector
            groups={groupedPackages}
            selectedGroup={effectiveActiveGroup}
            onSelectGroup={setActiveGroup}
          />

          <div className="mt-7 space-y-8">
            {visibleGroups.map((group) => (
              <div key={group.key}>
                <div className="mb-4">
                  <h5 className="text-xl font-black text-slate-950">
                    {group.label}
                  </h5>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    {group.description}
                  </p>
                </div>

                <ul className="min-w-0 space-y-3">
                  {group.packages.map((catalogPackage) => {
                    const isSelected = catalogPackage.id === selectedCard?.id;
                    const available = catalogPackageIsAvailable(catalogPackage);
                    const name = yarboPackageDisplayName(catalogPackage);
                    return (
                      <li key={catalogPackage.id} data-testid="yarbo-package-row" className={`min-w-0 overflow-hidden rounded-xl border bg-white ${isSelected ? "border-emerald-700 ring-1 ring-emerald-700" : "border-slate-300"}`}>
                        <div className="relative grid min-w-0 gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)] lg:items-start">
                          <div className="min-w-0">
                            <h6 className="font-black leading-snug text-slate-950">{name}</h6>
                            <button
                              type="button"
                              disabled={!available}
                              onClick={() => selectPackage(catalogPackage.id)}
                              aria-pressed={isSelected}
                              aria-label={`Select package: ${name}`}
                              className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-emerald-700 px-3 text-xs font-bold text-emerald-900 after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 enabled:hover:bg-emerald-50 disabled:cursor-not-allowed disabled:border-slate-300 disabled:text-slate-600"
                            >
                              {!available ? "Unavailable" : isSelected ? "Selected" : "Select package"}
                            </button>
                          </div>
                          {coreVariants.length === 0 ? <BuilderPriceDisplay item={catalogPackage} layout="row" /> : (
                            <div className="grid min-w-0 gap-2 sm:grid-cols-2">
                              {coreVariants.map((core) => {
                                const offer = yarboPackageForCore(product, catalogPackage, core.id);
                                return (
                                  <div key={core.id} className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                                    <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                      <p className="text-sm font-black text-slate-950">{core.name}</p>
                                      <CoreAvailabilityBadge core={core} />
                                    </div>
                                    <BuilderCorePrice core={core} layout="row" price={yarboCorePrice(product, core, offer)} fallbackMsrp={yarboCorePrice(product, core, catalogPackage)?.displayMsrpPriceCents} offerName={offer.name} />
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {coreVariants.length === 0 && <BuilderPriceDisplay item={catalogPackage} layout="row-notes" className="mx-3 mb-3 sm:mx-4" />}
                        {coreVariants.map(core => {
                          const offer = yarboPackageForCore(product, catalogPackage, core.id);
                          const price = yarboCorePrice(product, core, offer);
                          const sale = yarboSaleForCore(product, catalogPackage, core.id);
                          const promotion = !price?.saleIsActive || price.publicPromotion?.context === "sale" ? price?.publicPromotion : null;
                          const hasNotes = price?.showPublicPrice && !price.contactForPricing && price.currentPriceCents !== null && (
                            (price.saleIsActive && Number.isFinite(Date.parse(price.saleEndsAt ?? ""))) ||
                            (price.salePhase === "upcoming" && price.salePriceCents !== null) ||
                            Boolean(promotion?.message || promotion?.imageUrl)
                          );
                          if (!sale && !hasNotes) return null;
                          const extras = sale ? yarboSaleExtraNames(catalogPackage, sale).filter(name => !sale.description?.toLowerCase().includes(name.toLowerCase())) : [];
                          return <div key={core.id} className="mx-3 mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm sm:mx-4">
                            <p className="font-black text-emerald-900">{core.name}{sale ? `: ${yarboSaleLabel(product, sale, core.id)}` : " details"}</p>
                            <BuilderCorePrice core={core} layout="row-notes" price={price} offerName={offer.name} />
                            {extras.length > 0 && <p className="mt-1"><strong>Additional included equipment and extras:</strong> {extras.join("; ")}.</p>}
                            {sale?.description && <p className="mt-1 leading-6 text-slate-700">{sale.description}</p>}
                          </div>;
                        })}

                        <details className="border-t border-slate-200 px-3 py-2 text-sm text-slate-700 sm:px-4">
                          <summary className="cursor-pointer font-semibold text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">Package details</summary>
                          {catalogPackage.description && <p className="mt-2 leading-6">{catalogPackage.description.replaceAll("Leaf Blower", "Blower")}</p>}
                          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                            <div><dt className="font-bold text-slate-950">Mower distinction</dt><dd>{yarboPackageMowerType(catalogPackage)}</dd></div>
                            <div><dt className="font-bold text-slate-950">Best fit</dt><dd>{yarboPackageBestFit(catalogPackage)}</dd></div>
                          </dl>
                          <p className="mt-3 font-bold text-slate-950">Included equipment</p>
                          <ul className="mt-1 list-inside list-disc space-y-1 pb-1">
                            {yarboIncludedEquipment(catalogPackage.items).map((item, index) => <li key={`${catalogPackage.id}-${index}`}>{item}</li>)}
                          </ul>
                        </details>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          {coreVariants.length > 0 && <fieldset className="mt-7 rounded-2xl border border-emerald-300 bg-white p-5">
            <legend data-checkout-stop="complete-core" className="px-2 text-lg font-black text-slate-950">Choose your Core</legend>
            <p className="mb-4 text-sm text-slate-600">Choose a Core for this package, then you can add optional accessories.</p>
            <div className="grid gap-3 md:grid-cols-2">
              {coreVariants.map((core) => {
                const catalogPackage = selectedCard ? yarboPackageForCore(product, selectedCard, core.id) : null;
                const price = catalogPackage ? yarboCorePrice(product, core, catalogPackage) : null;
                const selectable = Boolean(catalogPackage && yarboCoreCanBeSelected(product, core, catalogPackage));
                return <label key={core.id} className={`flex min-w-0 gap-3 rounded-xl border p-4 ${selection.variantId === core.id ? "border-emerald-700 bg-emerald-50" : "border-slate-300"} ${!selectable ? "cursor-not-allowed bg-slate-100" : "cursor-pointer"}`}>
                  <input type="radio" name="yarbo-complete-core" value={core.id} checked={selection.variantId === core.id} disabled={!selectable} onChange={() => onSelectVariant(core.id)} onClick={(event) => { if (event.detail > 0) onNavigateChoice?.("yarbo-accessories"); }} className="mt-1 h-5 w-5 shrink-0 accent-emerald-700" aria-describedby={`yarbo-core-status-${core.id}`} />
                  <span className="min-w-0 flex-1"><CatalogCardImage image={catalogCardImage(core, product)} /><strong className="block text-lg">{core.name}</strong><span id={`yarbo-core-status-${core.id}`} className="block text-sm font-bold uppercase text-slate-700"><CoreAvailabilityBadge core={core} />{!catalogPackage ? " · Choose a package first" : ""}</span><span className="mt-2 block"><BuilderCorePrice core={core} price={price} fallbackMsrp={selectedCard ? yarboCorePrice(product, core, selectedCard)?.displayMsrpPriceCents : null} offerName={catalogPackage?.name} /></span></span>
                </label>;
              })}
            </div>
          </fieldset>}
        </div>
      </section>}

      {individualMode && <section id="individual-yarbo-equipment" className="mt-8">
        <div className="rounded-[2rem] border border-slate-300 bg-slate-50 p-5 md:p-7">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
                Individual Yarbo Equipment
              </p>
              <h4 data-checkout-stop="individual-equipment" className="mt-2 text-2xl font-black text-slate-950">
                Select standalone Yarbo equipment.
              </h4>
              <p className="mt-2 max-w-4xl leading-7 text-slate-600">
                Individual selections use standalone product and module prices.
                Existing Yarbo owners can request modules without adding a
                second Core.
              </p>
            </div>
            <span className="w-fit rounded-full bg-slate-950 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-white">
              Max one each
            </span>
          </div>

          <MultiItemCheckoutHelp onContinue={onContinue} canContinue={canContinue} />
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <button
              type="button"
              disabled={!product.isAvailable}
              onClick={toggleCore}
              aria-pressed={coreSelected}
              className={`rounded-[1.5rem] border p-5 text-left transition disabled:cursor-not-allowed disabled:opacity-70 ${
                coreSelected && individualMode
                  ? "border-emerald-700 bg-white shadow-lg"
                  : "border-slate-300 bg-white hover:border-emerald-500 hover:shadow-md"
              }`}
            >
              <CatalogCardImage image={catalogCardImage(chosenCore ?? { name: "Yarbo Core" }, product)} />
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
                    Core Platform
                  </p>
                  <h5 className="mt-2 text-xl font-black text-slate-950">
                    Yarbo Core {coreSelected && chosenCore ? `— ${chosenCore.name}` : ""}
                  </h5>
                  <p className="mt-2 leading-6 text-slate-600">
                    The base Yarbo platform for customers assembling a custom
                    system or purchasing the Core by itself. The Data Center and Pro antennas are included at no additional charge.
                  </p>
                </div>
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-sm font-black ${
                    coreSelected && individualMode
                      ? "border-emerald-700 bg-emerald-700 text-white"
                      : "border-slate-400 bg-white text-transparent"
                  }`}
                >
                  ✓
                </span>
              </div>
              <div className="mt-4">
                {coreSelected && chosenCore
                  ? <BuilderCorePrice core={chosenCore} price={yarboCorePrice(product, chosenCore)} />
                  : <BuilderPriceDisplay item={product} priceClassName="text-lg font-black text-emerald-700" />}
              </div>
            </button>

            {modules.map((option) => {
              const isSelected = selectedModules.some(
                ({ option: selectedOption }) => selectedOption.id === option.id
              );

              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={!option.isAvailable}
                  onClick={() => toggleModule(option)}
                  aria-pressed={isSelected}
                  className={`rounded-[1.5rem] border p-5 text-left transition disabled:cursor-not-allowed disabled:opacity-70 ${
                    isSelected && individualMode
                      ? "border-emerald-700 bg-white shadow-lg"
                      : "border-slate-300 bg-white hover:border-emerald-500 hover:shadow-md"
                  }`}
                >
                  <CatalogCardImage image={catalogCardImage(option, product)} />
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
                        Module Only
                      </p>
                      <h5 className="mt-2 text-xl font-black text-slate-950">
                        {yarboOptionDisplayName(option)}
                      </h5>
                      {!option.isAvailable && <span className="mt-2 inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-950">Unavailable</span>}
                      <p className="mt-2 leading-6 text-slate-600">
                        {option.description?.replaceAll(
                          "Leaf Blower",
                          "Blower"
                        ) ?? "Compatible Yarbo module."}
                      </p>
                    </div>
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-sm font-black ${
                        isSelected && individualMode
                          ? "border-emerald-700 bg-emerald-700 text-white"
                          : "border-slate-400 bg-white text-transparent"
                      }`}
                    >
                      ✓
                    </span>
                  </div>
                  {<BuilderPriceDisplay
                    item={option}
                    className="mt-4"
                    priceClassName="text-lg font-black text-emerald-700"
                  />}
                  <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold leading-6 text-amber-950">
                    {YARBO_MODULE_ONLY_NOTICE}
                  </p>
                </button>
              );
            })}
          </div>

          {coreVariants.length > 0 && <fieldset className="mt-6 rounded-2xl border border-emerald-300 bg-white p-5">
            <legend data-checkout-stop="individual-core" className="px-2 text-lg font-black">Choose your Core</legend>
            <p className="mb-4 text-sm text-slate-600">Add a Core above to order it with individual modules. Module-only orders do not include a Core.</p>
            <div className="grid gap-3 md:grid-cols-2">{coreVariants.map((core) => {
              const selectable = coreSelected && yarboCoreCanBeSelected(product, core);
              return <label key={core.id} className={`flex min-w-0 gap-3 rounded-xl border p-4 ${selection.variantId === core.id && coreSelected ? "border-emerald-700 bg-emerald-50" : "border-slate-300"} ${!selectable ? "cursor-not-allowed bg-slate-100" : "cursor-pointer"}`}>
                <input type="radio" name="yarbo-individual-core" value={core.id} checked={coreSelected && selection.variantId === core.id} disabled={!selectable} onChange={() => onSelectVariant(core.id)} className="mt-1 h-5 w-5 shrink-0 accent-emerald-700" aria-describedby={`yarbo-individual-core-status-${core.id}`} />
                <span className="min-w-0 flex-1"><CatalogCardImage image={catalogCardImage(core, product)} /><strong className="block text-lg">{core.name}</strong><span id={`yarbo-individual-core-status-${core.id}`} className="block text-sm font-bold uppercase text-slate-700"><CoreAvailabilityBadge core={core} />{!coreSelected ? " · Add Core first" : ""}</span><span className="mt-2 block"><BuilderCorePrice core={core} price={yarboCorePrice(product, core)} /></span></span>
              </label>;
            })}</div>
          </fieldset>}

          {individualMode && !coreSelected && selectedModules.length === 0 && (
            <p className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-bold leading-6 text-amber-950">
              Select Yarbo Core, at least one module, or a complete system
              package before continuing.
            </p>
          )}

          {modulesWithoutCore && (
            <p className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-bold leading-6 text-amber-950">
              {YARBO_CORE_ABSENT_NOTICE}
            </p>
          )}
        </div>
      </section>}
    </div>
  );
}

function StandardProductConfiguration({
  product,
  selection,
  onSelectVariant,
  onSelectPackage,
  onChangeOptionQuantity,
  onNavigateChoice,
}: Pick<
  ProductConfigurationProps,
  | "product"
  | "selection"
  | "onSelectVariant"
  | "onSelectPackage"
  | "onChangeOptionQuantity"
  | "onNavigateChoice"
>) {
  const [packageFilter, setPackageFilter] = useState("all");

  const selectedVariant =
    product.variants.find((variant) => variant.id === selection.variantId) ??
    null;
  const selectedPackage =
    product.packages.find(
      (catalogPackage) => catalogPackage.id === selection.packageId
    ) ?? null;

  const customerFacingUngrouped = useMemo(
    () => customerFacingUngroupedOptions(product).filter((option) => !option.accessoryListingEnabled),
    [product]
  );

  const packageIncludedOptionIds = useMemo(
    () =>
      new Set(
        selectedPackage?.items
          .filter((item) => item.includedInPackagePrice)
          .map((item) => item.optionId) ?? []
      ),
    [selectedPackage]
  );

  const ordinaryPackages = product.slug === "lymow-one-plus" ? product.packages.filter(item => !isLymowEnhancedPackage(item)) : product.packages;
  const filteredPackages = ordinaryPackages.filter((catalogPackage) =>
    packageMatchesFilter(catalogPackage, packageFilter)
  );

  function handleSingleGroupSelection(
    group: CatalogOptionGroup,
    option: CatalogOption
  ) {
    if (!option.isAvailable) return;
    const currentQuantity = quantityForOption(selection, option);

    for (const groupOption of group.options) {
      onChangeOptionQuantity(groupOption.id, 0);
    }

    if (!group.isRequired && currentQuantity > 0) return;
    onChangeOptionQuantity(option.id, Math.max(1, option.minimumQuantity));
    onNavigateChoice?.({ afterGroup: group.id });
  }

  function renderSelectableOption(
    group: CatalogOptionGroup,
    option: CatalogOption
  ) {
    const quantity = quantityForOption(selection, option);
    const isSelected = quantity > 0;
    const isIncludedInPackage = packageIncludedOptionIds.has(option.id);
    const available = option.isAvailable;

    if (group.selectionType === "quantity") {
      return (
        <div
          key={option.id}
          className={`rounded-2xl border p-5 ${
            isIncludedInPackage
              ? "border-emerald-300 bg-emerald-50"
              : "border-slate-300 bg-white"
          }`}
        >
          <CatalogCardImage image={catalogCardImage(option, product)} />
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h5 className="text-lg font-black text-slate-950">
                {option.name}
              </h5>
              {!available && <span className="mt-2 inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-950">Unavailable</span>}
              <p className="mt-2 leading-6 text-slate-600">
                {option.description}
              </p>
              <OptionPrice product={product} option={option} />
            </div>

            {isIncludedInPackage ? (
              <span className="rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-white">
                Included in Package
              </span>
            ) : (
              <div className="flex items-center rounded-2xl border border-slate-300 bg-slate-50 p-1">
                <button
                  type="button"
                  disabled={!available}
                  onClick={() =>
                    onChangeOptionQuantity(
                      option.id,
                      clampQuantity(option, quantity - 1)
                    )
                  }
                  className="h-10 w-10 rounded-xl bg-white text-xl font-black text-slate-950 shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label={`Decrease ${option.name} quantity`}
                >
                  −
                </button>
                <input
                  type="number"
                  disabled={!available}
                  min={option.minimumQuantity}
                  max={option.maximumQuantity ?? undefined}
                  value={quantity}
                  onChange={(event) =>
                    onChangeOptionQuantity(
                      option.id,
                      clampQuantity(option, Number(event.target.value))
                    )
                  }
                  className="w-16 bg-transparent text-center text-lg font-black text-slate-950 outline-none disabled:opacity-50"
                  aria-label={`${option.name} quantity`}
                />
                <button
                  type="button"
                  disabled={!available}
                  onClick={() =>
                    onChangeOptionQuantity(
                      option.id,
                      clampQuantity(option, quantity + 1)
                    )
                  }
                  className="h-10 w-10 rounded-xl bg-white text-xl font-black text-slate-950 shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label={`Increase ${option.name} quantity`}
                >
                  +
                </button>
              </div>
            )}
          </div>
        </div>
      );
    }

    const isSingle = group.selectionType === "single";

    return (
      <button
        key={option.id}
        type="button"
        disabled={!available || isIncludedInPackage || option.isIncluded}
        onClick={() => {
          if (isSingle) {
            handleSingleGroupSelection(group, option);
            return;
          }

          onChangeOptionQuantity(option.id, isSelected ? 0 : 1);
        }}
        aria-pressed={isSelected || isIncludedInPackage || option.isIncluded}
        className={`rounded-2xl border p-5 text-left transition disabled:cursor-not-allowed disabled:opacity-70 ${
          isIncludedInPackage || option.isIncluded
            ? "border-emerald-300 bg-emerald-50"
            : isSelected
              ? "border-emerald-700 bg-white shadow-lg"
              : "border-slate-300 bg-white hover:border-emerald-500 hover:shadow-md"
        }`}
      >
        <CatalogCardImage image={catalogCardImage(option, product)} />
        <div className="flex items-start justify-between gap-4">
          <div>
            <h5 className="text-lg font-black text-slate-950">{option.name}</h5>
            {!available && <span className="mt-2 inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-950">Unavailable</span>}
            <p className="mt-2 leading-6 text-slate-600">
              {option.description}
            </p>
          </div>
          <span
            className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center border text-sm font-black ${
              isSingle ? "rounded-full" : "rounded-lg"
            } ${
              isSelected || isIncludedInPackage || option.isIncluded
                ? "border-emerald-700 bg-emerald-700 text-white"
                : "border-slate-400 bg-white text-transparent"
            }`}
          >
            ✓
          </span>
        </div>
        <OptionPrice product={product} option={option} />
        {isIncludedInPackage && (
          <p className="mt-2 text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">
            Already included in selected package
          </p>
        )}
      </button>
    );
  }

  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-[0.25em] text-emerald-700">
        Package, Module, and Accessory Selection
      </p>

      <h3 className="mt-3 text-2xl font-black tracking-tight text-slate-950 md:text-3xl">
        Configure {product.name}.
      </h3>

      <p className="mt-4 max-w-4xl leading-7 text-slate-600">
        Select the main configuration or package first. Then review included
        equipment and add any compatible modules or accessories you want.
      </p>

      {isYarboPacManCoreSystem(product) && <YarboCoreInclusions />}

      {product.slug === "lymow-one-plus" && <LymowConfigurationChoices product={product} selection={selection} onSelectVariant={(id) => { onSelectVariant(id); onNavigateChoice?.("standard-packages"); }} onSelectPackage={(id) => { onSelectPackage(id); onNavigateChoice?.("equipment-extras"); }} />}

      {product.slug !== "lymow-one-plus" && product.variants.length > 0 && !selectedPackage?.adminManaged && (
        <section className="mt-8 rounded-[2rem] border border-slate-300 bg-slate-50 p-5 md:p-7">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
                Required Configuration
              </p>
              <h4 data-checkout-stop="standard-variant" className="mt-2 text-xl font-black text-slate-950">
                Choose one machine configuration
              </h4>
            </div>
            <span className="w-fit rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-white">
              Required
            </span>
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {product.variants.map((variant) => {
              const isSelected = variant.id === selection.variantId;

              return (
                <button
                  key={variant.id}
                  type="button"
                  disabled={!variant.isAvailable}
                  onClick={() => { onSelectVariant(variant.id); onNavigateChoice?.(selection.packageId ? "equipment-extras" : "standard-packages"); }}
                  aria-pressed={isSelected}
                  className={`rounded-2xl border p-5 text-left transition disabled:cursor-not-allowed disabled:opacity-70 ${
                    isSelected
                      ? "border-emerald-700 bg-white shadow-lg"
                      : "border-slate-300 bg-white hover:border-emerald-500 hover:shadow-md"
                  }`}
                >
                  <CatalogCardImage image={catalogCardImage(variant, product)} />
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h5 className="text-xl font-black text-slate-950">
                        {variant.name}
                      </h5>
                      {!variant.isAvailable && <span className="mt-2 inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-950">Unavailable</span>}
                      <p className="mt-2 leading-6 text-slate-600">
                        {variant.description}
                      </p>
                    </div>
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm font-black ${
                        isSelected
                          ? "border-emerald-700 bg-emerald-700 text-white"
                          : "border-slate-400 text-transparent"
                      }`}
                    >
                      ✓
                    </span>
                  </div>
                  {(product.salesMode !== "quote_only" && product.brand?.toLowerCase() !== "pandag" ? (
                    <BuilderPriceDisplay
                      item={variant} offerName={variant.name}
                      className="mt-4"
                      priceClassName="text-lg font-black text-emerald-700"
                    />
                  ) : variant.isAvailable && (
                    <p className="mt-4 text-lg font-black text-emerald-700">
                      {priceLabel(variant)}
                    </p>
                  ))}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {ordinaryPackages.length > 0 && (
        <section className="mt-8 rounded-[2rem] border border-slate-300 bg-slate-50 p-5 md:p-7">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
                {product.packages.every((item) => item.adminManaged) ? "Package Options" : "Required Package"}
              </p>
              <h4 data-checkout-stop="standard-packages" className="mt-2 text-xl font-black text-slate-950">
                Choose one complete package
              </h4>
              <p className="mt-2 leading-7 text-slate-600">
                Package pricing includes every item listed inside the selected package.
              </p>
            </div>
            <span className="w-fit rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-white">
              {product.packages.every((item) => item.adminManaged) && (product.adminManaged || product.slug === "lymow-one-plus") ? "Optional" : "Required"}
            </span>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {product.packages.every((item) => item.adminManaged) && (product.adminManaged || product.slug === "lymow-one-plus") && <button type="button" onClick={() => onSelectPackage("")} aria-pressed={!selection.packageId} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700">Use individual configuration</button>}
            {packageFilters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => setPackageFilter(filter.key)}
                className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                  packageFilter === filter.key
                    ? "bg-slate-950 text-white"
                    : "border border-slate-300 bg-white text-slate-700 hover:border-emerald-500"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {filteredPackages.map((catalogPackage) => {
              const isSelected = catalogPackage.id === selection.packageId;
              const available = catalogPackageIsAvailable(catalogPackage);

              return (
                <button
                  key={catalogPackage.id}
                  type="button"
                  disabled={!available}
                  onClick={() => { onSelectPackage(catalogPackage.id); onNavigateChoice?.(!catalogPackage.adminManaged && product.variants.length && !selection.variantId ? "standard-variant" : "equipment-extras"); }}
                  aria-pressed={isSelected}
                  className={`rounded-2xl border p-5 text-left transition disabled:cursor-not-allowed disabled:opacity-70 ${
                    isSelected
                      ? "border-emerald-700 bg-white shadow-lg"
                      : "border-slate-300 bg-white hover:border-emerald-500 hover:shadow-md"
                  }`}
                >
                  <CatalogCardImage image={catalogCardImage(catalogPackage, product)} />
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h5 className="text-xl font-black text-slate-950">
                        {catalogPackage.name}
                      </h5>
                      {!available && <span className="mt-2 inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-950">Unavailable</span>}
                      <p className="mt-2 leading-6 text-slate-600">
                        {catalogPackage.description}
                      </p>
                    </div>
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm font-black ${
                        isSelected
                          ? "border-emerald-700 bg-emerald-700 text-white"
                          : "border-slate-400 text-transparent"
                      }`}
                    >
                      ✓
                    </span>
                  </div>

                  {catalogPackage.items.length > 0 && (
                    <div className="mt-4 rounded-xl bg-slate-100 p-4">
                      <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                        Included Equipment
                      </p>
                      <div className="mt-2 space-y-1 text-sm font-semibold text-slate-700">
                        {!catalogPackage.adminManaged && <p>{product.name}</p>}
                        {catalogPackage.items.map((item) => (
                          <p key={`${catalogPackage.id}-${packageComponentKey(item)}`}>
                            {packageComponentName(item)}
                            {item.quantity > 1 ? ` x ${item.quantity}` : ""}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}

                  {(product.salesMode === "quote_only" || product.brand?.toLowerCase() === "pandag" ? available && <p className="mt-4 text-xl font-black text-emerald-700">{priceLabel(catalogPackage)}</p> : <BuilderPriceDisplay item={catalogPackage} offerName={catalogPackage.name} className="mt-4" />)}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {selectedPackage && (
        <div className="mt-6 rounded-2xl border border-emerald-300 bg-emerald-50 p-5">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
            Selected Package
          </p>
          <p className="mt-2 text-xl font-black text-slate-950">
            {selectedPackage.name} - {priceLabel(selectedPackage)}
          </p>
          <p className="mt-2 leading-7 text-slate-700">
            Modules already included in this package are marked below and will
            not be added to the price a second time.
          </p>
        </div>
      )}

      <div className="mt-8 space-y-6">
        {product.optionGroups
          .filter(
            (group) =>
              groupAppliesToVariant(group, selectedVariant?.slug ?? null)
          )
          .map((group) => {
            const visibleOptions = customerFacingGroupOptions(product, group);

            if (visibleOptions.length === 0) return null;

            if (group.selectionType === "included") {
              return (
                <section
                  key={group.id}
                  className="rounded-[2rem] border border-emerald-200 bg-emerald-50 p-5 md:p-7"
                >
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
                    Included Equipment
                  </p>
                  <h4 className="mt-2 text-xl font-black text-slate-950">
                    {group.name}
                  </h4>
                  <p className="mt-2 leading-7 text-slate-600">
                    {group.description}
                  </p>
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {visibleOptions.map((option) => (
                      <div
                        key={option.id}
                        className="rounded-2xl border border-emerald-200 bg-white p-5"
                      >
                        <CatalogCardImage image={catalogCardImage(option, product)} />
                        <p className="font-black text-slate-950">
                          {option.name}
                        </p>
                        {!option.isAvailable && <span className="mt-2 inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-950">Unavailable</span>}
                        <p className="mt-2 text-sm leading-6 text-slate-600">
                          {option.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            return (
              <section
                key={group.id}
                className="rounded-[2rem] border border-slate-300 bg-slate-50 p-5 md:p-7"
              >
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
                      {group.isRequired ? "Required Selection" : "Available Options"}
                    </p>
                    <h4 data-checkout-stop="equipment-extras" data-checkout-option-group={group.id} className="mt-2 text-xl font-black text-slate-950">
                      {group.name}
                    </h4>
                    <p className="mt-2 leading-7 text-slate-600">
                      {group.description}
                    </p>
                    {(group.selectionType === "multiple" || group.selectionType === "quantity") && <p className="mt-2 text-sm font-bold">Select all you want, then click Continue.</p>}
                  </div>
                  <span className="w-fit rounded-full bg-slate-950 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-white">
                    {group.selectionType === "multiple"
                      ? "Choose Any"
                      : group.selectionType === "quantity"
                        ? "Choose Quantity"
                        : group.isRequired
                          ? "Choose One"
                          : "Optional"}
                  </span>
                </div>

                <div className="mt-5 grid gap-4 lg:grid-cols-2">
                  {visibleOptions.map((option) =>
                    renderSelectableOption(group, option)
                  )}
                </div>
              </section>
            );
          })}

        {customerFacingUngrouped.length > 0 && (
          <section className="rounded-[2rem] border border-slate-300 bg-slate-50 p-5 md:p-7">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
              Accessories and Replacement Items
            </p>
            <h4 data-checkout-stop="equipment-extras ungrouped-extras" className="mt-2 text-xl font-black text-slate-950">
              Add any additional equipment you need
            </h4>
            <p className="mt-2 leading-7 text-slate-600">
              Select all you want, then click Continue. Set the quantity to zero for anything you don’t want.
            </p>

            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {customerFacingUngrouped.map((option) =>
                renderSelectableOption(
                  {
                    id: "ungrouped-accessories",
                    slug: "ungrouped-accessories",
                    name: "Accessories",
                    description: null,
                    selectionType: "quantity",
                    isRequired: false,
                    minimumSelections: 0,
                    maximumSelections: null,
                    sortOrder: 0,
                    options: customerFacingUngrouped,
                  },
                  option
                )
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
