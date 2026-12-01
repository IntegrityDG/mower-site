import { isLymowEnhancedPackage, lymowEnhancedPackageVariant } from "./lymow-enhanced-packages";
import type {
  CatalogOption,
  CatalogProduct,
  CatalogService,
  ProductBuildSelection,
  ServiceSelection,
} from "./types";
import {
  isYarboModuleOption,
  isYarboProduct,
  yarboCoreIsSelected,
  yarboHasIndividualSelection,
  yarboOptionDisplayName,
} from "./yarbo";
import { builderAccessoryOptions, customerFacingProductOptions } from "./customer-facing-options";
import { buildAvailabilityIssues } from "./availability";
import { selectedYarboCore, yarboCoreCanBeSelected, yarboCorePrice, yarboCoreVariants } from "./yarbo-core";

export function allProductOptions(product: CatalogProduct) {
  const options = customerFacingProductOptions(product);
  return Array.from(new Map(options.map((option) => [option.id, option])).values());
}

export function resolveBuildSelection(
  product: CatalogProduct,
  selection: ProductBuildSelection
) {
  const yarboProduct = isYarboProduct(product);
  const yarboIndividualMode =
    yarboProduct && selection.purchaseMode === "individual-equipment";
  const yarboCompleteSystemMode =
    yarboProduct && selection.purchaseMode === "complete-system";
  const selectedVariant = yarboProduct
    ? selectedYarboCore(product, selection.variantId)
    : product.variants.find((variant) => variant.id === selection.variantId) ?? null;
  const selectedPackage = yarboIndividualMode
    ? null
    : product.packages.find(
        (catalogPackage) => catalogPackage.id === selection.packageId
      ) ?? null;
  const packageIncludedOptionIds = new Set(
    selectedPackage?.items
      .filter((item) => item.includedInPackagePrice)
      .map((item) => item.optionId) ?? []
  );

  const yarboAccessoryIds = new Set(builderAccessoryOptions(product).map((option) => option.id));
  const selectedOptions = (
    allProductOptions(product).map((option) => ({
          option,
          quantity: selection.optionQuantities[option.id] ?? 0,
        }))
  )
    .filter(
      ({ option, quantity }) =>
        quantity > 0 &&
        !option.isIncluded &&
        !packageIncludedOptionIds.has(option.id) &&
        (!yarboProduct ||
          (yarboCompleteSystemMode
            ? yarboAccessoryIds.has(option.id)
            : isYarboModuleOption(option) || yarboAccessoryIds.has(option.id)))
    );

  const includedOptions = allProductOptions(product).filter(
    (option) => option.isIncluded
  );

  const yarboCoreSelected =
    yarboIndividualMode && yarboCoreIsSelected(selection);
  const includeBaseProduct = !yarboIndividualMode || yarboCoreSelected;
  const yarboPrice = yarboProduct && selectedVariant
    ? yarboCorePrice(product, selectedVariant, selectedPackage)
    : null;
  const baseItem = yarboIndividualMode
    ? yarboCoreSelected
      ? (selectedVariant ? yarboPrice : product)
      : null
    : yarboCompleteSystemMode
      ? (selectedVariant ? yarboPrice : selectedPackage)
      : selectedPackage ?? selectedVariant ?? (includeBaseProduct ? product : null);
  const baseItemName = yarboIndividualMode
    ? selectedVariant?.name ?? product.name
    : yarboCompleteSystemMode && selectedPackage
      ? `${selectedVariant?.name ?? "Y40 Core"} + ${selectedPackage.name}`
      : selectedPackage?.name ?? selectedVariant?.name ?? product.name;
  const priceItems = [
    ...(baseItem
      ? [
          {
            name: baseItemName,
            quantity: 1,
            priceCents: baseItem.currentPriceCents,
            regularPriceCents: baseItem.regularPriceCents,
            salePriceCents: baseItem.salePriceCents,
            currentPriceCents: baseItem.currentPriceCents,
            showPublicPrice: baseItem.showPublicPrice,
            contactForPricing:
              baseItem.contactForPricing || !baseItem.showPublicPrice,
            promotionLabel: baseItem.promotionLabel,
            saleIsActive: baseItem.saleIsActive,
          },
        ]
      : []),
    ...selectedOptions.map(({ option, quantity }) => ({
      name: yarboIndividualMode ? yarboOptionDisplayName(option) : option.name,
      quantity,
      priceCents: option.currentPriceCents,
      regularPriceCents: option.regularPriceCents,
      salePriceCents: option.salePriceCents,
      currentPriceCents: option.currentPriceCents,
      showPublicPrice: option.showPublicPrice,
      contactForPricing:
        option.contactForPricing || !option.showPublicPrice,
      promotionLabel: option.promotionLabel,
      saleIsActive: option.saleIsActive,
    })),
  ];

  const equipmentTotalCents = priceItems.reduce(
    (total, item) => total + (item.priceCents ?? 0) * item.quantity,
    0
  );
  const hasUnpricedEquipment = priceItems.some(
    (item) => item.contactForPricing || item.priceCents === null
  );

  return {
    selectedVariant,
    selectedPackage,
    selectedBaseProduct: includeBaseProduct ? product : null,
    selectedOptions,
    includedOptions,
    packageIncludedItems: selectedPackage?.items ?? [],
    priceItems,
    equipmentTotalCents,
    hasUnpricedEquipment,
    isYarboIndividualEquipment: yarboIndividualMode,
    isYarboCompleteSystem: yarboCompleteSystemMode,
    yarboCoreSelected: yarboIndividualMode ? yarboCoreSelected : undefined,
  };
}

export function buildHasDeferredEquipment(build: ReturnType<typeof resolveBuildSelection>) {
  const variant = build.isYarboIndividualEquipment && !build.yarboCoreSelected ? null : build.selectedVariant;
  const variantNotAvailableNow = variant && (!variant.isAvailable ||
    (variant.purchaseState != null ? variant.purchaseState !== "available" : variant.publicStatus === "coming_soon" || variant.publicStatus === "unavailable"));
  return Boolean(variantNotAvailableNow || build.selectedPackage?.items.some(({ component, option }) =>
    component ? !component.isAvailable || (component.purchaseState != null && component.purchaseState !== "available") : option?.isAvailable !== true
  ));
}

export function resolveServiceSelections(
  product: CatalogProduct & { services: CatalogService[] },
  selections: ServiceSelection[]
) {
  const resolved = selections.flatMap((selection) => {
    const service = product.services.find(
      (item) => item.id === selection.serviceId
    );
    if (!service || !service.isAvailable) return [];

    const paymentOption =
      service.paymentOptions.find(
        (item) => item.id === selection.paymentOptionId && item.isAvailable
      ) ?? null;
    if (selection.paymentOptionId && !paymentOption) return [];
    const priceSource = paymentOption ?? service;

    return [
      {
        service,
        paymentOption,
        priceCents: priceSource.currentPriceCents,
        contactForPricing:
          priceSource.contactForPricing || !priceSource.showPublicPrice,
      },
    ];
  });

  return {
    services: resolved,
    serviceTotalCents: resolved.reduce(
      (total, item) => total + (item.priceCents ?? 0),
      0
    ),
    hasUnpricedServices: resolved.some(
      (item) => item.contactForPricing || item.priceCents === null
    ),
  };
}

export function optionGroupIsComplete(
  product: CatalogProduct,
  selection: ProductBuildSelection
) {
  const selectedVariant = product.variants.find(
    (variant) => variant.id === selection.variantId
  );
  return product.optionGroups.every((group) => {
    if (group.slug.includes("m1500") && !selectedVariant?.slug.includes("m1500")) {
      return true;
    }
    if (group.slug.includes("m3000") && !selectedVariant?.slug.includes("m3000")) {
      return true;
    }

    const customerFacingIds = new Set(allProductOptions(product).map((option) => option.id));
    const customerSelectableOptions = group.options.filter(
      (option) => customerFacingIds.has(option.id) && !option.isIncluded
    );
    const selectableOptions = customerSelectableOptions.filter((option) => option.isAvailable);
    if (!group.isRequired || customerSelectableOptions.length === 0) return true;
    if (selectableOptions.length === 0) return false;

    const selectedCount = selectableOptions.filter(
      (option) => (selection.optionQuantities[option.id] ?? 0) > 0
    ).length;

    return selectedCount >= Math.max(1, group.minimumSelections);
  });
}

export function productBuildIsComplete(
  product: CatalogProduct,
  selection: ProductBuildSelection
) {
  if (buildAvailabilityIssues(product, selection).length > 0) return false;
  if (isYarboProduct(product)) {
    const cores = yarboCoreVariants(product);
    const core = selectedYarboCore(product, selection.variantId);
    if (selection.purchaseMode === "complete-system") {
      const catalogPackage = product.packages.find((item) => item.id === selection.packageId);
      return Boolean(catalogPackage && (cores.length === 0 || (core && yarboCoreCanBeSelected(product, core, catalogPackage))));
    }

    if (selection.purchaseMode === "individual-equipment") {
      return yarboHasIndividualSelection(product, selection) &&
        (!selection.includeBaseProduct || cores.length === 0 || Boolean(core && yarboCoreCanBeSelected(product, core)));
    }

    return false;
  }

  const selectedPackage = product.packages.find((item) => item.id === selection.packageId);
  if (selectedPackage && isLymowEnhancedPackage(selectedPackage)) {
    const pinned = lymowEnhancedPackageVariant(product, selectedPackage);
    return Boolean(selectedPackage.adminManaged && selectedPackage.isAvailable && pinned?.isAvailable && selection.variantId === pinned.id && selection.purchaseMode === undefined && !selection.includeBaseProduct);
  }
  if (selectedPackage?.adminManaged) return selectedPackage.isAvailable;
  if (product.hasManagedPackages && !product.adminManaged && product.slug !== "lymow-one-plus") return false;

  const variantComplete =
    product.variants.length === 0 || Boolean(selection.variantId);
  const packageComplete =
    product.packages.every((item) => item.adminManaged) || Boolean(selection.packageId);

  return variantComplete && packageComplete && optionGroupIsComplete(product, selection);
}

export function selectedOptionNames(
  selectedOptions: { option: CatalogOption; quantity: number }[]
) {
  return selectedOptions.map(({ option, quantity }) =>
    quantity > 1 ? `${option.name} × ${quantity}` : option.name
  );
}
