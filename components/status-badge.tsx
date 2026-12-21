import { ORDER_STATUS_LABELS, ORDER_STATUS_TONES } from '@/lib/labels';
import type { OrderStatus } from '@/lib/types';

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`badge ${ORDER_STATUS_TONES[status]}`}>{ORDER_STATUS_LABELS[status]}</span>
  );
}
