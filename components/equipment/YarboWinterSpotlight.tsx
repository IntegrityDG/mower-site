import Link from "next/link";
import { YARBO_WINTER_PATH } from "@/lib/catalog/yarbo-winter-page";

export default function YarboWinterSpotlight() {
  return <aside className="mx-auto my-8 flex max-w-7xl flex-col gap-5 rounded-3xl border border-cyan-200 bg-gradient-to-r from-slate-950 to-cyan-950 p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8" aria-label="Yarbo winter spotlight">
    <div><p className="text-xs font-black uppercase tracking-[0.24em] text-cyan-300">Winter equipment spotlight</p>
      <h2 className="mt-2 text-2xl font-black sm:text-3xl">Yarbo Snow Blower Gen 2</h2>
      <p className="mt-2 text-slate-200">Compare complete Y40 and Y40P snow-clearing systems.</p>
    </div>
    <Link href={YARBO_WINTER_PATH} prefetch={false} className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl bg-cyan-200 px-5 py-3 font-black text-slate-950 hover:bg-white">Explore the snow package</Link>
  </aside>;
}

