import type { Order } from '@/lib/types';

export type PaymentProviderId = 'mock-sandbox' | 'none';
export type PaymentProviderMode = 'sandbox' | 'live' | 'disabled';

export interface PaymentInitiation {
  providerId: PaymentProviderId;
  mode: PaymentProviderMode;
  demo: boolean;
  paymentUrl: string;
  reference: string;
}

export interface PaymentVerification {
  providerId: PaymentProviderId;
  demo: boolean;
  reference: string;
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
