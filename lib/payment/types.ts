import type { Currency, Order } from '@/lib/types';

/** Provider identifiers are open-ended: a real adapter brings its own id. */
export type PaymentProviderId = string;
export type PaymentProviderMode = 'sandbox' | 'live' | 'disabled';

export interface PaymentInitiation {
  providerId: PaymentProviderId;
  mode: PaymentProviderMode;
  demo: boolean;
  paymentUrl: string;
  reference: string;
}

/**
 * The amount and currency are part of every verification result so the
 * settlement step can compare them with the stored attempt and order total.
 */
export interface PaymentVerification {
  providerId: PaymentProviderId;
  demo: boolean;
  reference: string;
  amountToman: number;
  currency: Currency;
  verifiedAt: string;
}

export type PaymentErrorCode = 'PAYMENT_NOT_CONFIGURED' | 'PAYMENT_FAILED';

export type PaymentResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: PaymentErrorCode; message: string };

export interface PaymentProvider {
  readonly id: PaymentProviderId;
  readonly mode: PaymentProviderMode;
  readonly demo: boolean;
  initiate(input: { order: Order; accessToken: string }): Promise<PaymentResult<PaymentInitiation>>;
  verify(input: { order: Order; accessToken: string }): Promise<PaymentResult<PaymentVerification>>;
}
