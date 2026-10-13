import Link from "next/link";
import { Suspense } from "react";
import { ItemPhoto } from "@/components/item-photo";
import { requireAdmin } from "@/lib/auth";
import { formatPrice } from "@/lib/format";
import type { Item } from "@/lib/types";

export default function AdminItemsPage() {
  return (
    <>
      <Link
        href="/admin/items/new"
        className="block w-full rounded-lg bg-amber-500 px-4 py-3 text-center text-lg font-bold text-white shadow-sm active:bg-amber-600"
      >
        + Add item
      </Link>
      <Suspense
        fallback={<div className="mt-4 h-48 animate-pulse rounded-xl bg-white" />}
      >
        <ItemList />
      </Suspense>
    </>
  );
}

async function ItemList() {
  const supabase = await requireAdmin();
  const { data } = await supabase
    .from("items")
    .select("*")
    .order("created_at", { ascending: true });
  const items = (data ?? []) as Item[];

  if (items.length === 0) {
    return (
      <p className="mt-4 rounded-xl bg-white p-6 text-center text-stone-500 shadow-sm">
        No items yet. Add your first one!
      </p>
    );
  }

  return (
    <ul className="mt-4 divide-y divide-stone-100 overflow-hidden rounded-xl bg-white shadow-sm">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={`/admin/items/${item.id}`}
            className="flex items-center gap-3 p-3 active:bg-stone-50"
          >
            <ItemPhoto
              src={item.photo_url}
              alt={item.name}
              className="w-14 shrink-0 rounded-lg text-xl"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{item.name}</p>
              <p className="text-sm text-stone-500">
                {formatPrice(item.price_cents)} ·{" "}
                {item.stock === 0 ? (
                  <span className="font-semibold text-red-600">Sold out</span>
                ) : (
                  `${item.stock} in stock`
                )}
              </p>
            </div>
            <span className="text-sm font-medium text-amber-700">Edit</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
