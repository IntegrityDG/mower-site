export const CHECKOUT_PAYMENT_METHODS = {
  card: "card",
  ach: "ach_debit",
} as const;

export type CheckoutPaymentMethod = keyof typeof CHECKOUT_PAYMENT_METHODS;

export const paymentMethodLabels: Record<CheckoutPaymentMethod, string> = {
  card: "Card Payment",
  ach: "ACH Bank Payment",
};

function normalizeCents(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

export function formatPaymentCents(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(normalizeCents(value) / 100);
}

export function checkoutPaymentMethodValue(method: CheckoutPaymentMethod) {
  return CHECKOUT_PAYMENT_METHODS[method];
}

export function paymentMethodCheckoutPayload(method: CheckoutPaymentMethod) {
  return {
    paymentMethod: checkoutPaymentMethodValue(method),
  };
}
