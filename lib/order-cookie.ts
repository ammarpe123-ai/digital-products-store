import { ORDER_ACCESS_COOKIE, ORDER_ACCESS_TTL_SECONDS } from '@/lib/constants';

export { ORDER_ACCESS_COOKIE, ORDER_ACCESS_TTL_SECONDS };

const ORDER_NUMBER_PATTERN = /^DP-[A-Z0-9]{6,16}$/;

export function serializeOrderAccess(orderNumber: string, accessToken: string): string {
  if (!ORDER_NUMBER_PATTERN.test(orderNumber)) {
    throw new Error('Invalid order number');
  }
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(accessToken)) {
    throw new Error('Invalid access token');
  }
  return `${orderNumber}.${accessToken}`;
}

export function parseOrderAccess(value: string | undefined): {
  orderNumber: string;
  accessToken: string;
} | null {
  if (!value) return null;
  const separator = value.indexOf('.');
  if (separator < 1) return null;
  const orderNumber = value.slice(0, separator);
  const accessToken = value.slice(separator + 1);
  if (!ORDER_NUMBER_PATTERN.test(orderNumber)) return null;
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(accessToken)) return null;
  return { orderNumber, accessToken };
}
