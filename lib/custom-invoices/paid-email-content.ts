export type PaidInvoiceEmailAudience = "owner" | "customer";
export type PaidInvoiceEmailContext = {
  invoiceNumber: string;
  amountCents: number;
  requestKind: string;
};

export function paidInvoiceEmailMessage(audience: PaidInvoiceEmailAudience, context: PaidInvoiceEmailContext) {
  const { invoiceNumber } = context;
  const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(context.amountCents / 100);
  const label = context.requestKind === "deposit" ? "deposit" : "payment";
  if (audience === "owner") return {
    subject: `IDS: Custom invoice ${label} received | ${invoiceNumber}`,
    text: `Stripe confirmed a ${amount} ${label} for custom invoice ${invoiceNumber}. The payment has been recorded in IDS. You can review it under Custom Invoices in the IDS admin.`,
  };
  return {
    subject: `Payment received for your IDS invoice ${invoiceNumber}`,
    text: `Thank you for choosing Integrity Distribution Systems. We received your ${amount} ${label} for invoice ${invoiceNumber}. If you have any questions, just reply to this email.\n\nIntegrity Distribution Systems`,
  };
}
