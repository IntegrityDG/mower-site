import YarboCoreInclusions from "@/components/equipment/YarboCoreInclusions";
import YarboPriceDisplay from "@/components/equipment/YarboPriceDisplay";
import PreorderNotice from "@/components/equipment/PreorderNotice";
import YarboCorePrice from "@/components/equipment/YarboCorePrice";
import CoreAvailabilityBadge from "@/components/equipment/CoreAvailabilityBadge";
import { selectedYarboCore, yarboCorePrice } from "@/lib/catalog/yarbo-core";
import EverydayPriceDisplay from "@/components/equipment/EverydayPriceDisplay";
import { formatCents, priceLabel } from "@/lib/catalog/pricing";
import { packageComponentKey, packageComponentName } from "@/lib/catalog/package-components";
import { resolveBuildSelection } from "@/lib/catalog/selection";
import type { CatalogProduct, ProductBuildSelection } from "@/lib/catalog/types";
import {
  YARBO_CORE_ABSENT_NOTICE,
  yarboOrderIncludesCore,
  isYarboProduct,
  yarboOptionDisplayName,
  yarboPackageDisplayName,
} from "@/lib/catalog/yarbo";
import type { CustomerInformationValues } from "@/lib/products/types";
import type { CheckoutSubmissionKind } from "@/lib/checkout/handoff";
import CheckoutBonusChoice from "./CheckoutBonusChoice";
import { bonusDiscountLabel, type BonusOfferChoice } from "@/lib/checkout/bonus-offer";
import { calculateAchDiscount, formatPaymentCents } from "@/lib/checkout/payment-methods";
import type { MachineOptionalServices } from "@/lib/checkout/types";
import { EMPTY_OPTIONAL_SERVICES } from "@/lib/checkout/optional-services";

type SubmitStatus = "idle" | "submitting" | "success" | "error";

type PurchaseSummaryProps = {
  optionalServices?: MachineOptionalServices;
  checkoutBonus?: { choice: BonusOfferChoice | undefined; discountCents: number; giftAvailable: boolean; description: string; onChange: (choice: BonusOfferChoice | undefined) => void };
  selectedProduct: CatalogProduct;
  buildSelection: ProductBuildSelection;
  purchaseMethodLabel: string;
  customerInformation: CustomerInformationValues;
  submitStatus: SubmitStatus;
  submitError: string;
  submissionKind: CheckoutSubmissionKind;
  onSubmit: () => void;
};

function summaryValue(value: string) {
  return value.trim() || "Not provided";
}

function optionLinePrice(
  option: CatalogProduct["ungroupedOptions"][number],
  quantity: number
) {
  if (option.currentPriceCents === null) return priceLabel(option);
  return formatCents(option.currentPriceCents * quantity);
}

export default function PurchaseSummary({
  optionalServices = EMPTY_OPTIONAL_SERVICES,
  checkoutBonus,
  selectedProduct,
  buildSelection,
  purchaseMethodLabel,
  customerInformation,
  submitStatus,
  submitError,
  submissionKind,
  onSubmit,
}: PurchaseSummaryProps) {
  const build = resolveBuildSelection(selectedProduct, buildSelection);
  const configuredTotalCents = build.equipmentTotalCents;
  const hasUnpricedItems = build.hasUnpricedEquipment;
  const selectedProductIsYarbo = isYarboProduct(selectedProduct);
  const isQuote = submissionKind === "quote";
  const isAch = submissionKind === "ach_debit";
  const cashOffer = checkoutBonus?.choice === "discount" ? checkoutBonus.discountCents : 0;
  const netConfiguredTotal = configuredTotalCents - cashOffer;
  const achDisplay = calculateAchDiscount(netConfiguredTotal);
  const supportCents = optionalServices.remoteSupport && !isQuote ? 10000 : 0;
  const heading = isQuote ? "Review and submit your equipment request." : "Review and Pay";
  const intro =
    submissionKind === "card"
      ? "Review your configuration, then continue to Stripe's secure checkout to complete card payment."
      : submissionKind === "ach_debit"
        ? "Review your configuration, then continue to Stripe to authorize ACH payment. Your order remains pending until the funds clear."
        : "Nothing is charged through this form. IDS will review availability, shipping and final pricing before preparing the order.";
  const buttonLabel =
    submissionKind === "card"
      ? "Continue to Secure Payment"
      : submissionKind === "ach_debit"
        ? "Continue with ACH"
        : "Submit Complete Purchase Request";

  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-[0.25em] text-emerald-700">
        {isQuote ? "Request Summary" : "Order Summary"}
      </p>

      <h3 className="mt-3 text-2xl font-black tracking-tight text-slate-950 md:text-3xl">
        {heading}
      </h3>

      <p className="mt-4 max-w-4xl leading-7 text-slate-600">
        {intro}
      </p>

      <PreorderNotice core={selectedYarboCore(selectedProduct, buildSelection.variantId)} />

      {selectedProductIsYarbo ? (
        <YarboSummaryGrid
          selectedProduct={selectedProduct}
          build={build}
          purchaseMethodLabel={purchaseMethodLabel}
          customerInformation={customerInformation}
        />
      ) : (
        <StandardSummaryGrid
          selectedProduct={selectedProduct}
          build={build}
          purchaseMethodLabel={purchaseMethodLabel}
          customerInformation={customerInformation}
        />
      )}

      {!selectedProductIsYarbo && yarboOrderIncludesCore(selectedProduct, buildSelection) && <YarboCoreInclusions items={build.packageIncludedItems} />}

      <section className="mt-6 space-y-2 rounded-2xl border bg-white p-5"><h4 className="text-xl font-bold">Optional Services</h4><p>Install: {optionalServices.install ? "$0 at checkout — requested under separate terms" : "Not selected"}</p><p>Setup: {optionalServices.setup ? "$0 at checkout — requested under separate terms" : "Not selected"}</p><p>Remote Support: {optionalServices.remoteSupport ? "$100 at checkout; $100/month after the first paid month" : "Not selected"}</p>{optionalServices.remoteSupport && <p className="text-sm">Activates 10 days after payment confirmation. The equipment bank discount does not reduce the $100 subscription charge.</p>}</section>
      {checkoutBonus && <CheckoutBonusChoice {...checkoutBonus} disabled={submitStatus === "submitting"} />}
      <section className="mt-6 rounded-[2rem] bg-slate-950 p-6 text-white md:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="w-full">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-400">
              {isAch ? "ACH Estimate Before Tax" : "Configured Price Estimate"}
            </p>

            {cashOffer > 0 && <div className="mt-3 flex max-w-xl justify-between gap-6 text-sm font-bold"><span>{bonusDiscountLabel(cashOffer)}</span><span>-{formatPaymentCents(cashOffer)}</span></div>}
            {isAch ? (
              <div className="mt-3 max-w-xl space-y-3">
                <div className="flex items-center justify-between gap-6 text-sm font-semibold text-slate-300">
                  <span>{cashOffer ? "Price after offer" : "Configured price"}</span>
                  <span>{achDisplay.formattedRegularCardTotal}</span>
                </div>

                <div className="flex items-center justify-between gap-6 text-sm font-bold text-emerald-400">
                  <span>{achDisplay.discountRateLabel} ACH discount</span>
                  <span>-{achDisplay.formattedSavings}</span>
                </div>

                <div className="border-t border-slate-700 pt-3">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                    Discounted ACH subtotal
                  </p>
                  <p className="mt-1 text-4xl font-black text-emerald-400">
                    {cashOffer ? formatPaymentCents(achDisplay.discountedAchTotalCents + supportCents) : formatCents(achDisplay.discountedAchTotalCents + supportCents)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-4xl font-black">
                {cashOffer ? formatPaymentCents(netConfiguredTotal + supportCents) : formatCents(configuredTotalCents + supportCents)}
                {hasUnpricedItems ? " + items requiring a quote" : ""}
              </p>
            )}

            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">
              {isQuote
                ? "Taxes, shipping, site-specific labor, and quote-required items are not included until IDS reviews the request."
                : "This estimate is before sales tax. Check the final total and any applicable tax on the secure payment page before paying."}
            </p>
          </div>
        </div>
      </section>

      {isQuote && submitStatus === "success" ? (
        <div className="mt-6 rounded-2xl border border-emerald-300 bg-emerald-50 p-6 text-emerald-950">
          <p className="text-xl font-black">Request submitted successfully.</p>
          <p className="mt-2 leading-7">
            IDS received the complete machine, package, module, payment, and
            contact selection.
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={onSubmit}
          disabled={submitStatus === "submitting"}
          className="mt-8 w-full rounded-2xl bg-emerald-600 px-5 py-5 text-lg font-black text-white shadow-xl transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          {submitStatus === "submitting" ? "Processing..." : buttonLabel}
        </button>
      )}

      {submitStatus === "error" && (
        <div className="mt-4 rounded-2xl border border-red-300 bg-red-50 px-5 py-4 text-sm font-semibold leading-6 text-red-900">
          {submitError || "The request could not be submitted. Please try again."}
        </div>
      )}
    </div>
  );
}

function YarboSummaryGrid({
  selectedProduct,
  build,
  purchaseMethodLabel,
  customerInformation,
}: {
  selectedProduct: CatalogProduct;
  build: ReturnType<typeof resolveBuildSelection>;
  purchaseMethodLabel: string;
  customerInformation: CustomerInformationValues;
}) {
  const selectedPackage = build.selectedPackage;
  const core = build.selectedVariant;
  const modulesWithoutCore =
    build.isYarboIndividualEquipment &&
    !build.yarboCoreSelected &&
    build.selectedOptions.length > 0;

  return (
    <div className="mt-7 grid gap-5 lg:grid-cols-2">
      <section className="rounded-[2rem] border border-slate-300 bg-slate-50 p-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
          Request Type
        </p>
        <p className="mt-2 text-2xl font-black text-slate-950">
          {selectedPackage ? "Complete Yarbo System" : "Individual Yarbo Equipment"}
        </p>
        <p className="mt-2 leading-7 text-slate-600">
          {selectedPackage
            ? "Package price is used as the complete system price."
            : "Standalone line-item pricing is used for each selected item."}
        </p>
      </section>

      {selectedPackage ? (
        <section className="rounded-[2rem] border border-slate-300 bg-slate-50 p-6">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
            Complete System
          </p>
          <p className="mt-2 text-2xl font-black text-slate-950">
            {yarboPackageDisplayName(selectedPackage)}
          </p>
          {core ? <div className="mt-2"><p className="mb-2 font-black">{core.name}</p><CoreAvailabilityBadge core={core} /><YarboCorePrice core={core} price={yarboCorePrice(selectedProduct, core, selectedPackage)} /></div> :
            <YarboPriceDisplay item={selectedPackage} className="mt-2" priceClassName="text-xl font-black text-emerald-700" />}
          <p className="mt-3 text-sm font-semibold leading-6 text-slate-600">
            No separate Core charge and no separate package-item module charges.
          </p>
        </section>
      ) : (
        <section className="rounded-[2rem] border border-slate-300 bg-slate-50 p-6">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
            Individual Equipment Lines
          </p>
          <div className="mt-3 space-y-4">
            {build.yarboCoreSelected && (
              <div className="border-b border-slate-200 pb-3">
                <div className="flex items-start justify-between gap-4">
                  <p className="font-black text-slate-950">{core?.name ?? selectedProduct.name}</p>
                  {core ? <div><CoreAvailabilityBadge core={core} /><YarboCorePrice core={core} price={yarboCorePrice(selectedProduct, core)} /></div> :
                    <YarboPriceDisplay item={selectedProduct} priceClassName="font-black text-emerald-700" />}
                </div>
              </div>
            )}

            {build.selectedOptions.map(({ option, quantity }) => (
              <div
                key={option.id}
                className="border-b border-slate-200 pb-3 last:border-0 last:pb-0"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-black text-slate-950">
                      {yarboOptionDisplayName(option)}
                      {quantity > 1 ? ` x ${quantity}` : ""}
                    </p>
                    <p className="mt-1 text-sm font-bold text-amber-800">
                      Module only — requires a Yarbo Core to operate.
                    </p>
                  </div>
                  <YarboPriceDisplay
                    item={option}
                    priceClassName="font-black text-emerald-700"
                  />
                </div>
              </div>
            ))}

            {!build.yarboCoreSelected && build.selectedOptions.length === 0 && (
              <p className="text-lg font-black text-slate-950">
                No individual equipment selected
              </p>
            )}
          </div>
        </section>
      )}

      {(selectedPackage || build.yarboCoreSelected) && <YarboCoreInclusions items={build.packageIncludedItems} />}

      {modulesWithoutCore && (
        <section className="rounded-[2rem] border border-amber-200 bg-amber-50 p-6">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-800">
            Core Required
          </p>
          <p className="mt-2 text-sm font-bold leading-6 text-amber-950">
            {YARBO_CORE_ABSENT_NOTICE}
          </p>
        </section>
      )}

      <PurchaseAndCustomerSummary
        purchaseMethodLabel={purchaseMethodLabel}
        customerInformation={customerInformation}
      />
    </div>
  );
}

function StandardSummaryGrid({
  selectedProduct,
  build,
  purchaseMethodLabel,
  customerInformation,
}: {
  selectedProduct: CatalogProduct;
  build: ReturnType<typeof resolveBuildSelection>;
  purchaseMethodLabel: string;
  customerInformation: CustomerInformationValues;
}) {
  return (
    <div className="mt-7 grid gap-5 lg:grid-cols-2">
      <section className="rounded-[2rem] border border-slate-300 bg-slate-50 p-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
          Machine
        </p>
        <p className="mt-2 text-2xl font-black text-slate-950">
          {selectedProduct.name}
        </p>
        <p className="mt-2 leading-7 text-slate-600">
          {selectedProduct.homepageSummary}
        </p>
      </section>

      <section className="rounded-[2rem] border border-slate-300 bg-slate-50 p-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
          Main Configuration
        </p>
        <p className="mt-2 text-2xl font-black text-slate-950">
          {build.selectedPackage?.name ??
            build.selectedVariant?.name ??
            selectedProduct.name}
        </p>
        {selectedProduct.slug === "lymow-one-plus" &&
        build.selectedVariant ? (
          <EverydayPriceDisplay
            item={build.selectedPackage ?? build.selectedVariant}
            comparisonLabel="Lymow Everyday Price"
            className="mt-2"
            priceClassName="text-xl font-black text-emerald-700"
          />
        ) : (
          <p className="mt-2 text-xl font-black text-emerald-700">
            {build.selectedPackage
              ? priceLabel(build.selectedPackage)
              : build.selectedVariant
                ? priceLabel(build.selectedVariant)
                : priceLabel(selectedProduct)}
          </p>
        )}
      </section>

      {build.packageIncludedItems.length > 0 && (
        <section className="rounded-[2rem] border border-emerald-200 bg-emerald-50 p-6">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
            Included in Package
          </p>
          <div className="mt-3 space-y-2 text-sm font-semibold leading-6 text-slate-700">
            {!build.selectedPackage?.adminManaged && <p>Base machine/core</p>}
            {build.packageIncludedItems.map((item) => (
              <p key={packageComponentKey(item)}>
                {packageComponentName(item)}
                {item.quantity > 1 ? ` x ${item.quantity}` : ""}
              </p>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-[2rem] border border-slate-300 bg-slate-50 p-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
          Added Modules and Accessories
        </p>
        {build.selectedOptions.length > 0 ? (
          <div className="mt-3 space-y-4">
            {build.selectedOptions.map(({ option, quantity }) => (
              <div
                key={option.id}
                className="border-b border-slate-200 pb-3 last:border-0 last:pb-0"
              >
                <div className="flex items-start justify-between gap-4">
                  <p className="font-black text-slate-950">
                    {option.name}
                    {quantity > 1 ? ` x ${quantity}` : ""}
                  </p>
                  <p className="font-black text-emerald-700">
                    {optionLinePrice(option, quantity)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-lg font-black text-slate-950">
            No additional modules or accessories selected
          </p>
        )}
      </section>

      <PurchaseAndCustomerSummary
        purchaseMethodLabel={purchaseMethodLabel}
        customerInformation={customerInformation}
      />
    </div>
  );
}

function PurchaseAndCustomerSummary({
  purchaseMethodLabel,
  customerInformation,
}: {
  purchaseMethodLabel: string;
  customerInformation: CustomerInformationValues;
}) {
  return (
    <>
      <section className="rounded-[2rem] border border-slate-300 bg-slate-50 p-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
          Purchase Preference
        </p>
        <p className="mt-2 text-xl font-black text-slate-950">
          {purchaseMethodLabel}
        </p>
      </section>

      <section className="rounded-[2rem] border border-slate-300 bg-slate-50 p-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
          Customer Contact
        </p>
        <div className="mt-3 space-y-2 text-sm leading-6 text-slate-700">
          <p>
            <span className="font-bold text-slate-950">Name:</span>{" "}
            {summaryValue(customerInformation.fullName)}
          </p>
          <p>
            <span className="font-bold text-slate-950">Email:</span>{" "}
            {summaryValue(customerInformation.email)}
          </p>
          <p>
            <span className="font-bold text-slate-950">Phone:</span>{" "}
            {summaryValue(customerInformation.phone)}
          </p>
          <p>
            <span className="font-bold text-slate-950">Address:</span>{" "}
            {summaryValue(customerInformation.shippingAddress)}
          </p>
          <p>
            <span className="font-bold text-slate-950">ZIP:</span>{" "}
            {summaryValue(customerInformation.shippingZip)}
          </p>
          <p>
            <span className="font-bold text-slate-950">Delivery location:</span>{" "}
            {summaryValue(customerInformation.shippingRegion)},{" "}
            {summaryValue(customerInformation.shippingState)}
          </p>
          {(customerInformation.referrerName.trim() || customerInformation.referrerEmail.trim()) && (
            <p>
              <span className="font-bold text-slate-950">Referred by:</span>{" "}
              {summaryValue(customerInformation.referrerName)} ({summaryValue(customerInformation.referrerEmail)})
            </p>
          )}
        </div>
      </section>
    </>
  );
}
