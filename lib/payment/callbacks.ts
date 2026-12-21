import type { PaymentProviderId, PaymentResult, PaymentVerification } from '@/lib/payment/types';
import type { PaymentAttemptRecord } from '@/lib/orders/payments';

/**
 * Context handed to a provider adapter's callback verifier. Everything here is
 * untrusted input from the network except `findAttempt`, which is a server-side
 * lookup used to bind the callback to a stored attempt.
 */
export interface PaymentCallbackContext {
  providerId: PaymentProviderId;
  headers: Headers;
  /** Raw request body. Never trusted until the adapter verifies it. */
  rawBody: string;
  /** Parsed JSON/form fields, provided for convenience only. */
  fields: Record<string, string>;
  findAttempt(input: { reference?: string; idempotencyKey?: string }): Promise<PaymentAttemptRecord | null>;
}

export interface PaymentCallbackVerifier {
  readonly providerId: PaymentProviderId;
  verify(input: PaymentCallbackContext): Promise<PaymentResult<PaymentVerification>>;
}

const verifiers = new Map<string, PaymentCallbackVerifier>();

/**
 * A real provider adapter registers itself here at import time. The registry
 * is intentionally empty in this repository: without a selected provider the
 * callback route fails closed with `PAYMENT_NOT_CONFIGURED`.
 */
export function registerPaymentCallbackVerifier(verifier: PaymentCallbackVerifier): void {
  verifiers.set(verifier.providerId, verifier);
}

export function getPaymentCallbackVerifier(providerId: string): PaymentCallbackVerifier | null {
  return verifiers.get(providerId) ?? null;
}

/** Test hook: restores the empty registry. */
export function resetPaymentCallbackVerifiers(): void {
  verifiers.clear();
}
