export type Item = {
  id: string;
  name: string;
  price_cents: number;
  photo_url: string | null;
  stock: number;
  created_at: string;
};

export const ORDER_STATUSES = [
  "new",
  "getting_ready",
  "ready",
  "delivered",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type Order = {
  id: number;
  item_id: string | null;
  item_name: string;
  price_cents: number;
  quantity: number;
  customer_name: string;
  meet_spot: string;
  status: OrderStatus;
  created_at: string;
};
