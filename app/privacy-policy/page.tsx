import type { Metadata } from "next";
import Link from "next/link";
import { SITE_CONTACT } from "@/lib/site-contact";

export const metadata: Metadata = {
  title: "Privacy Policy | Integrity Distribution Systems",
  description: "How Integrity Distribution Systems handles personal information when you use our site, order equipment, or request service.",
  alternates: { canonical: "/privacy-policy" },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen border-t-8 border-emerald-900 bg-emerald-50/50 px-4 py-8 text-slate-700 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-3xl space-y-5 leading-relaxed">
        <header className="space-y-3">
          <Link href="/" className="text-sm font-bold text-emerald-800 underline underline-offset-4">
            Integrity Distribution Systems
          </Link>
          <h1 className="text-4xl font-black tracking-tight text-emerald-950 sm:text-5xl">Privacy Policy</h1>
          <p className="text-sm text-slate-600">Effective December 14, 2026</p>
          <p>This policy explains how Integrity Distribution Systems (“IDS,” “we,” or “us”) handles personal information on integrityautomowers.com and when you contact us, buy equipment, or request service through the site.</p>
        </header>
        <section className="space-y-3 rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6">
          <h2 className="text-xl font-extrabold tracking-tight text-emerald-950">1. Information we collect</h2>
          <p>For purchases, quotes and service, IDS collects the contact information and the quote, order or service details we need to help you. If you use our review or Dealer &amp; Tech Community features, we also receive the information you choose to submit there. Website analytics is described separately below.</p>
          <ul className="list-disc space-y-2 pl-5">
          <li><strong>Contact and order details:</strong> Your name, email, phone number, business name if supplied, billing and delivery addresses, products or services ordered, and payment and refund status.</li>
          <li><strong>Quotes, service, and support:</strong> Information you submit about a property, equipment, purchase or service history, including model or serial numbers, photos or other attachments you send, and your communications with us.</li>
          <li><strong>Dealer &amp; Tech Community:</strong> Application and account information, plus content you submit. Posts or profile details may be visible to other members depending on the feature and your settings.</li>
          <li><strong>Website activity:</strong> Technical information used to operate, protect and measure the site, such as device and browser details, IP address, page activity and error information.</li>
          <li><strong>Reviews and referrals:</strong> Details you submit with a review. If a buyer names a referrer, we receive the referrer’s name and email to verify the referral and handle any qualifying reward.</li>
          </ul>
        </section>
        <section className="space-y-3 rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6">
          <h2 className="text-xl font-extrabold tracking-tight text-emerald-950">2. How we use your information</h2>
          <p>We use it to answer inquiries, prepare quotes, process payments and orders, arrange shipping, installation and service, handle returns and warranty requests, administer accounts and the dealer community, and send order and service updates. We also use relevant information to maintain and improve the site, prevent fraud, keep business records, and comply with legal obligations.</p>
          <p>If you submit a review on our site and authorize us to publish it, we may display your first name and last initial, state, the product or service you reviewed, and your review and ratings. We don’t display your email address with your review. The form separately asks for permission to contact you privately about the review.</p>
        </section>
        <section className="space-y-3 rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6">
          <h2 className="text-xl font-extrabold tracking-tight text-emerald-950">3. Who receives information</h2>
          <p>We share information needed for the task with providers that host and operate the site, process payments, deliver messages, fulfill and ship orders, or help with authorized service and warranty work. For example, a manufacturer or distributor shipping an order directly to you may receive the order and delivery details it needs. If you choose a financing option, the provider’s privacy policy governs information you submit to it.</p>
          <p>Stripe processes our online payments. Full card or bank details you enter directly in Stripe Checkout are handled by Stripe and are not stored by IDS. Stripe may save a payment method for recurring charges you authorize or when you choose to save it for future use. IDS receives the order details and payment status we need to fulfill orders, handle refunds and keep our records. See <a className="break-words font-semibold text-emerald-800 underline underline-offset-4" href="https://stripe.com/privacy">Stripe’s Privacy Policy</a>.</p>
          <p>Other companies may collect information directly from you when you use their services. We don’t control what they collect for their own purposes or what you choose to share or allow with them. Their own privacy policies and settings apply to that collection. This IDS policy still applies to the information we collect or share.</p>
          <p>We may also disclose information when required by law, to protect the site or our customers, or to respond to suspected fraud or security incidents.</p>
        </section>
        <section className="space-y-3 rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6">
          <h2 className="text-xl font-extrabold tracking-tight text-emerald-950">4. Cookies and website analytics</h2>
          <p>We use cookies or similar technologies to keep the site and account features working. We use website analytics to understand how people use the site and improve it. Our Vercel Web Analytics configuration removes query strings and fragments from page addresses before sending page-view data.</p>
          <p>You can block or delete cookies in your browser settings. Some site features may not work if necessary cookies are blocked. Third-party settings and privacy policies may apply when you visit or use an external service.</p>
        </section>
        <section className="space-y-3 rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6">
          <h2 className="text-xl font-extrabold tracking-tight text-emerald-950">5. Google Customer Reviews</h2>
          <p>Where Google Customer Reviews is enabled on an IDS order-confirmation page, Google may receive your order ID, the email address you used for the order, your delivery country, and the estimated delivery date when the prompt loads, even if you decline the survey. If you opt in, Google may email you a survey after the estimated delivery date. Taking the survey is optional and does not affect your order, warranty, or service.</p>
          <p>Third parties, including Google, may place or read cookies in your browser or use web beacons or similar technologies in connection with Google Customer Reviews. Use your browser settings to manage or delete cookies. See <a className="break-words font-semibold text-emerald-800 underline underline-offset-4" href="https://policies.google.com/privacy">Google’s Privacy Policy</a> and <a className="break-words font-semibold text-emerald-800 underline underline-offset-4" href="https://policies.google.com/technologies/cookies">how Google uses cookies</a>.</p>
        </section>
        <section className="space-y-3 rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6">
          <h2 className="text-xl font-extrabold tracking-tight text-emerald-950">6. Retention, security, and your choices</h2>
          <p>We keep information as needed to fulfill orders, support customers, manage accounts, and meet recordkeeping, tax, fraud-prevention and legal obligations. We use safeguards intended to protect the information we hold, but no online system is completely secure.</p>
          <p>You can contact us to request access to, correction of, or deletion of your information, or to raise a privacy concern. We may need to verify your identity and retain certain records as permitted or required by law. If you receive marketing email from us, you can use its unsubscribe link where provided or email us to opt out. We may still send messages about your orders or services.</p>
        </section>
        <section className="space-y-3 rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6">
          <h2 className="text-xl font-extrabold tracking-tight text-emerald-950">7. Children, updates, and contact</h2>
          <p>Our website is for customers and professionals. It is not directed to children under 13. If you believe a child under 13 provided us personal information, please contact us. We’ll post changes to this policy on this page.</p>
          <p><strong>Privacy questions or requests:</strong> <a className="break-words font-semibold text-emerald-800 underline underline-offset-4" href={SITE_CONTACT.email.href}>{SITE_CONTACT.email.display}</a></p>
        </section>
      </div>
    </main>
  );
}
