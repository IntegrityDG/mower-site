import ServiceShell from "@/components/service/ServiceShell";
import BreadcrumbJsonLd, { HOME_BREADCRUMB, SERVICES_BREADCRUMB } from "@/components/seo/BreadcrumbJsonLd";
import ServiceJsonLd from "@/components/seo/ServiceJsonLd";
import { ServiceTerms } from "@/components/service/ServiceTerms";
import { ServiceIntake } from "@/components/service/CustomerIntake";
import { readPublicServiceAvailability } from "@/lib/service/availability";
import { publicServicePricing } from "@/lib/service/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Robot Mower Service, Repair & Maintenance | IDS", description: "Request IDS robot mower service for supported equipment. Physical service and repair are regional only; review remote assistance eligibility and current rates.", alternates: { canonical: "/service" } };

export default async function ServicePage() {
  const [pricing, availability] = await Promise.all([
    publicServicePricing(),
    readPublicServiceAvailability(),
  ]);
  return (
    <ServiceShell title="Robot Mower Service & Repair">
      <BreadcrumbJsonLd items={[HOME_BREADCRUMB, SERVICES_BREADCRUMB, { name: "Service", path: "/service" }]} />
      <ServiceJsonLd path="/service" />
      <section className="rounded-2xl bg-white p-5 sm:p-8">
        <h2 className="mb-4 text-2xl font-black">Remote and On-Site Service</h2>
        <p className="mb-5 leading-7">
          Physical service and repair, including on-site work and shop drop-off,
          are available only within the IDS regional service area. Remote
          assistance is our only nationwide service, subject to eligibility and
          current availability. Equipment shipping to the lower 48 does not include
          nationwide in-person services.
        </p>
        <ServiceTerms pricing={pricing} />
      </section>
      <section className="mx-auto max-w-3xl rounded-2xl border bg-white p-5 sm:p-8">
        <h2 className="mb-4 text-2xl font-black">Request Service</h2>
        <p className="mb-5 leading-7">
          Begin with the warranty question. This request does not charge a card
          or book a paid appointment. Warranty Yes/Unsure intake remains
          available when paid On-Site Service is unavailable.
        </p>
        <ServiceIntake
          availability={{
            remote: {
              available: availability.paid_remote_service.available,
              message: availability.paid_remote_service.public_message,
            },
            onsite: {
              available: availability.onsite_service.available,
              message: availability.onsite_service.public_message,
            },
          }}
        />
      </section>
    </ServiceShell>
  );
}
