import type { OrderStatus } from "./types";

export function formatPrice(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  new: "New",
  getting_ready: "Getting ready",
  ready: "Ready",
  delivered: "Delivered",
};

export function formatTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: process.env.SCHOOL_TIMEZONE ?? "America/New_York",
  });
}
