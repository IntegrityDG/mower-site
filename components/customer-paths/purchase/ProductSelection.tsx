"use client";

import { yarboSeriesForProduct, yarboSeriesOrder } from "@/lib/catalog/yarbo-series";
import { Fragment } from "react";
import Link from "next/link";
import { priceLabel } from "@/lib/catalog/pricing";
import BuilderPriceDisplay from "./BuilderPriceDisplay";
import { productRequiresAvailabilityCheck } from "@/lib/catalog/sales-mode";
import { useEffect, useRef, useState } from "react";
import { focusCheckoutChoice } from "@/lib/checkout/selection-navigation";
import type { CatalogProduct } from "@/lib/catalog/types";
import { purchaseGroups, purchaseGroupForSelection, purchaseGroupHasLineup } from "@/lib/catalog/purchase-groups";

type Props = { products: CatalogProduct[]; selectedProductId: string; onSelectProduct: (productId: string) => void };
type Choice = { id: string; title: string; copy: string; product?: CatalogProduct; available: boolean; groupId?: string };

export default function ProductSelection({ products, selectedProductId, onSelectProduct }: Props) {
  const groups = purchaseGroups(products);
  const [openedGroupId, setOpenedGroupId] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusGroupOnNavigation = useRef(false);
  useEffect(() => {
    if (!focusGroupOnNavigation.current) return;
    focusGroupOnNavigation.current = false;
    focusCheckoutChoice(heading.current);
  }, [openedGroupId, selectedProductId]);
  function openGroup(groupId: string | null) {
    focusGroupOnNavigation.current = true;
    setOpenedGroupId(groupId);
    onSelectProduct("");
  }
  // Derive the brand from selection too: direct links arrive asynchronously, and
  // returning from configuration remounts this step with the original product ID.
  const group = groups.find((item) => item.id === openedGroupId)
    ?? purchaseGroupForSelection(groups, selectedProductId);
  const paths: Choice[] = group
    ? group.products.map((product) => ({
      id: product.id,
      title: product.slug === "yarbo" ? "Build a Yarbo System" : product.name,
      copy: product.slug === "yarbo"
        ? "Choose current complete-system packages, individual equipment, and accessories."
        : product.homepageSummary ?? product.fullDescription ?? "Choose this product from the catalog.",
      product,
      available: product.isAvailable !== false,
    }))
    : [
      ...groups.map((item) => ({
        id: item.products[0].id,
        title: item.name,
        copy: item.id === "yarbo"
          ? "Choose complete Yarbo systems, special editions, refurbished equipment, and accessories."
          : item.id === "lymow"
            ? "Configure and purchase a Lymow One Plus machine with eligible accessories."
            : `Choose available ${item.name} products and packages.`,
        product: item.products[0],
        available: item.products.some((product) => product.isAvailable !== false),
        groupId: purchaseGroupHasLineup(item) ? item.id : undefined,
      })),
      { id: "accessories", title: "Accessories & Parts", copy: "Purchase Lymow, Yarbo, or Aftermarket accessories, replacement parts, batteries, blades, tracks, cables, and more.", available: true },
    ];

  if (group?.id === "yarbo") paths.sort((a, b) =>
    yarboSeriesOrder.indexOf(yarboSeriesForProduct(a.product!)) - yarboSeriesOrder.indexOf(yarboSeriesForProduct(b.product!)));

  return <div>
    <p className="text-sm font-bold uppercase tracking-[0.25em] text-emerald-700">Make Your Selections</p>
    {group && <button type="button" onClick={() => openGroup(null)} className="mt-4 font-bold text-emerald-700 underline">Back to brands</button>}
    <h3 ref={heading} className="mt-3 text-3xl font-black">{group ? `Choose your ${group.name} equipment` : "What would you like to purchase?"}</h3>
    <div className="mt-7 grid gap-5 lg:grid-cols-3">{paths.map((path, index) => {
      const selected = selectedProductId === path.id;
      const product = path.product;
      const buildYarboDirectly = !group && path.groupId === "yarbo" && product?.slug === "yarbo" && product.isAvailable;
      const series = group?.id === "yarbo" && product ? yarboSeriesForProduct(product) : null;
      const firstInSeries = series && (index === 0 || yarboSeriesForProduct(paths[index - 1].product!) !== series);
      return <Fragment key={path.id}>{firstInSeries && <h4 className="mt-3 text-2xl font-black lg:col-span-3">{series}</h4>}<article className={`flex flex-col rounded-[2rem] border p-5 ${selected ? "border-emerald-700 bg-emerald-50 shadow-xl" : "border-slate-300 bg-white"}`}>
        <div className="flex h-44 items-center justify-center rounded-2xl bg-slate-100 p-4"><img src={product?.imageUrl || "/logo.png"} alt={product?.imageAlt || "IDS accessories and parts"} className="max-h-36 w-full object-contain" /></div>
        <h4 className="mt-5 text-2xl font-black">{path.title}</h4>
        {!path.available && <span className="mt-3 w-fit rounded-full bg-amber-100 px-3 py-1 text-sm font-black text-amber-950">Unavailable</span>}
        <p className="mt-3 flex-1 leading-7 text-slate-600">{path.copy}</p>
        {group && product?.adminManaged && (product.salesMode === "quote_only" || product.brand?.toLowerCase() === "pandag" ? <p className="mt-3 text-xl font-black text-emerald-800">{priceLabel(product)}</p> : <BuilderPriceDisplay item={product} offerName={product.name} className="mt-3" />)}
        {group && product && productRequiresAvailabilityCheck(product) ? <>
          <p className="mt-3 text-sm text-slate-600">Contact IDS to confirm availability before purchasing this refurbished equipment.</p>
          <Link href="/contact" className="mt-5 rounded-2xl bg-slate-950 px-4 py-3 text-center font-black text-white">Check Availability</Link>
        </> : <button type="button" disabled={!path.available} onClick={() => {
          if (path.groupId && !buildYarboDirectly) openGroup(path.groupId);
          else onSelectProduct(path.id);
        }} className={`mt-5 rounded-2xl px-4 py-3 font-black text-white disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 ${selected ? "bg-emerald-700" : "bg-slate-950 hover:bg-emerald-700"}`}>{!path.available ? "Unavailable" : selected ? "Selected" : `Select ${path.title}`}</button>}
        {buildYarboDirectly && <button type="button" onClick={() => openGroup("yarbo")} className="mt-3 min-h-11 text-sm font-bold text-emerald-800 underline">See all Yarbo equipment</button>}
      </article></Fragment>;
    })}</div>
  </div>;
}
