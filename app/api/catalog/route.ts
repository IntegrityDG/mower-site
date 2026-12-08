import { NextResponse } from "next/server";

import { resolveBonusOfferConfig } from "@/lib/checkout/bonus-offer";
import { loadPublicCatalog } from "@/lib/catalog/load-public-catalog";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const response = await loadPublicCatalog();

    const bonus = resolveBonusOfferConfig(process.env);
    return NextResponse.json({ ...response, checkoutBonus: { enabled: bonus.enabled, giftAvailable: bonus.enabled && Boolean(bonus.gift) } }, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "The equipment catalog is temporarily unavailable." },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
