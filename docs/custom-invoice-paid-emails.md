# Custom invoice payment email rollout

This change sends a short owner alert and a separate customer thank-you for each newly confirmed **online Stripe payment** on an IDS custom invoice, including deposits and balance payments. It does not affect the original invoice email, ordinary checkout, Stripe receipt settings, or manual cash/check/wire entries. The two emails have independent delivery states. No historical invoice should be replayed.

1. Approve the wording and deployment, apply the additive paid-email migration, and ship the code with the feature still off.
2. Verify the existing invoice sender (`DEMO_FROM_EMAIL`), reply-to contact, and owner notification destination (`NOTIFY_EMAIL`) with the business configuration. Set the server-only `IDS_CUSTOM_INVOICE_PAID_EMAILS_START_AT` in production to the UTC activation time, not a date in the past. Leave it unset in preview. The Stripe event creation time **and** the recorded payment must be at or after this cutoff.
3. Verify the next real eligible payment through the admin payment record, the two independent outbox statuses, and the email provider logs. Do not charge a live card or trigger a historical event to verify.

The payment is committed before email is attempted. An email failure asks Stripe to retry the already-recorded webhook, not to charge again. A durable key per payment request and audience prevents repeating completed sends. While delivery is uncertain, the same provider key is reused for up to 20 hours from its first attempt; detections older than that are marked `needs_review` rather than retried automatically. For such a row, check the provider delivery log before any manual follow-up. Remove the activation variable to turn emails off without reverting invoice payment handling.
