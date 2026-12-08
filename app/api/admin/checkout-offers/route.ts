import { CheckoutOfferSettingsConflict, readCheckoutOfferSettings, saveCheckoutOfferSettings } from "@/lib/checkout/bonus-offer-settings-server";
import { validateCheckoutOfferSettings } from "@/lib/checkout/bonus-offer-settings";
import { readLimitedCheckoutBody } from "@/lib/checkout/request-schema";
import { isReviewAdmin } from "@/lib/reviews/admin-auth";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET() {
  if (!(await isReviewAdmin())) return json({error:"Unauthorized"},401);
  try { return json({settings:await readCheckoutOfferSettings()}); }
  catch { return json({error:"Checkout offers are unavailable."},503); }
}
export async function PUT(request: Request) {
  if (!(await isReviewAdmin())) return json({error:"Unauthorized"},401);
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return json({error:"Invalid request."},400);
  const body = await readLimitedCheckoutBody(request).catch(() => null);
  if (body === null) return json({error:"Invalid request."},400);
  let settings;
  try { settings = validateCheckoutOfferSettings(JSON.parse(body)); }
  catch (error) { return json({error:error instanceof SyntaxError ? "Invalid request." : (error as Error).message},400); }
  try { return json({settings:await saveCheckoutOfferSettings(settings)}); }
  catch (error) {
    return error instanceof CheckoutOfferSettingsConflict ? json({error:error.message},409) : json({error:"Unable to save checkout offers."},500);
  }
}
