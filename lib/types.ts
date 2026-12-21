export type CategoryId = 'templates' | 'ebooks' | 'presets' | 'design-assets';

/** Iranian Toman. Every stored amount is an integer in this currency. */
export type Currency = 'IRT';

export interface Category {
  id: CategoryId;
  name: string;
  description: string;
}

export interface ProductPreview {
  from: string;
  to: string;
  motif: 'grid' | 'waves' | 'dots' | 'diagonal';
  label: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  summary: string;
  description: string[];
  categoryId: CategoryId;
  priceToman: number;
  includes: string[];
  license: string;
  fileFormat: string;
  version: string;
  preview: ProductPreview;
  demo: boolean;
}

export interface PublicProduct extends Product {
  active: boolean;
}

export interface CartLine {
  productId: string;
  quantity: number;
}

export interface Customer {
  fullName: string;
  email: string;
  phone?: string;
  note?: string;
}

export interface OrderItem {
  productId: string;
  slug: string;
  name: string;
  unitPriceToman: number;
  quantity: number;
  lineTotalToman: number;
}

export type OrderStatus =
  | 'awaiting_payment'
  | 'demo_paid'
  | 'paid'
  | 'fulfilled'
  | 'cancelled';

export interface OrderPayment {
  providerId: string;
  demo: boolean;
  status: 'none' | 'demo_succeeded' | 'verified';
  reference?: string;
  paidAt?: string;
}

export interface Order {
  /** Internal database id. Never serialized to clients. */
  id: string;
  orderNumber: string;
  items: OrderItem[];
  subtotalToman: number;
  totalToman: number;
  customer: Customer;
  status: OrderStatus;
  payment: OrderPayment;
  demo: boolean;
  accessTokenHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: 'admin' | 'system' | 'provider';
  action: string;
  target: string;
  detail?: string;
}
