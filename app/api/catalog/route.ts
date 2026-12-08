import { NextResponse } from "next/server";

import { publicCheckoutOfferSettings } from "@/lib/checkout/bonus-offer-settings";
import { readCheckoutOfferSettingsFailSafe } from "@/lib/checkout/bonus-offer-settings-server";
import { loadPublicCatalog } from "@/lib/catalog/load-public-catalog";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [response, settings] = await Promise.all([loadPublicCatalog(), readCheckoutOfferSettingsFailSafe()]);
    return NextResponse.json({ ...response, checkoutBonus: publicCheckoutOfferSettings(settings) }, {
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
