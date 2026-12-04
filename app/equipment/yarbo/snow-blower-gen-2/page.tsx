import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import CatalogHeader from "@/components/equipment/CatalogHeader";
import BuilderPriceDisplay from "@/components/customer-paths/purchase/BuilderPriceDisplay";
import BreadcrumbJsonLd, { EQUIPMENT_BREADCRUMB, HOME_BREADCRUMB } from "@/components/seo/BreadcrumbJsonLd";
import { yarboImages } from "@/components/equipment/yarboBrochureContent";
import { loadPublicCatalog } from "@/lib/catalog/load-public-catalog";
import { YARBO_INCLUDED_PLATFORM_EQUIPMENT } from "@/lib/catalog/yarbo";
import { PREORDER_FULFILLMENT_NOTICE } from "@/lib/catalog/preorder";
import { YARBO_WINTER_PATH, YARBO_WINTER_CORES, yarboWinterBuildHref, yarboWinterOffer } from "@/lib/catalog/yarbo-winter-page";

export const dynamic = "force-dynamic";
const title = "Yarbo Snow Blower Gen 2 with Y40 or Y40P Core | IDS";
const description = "Shop the complete Yarbo Snow Blower Gen 2 package. Compare Y40 and Y40P, see current price and availability, and get regional setup help from IDS.";
export const metadata: Metadata = {
  title, description, alternates: { canonical: YARBO_WINTER_PATH },
  openGraph: { title, description, url: YARBO_WINTER_PATH, images: [yarboImages.snowBlower.src] },
};

const choices = [
  { core: YARBO_WINTER_CORES[0], label: "Y40", heading: "The proven Core", copy: "Get a complete snow-clearing setup with Yarbo’s powerful original Y40 Core." },
  { core: YARBO_WINTER_CORES[1], label: "Y40P", heading: "The premium Core", copy: "Choose the Y40P for Yarbo’s fastest Y-Series Core. Its brushless drive reaches up to 2.7 mph, nearly twice the Y40’s top driving speed." },
] as const;

export default async function YarboWinterPage() {
  const catalog = await loadPublicCatalog("yarbo").catch(() => null);
  const product = catalog?.products.find((item) => item.slug === "yarbo");
  const now = catalog ? Date.parse(catalog.generatedAt) : 0;
  return <div className="min-h-screen bg-slate-50 text-slate-950">
    <BreadcrumbJsonLd items={[HOME_BREADCRUMB, EQUIPMENT_BREADCRUMB, { name: "Yarbo", path: "/equipment/yarbo" }, { name: "Snow Blower Gen 2", path: YARBO_WINTER_PATH }]} />
    <CatalogHeader productSlug="yarbo" buildHref="#choose-your-core" />
    <main>
      <section className="overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950 px-5 py-12 text-white sm:px-8 sm:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-9 lg:grid-cols-2 lg:gap-14">
          <div>
            <Link href="/equipment/yarbo" className="text-sm font-bold text-cyan-200 underline-offset-4 hover:underline">All Yarbo equipment</Link>
            <p className="mt-6 text-xs font-black uppercase tracking-[0.25em] text-cyan-300">Complete robotic snow-clearing system</p>
            <h1 className="mt-3 text-4xl font-black leading-tight tracking-tight sm:text-6xl">Yarbo Snow Blower Gen 2</h1>
            <p className="mt-5 max-w-lg text-lg leading-8 text-slate-200">Start with a Y40 or Y40P Core and the Gen 2 snow blower. Set up routes for the driveway and paths you actually need cleared, then use the same Core with compatible modules in other seasons.</p>
            <a href="#choose-your-core" className="mt-7 inline-flex min-h-12 items-center rounded-xl bg-cyan-200 px-6 py-3 font-black text-slate-950 hover:bg-white">Compare packages &amp; prices <span aria-hidden="true" className="ml-2">↓</span></a>
            <p className="mt-5 text-sm font-semibold text-slate-300">Equipment ships to the contiguous 48 U.S. states. Regional setup and service.</p>
          </div>
          <div className="overflow-hidden rounded-3xl bg-slate-800 ring-1 ring-white/15">
            <Image {...yarboImages.snowBlower} alt={yarboImages.snowBlower.alt} priority sizes="(min-width: 1024px) 50vw, 100vw" className="h-auto w-full" />
          </div>
        </div>
      </section>
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
        <section id="choose-your-core" aria-labelledby="choose-core-heading" className="scroll-mt-24">
          <p className="text-xs font-black uppercase tracking-[0.22em] text-emerald-800">Same snow blower. Your choice of Core.</p>
          <h2 id="choose-core-heading" className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Choose your complete snow package</h2>
          <div className="mt-7 grid gap-5 md:grid-cols-2">
            {choices.map(({ core, label, heading, copy }) => {
              const option = product ? yarboWinterOffer(product, core, now) : null;
              const preorder = option?.core.purchaseState === "preorder";
              return <article key={core} className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                <p className="text-sm font-black uppercase tracking-widest text-emerald-800">{heading}</p>
                <h3 className="mt-2 text-2xl font-black">{label} Core + Snow Blower Gen 2</h3>
                <p className="mt-3 leading-7 text-slate-600">{copy}</p>
                {option ? <>
                  <BuilderPriceDisplay item={option.price} offerName={option.offer.name} fallbackMsrp={option.card.corePrices?.find((row) => row.coreVariantId === option.core.id)?.displayMsrpPriceCents} className="mt-4" priceClassName="text-3xl font-black text-emerald-800" />
                  <p className="mb-5 mt-3 text-sm text-slate-600">{preorder ? PREORDER_FULFILLMENT_NOTICE : "Available to order. Confirm delivery timing for your address."}</p>
                  <Link href={yarboWinterBuildHref(core)} prefetch={false} className="mt-auto inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-700 px-5 py-3 text-center font-black text-white hover:bg-emerald-800">{preorder ? "Pre-order" : "Configure"} the {label} snow package</Link>
                </> : <>
                  <p className="my-5 text-sm text-slate-600">Online price or availability not confirmed.</p>
                  <Link href="/#contact" prefetch={false} className="mt-auto font-black text-emerald-800 underline">Ask IDS about {label} availability</Link>
                </>}
              </article>;
            })}
          </div>
        </section>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <section className="rounded-3xl bg-slate-900 p-6 text-white sm:p-8" aria-labelledby="winter-included">
            <h2 id="winter-included" className="text-2xl font-black">What’s in the complete system</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-slate-200">
              {YARBO_INCLUDED_PLATFORM_EQUIPMENT.map((item) => <li key={item}>{item}</li>)}
              <li>Snow Blower Gen 2 module</li>
            </ul>
            <p className="mt-5 text-sm text-slate-300">Already own a Core? <Link href="/equipment/yarbo" className="font-bold text-cyan-200 underline">Explore the standalone module</Link> instead of buying another complete system.</p>
          </section>
          <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8" aria-labelledby="winter-fit">
            <h2 id="winter-fit" className="text-2xl font-black">Will it work on my driveway?</h2>
            <p className="mt-4 leading-7 text-slate-700">Consider the driveway surface, grade, tight turns, and where snow can safely land. If you’re comparing setups, tell us about the areas you need to clear and the obstacles around them.</p>
            <p className="mt-4 text-sm text-slate-600">Hands-on service is regional and subject to availability at your address.</p>
            <Link href="/professional-installation" prefetch={false} className="mt-5 inline-block font-black text-emerald-800 underline">See regional setup and installation</Link>
          </section>
        </div>
      </div>
    </main>
  </div>;
}

