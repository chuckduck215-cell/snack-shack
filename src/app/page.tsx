import Link from "next/link";
import { Suspense } from "react";
import { ItemPhoto } from "@/components/item-photo";
import { formatPrice } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Item } from "@/lib/types";

export default function HomePage() {
  return (
    <>
      <h1 className="text-2xl font-bold">What&apos;s for sale</h1>
      <p className="mt-1 text-stone-600">
        Tap something to pre-order it. We&apos;ll meet you at school.
      </p>
      <Suspense fallback={<ItemGridSkeleton />}>
        <ItemGrid />
      </Suspense>
    </>
  );
}

async function ItemGrid() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    return (
      <p className="mt-6 rounded-lg bg-red-50 p-4 text-red-700">
        Couldn&apos;t load items. Please refresh the page.
      </p>
    );
  }

  const items = (data as Item[]).toSorted(
    (a, b) => Number(a.stock === 0) - Number(b.stock === 0),
  );

  if (items.length === 0) {
    return (
      <p className="mt-6 rounded-lg bg-white p-6 text-center text-stone-500 shadow-sm">
        Nothing for sale right now. Check back soon!
      </p>
    );
  }

  return (
    <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {items.map((item) => (
        <li key={item.id}>
          <ItemCard item={item} />
        </li>
      ))}
    </ul>
  );
}

function ItemCard({ item }: { item: Item }) {
  const soldOut = item.stock === 0;

  const body = (
    <>
      <div className="relative">
        <ItemPhoto
          src={item.photo_url}
          alt={item.name}
          className={`w-full ${soldOut ? "opacity-40 grayscale" : ""}`}
        />
        {soldOut && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="rounded-full bg-stone-900 px-3 py-1 text-sm font-bold text-white">
              Sold out
            </span>
          </span>
        )}
      </div>
      <div className="p-3">
        <h2 className="font-semibold leading-tight">{item.name}</h2>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <span className="font-bold text-amber-700">
            {formatPrice(item.price_cents)}
          </span>
          {!soldOut && (
            <span className="text-xs text-stone-500">{item.stock} left</span>
          )}
        </div>
      </div>
    </>
  );

  if (soldOut) {
    return (
      <div className="overflow-hidden rounded-xl bg-white shadow-sm">{body}</div>
    );
  }

  return (
    <Link
      href={`/order/${item.id}`}
      className="block overflow-hidden rounded-xl bg-white shadow-sm transition active:scale-[0.98] hover:shadow-md"
    >
      {body}
    </Link>
  );
}

function ItemGridSkeleton() {
  return (
    <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="overflow-hidden rounded-xl bg-white shadow-sm">
          <div className="aspect-square animate-pulse bg-stone-200" />
          <div className="space-y-2 p-3">
            <div className="h-4 w-3/4 animate-pulse rounded bg-stone-200" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-stone-200" />
          </div>
        </li>
      ))}
    </ul>
  );
}
