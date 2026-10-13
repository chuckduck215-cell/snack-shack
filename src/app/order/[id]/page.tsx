import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ItemPhoto } from "@/components/item-photo";
import { formatPrice } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Item } from "@/lib/types";
import { OrderForm } from "./order-form";

export default function OrderPage({ params }: PageProps<"/order/[id]">) {
  return (
    <>
      <Link href="/" className="text-sm font-medium text-amber-700">
        ← Back to all items
      </Link>
      <Suspense
        fallback={<div className="mt-4 h-96 animate-pulse rounded-xl bg-white" />}
      >
        <OrderContent params={params} />
      </Suspense>
    </>
  );
}

async function OrderContent({ params }: Pick<PageProps<"/order/[id]">, "params">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: item } = await supabase
    .from("items")
    .select("*")
    .eq("id", id)
    .maybeSingle<Item>();

  if (!item) notFound();

  return (
    <div className="mt-4 overflow-hidden rounded-xl bg-white shadow-sm sm:flex">
      <ItemPhoto
        src={item.photo_url}
        alt={item.name}
        className="w-full sm:w-64 sm:shrink-0"
      />
      <div className="flex-1 p-4">
        <h1 className="text-2xl font-bold">{item.name}</h1>
        <p className="mt-1 text-lg font-bold text-amber-700">
          {formatPrice(item.price_cents)}
        </p>
        {item.stock === 0 ? (
          <p className="mt-4 rounded-lg bg-stone-100 p-4 text-center font-bold">
            Sold out
          </p>
        ) : (
          <>
            <p className="text-sm text-stone-500">{item.stock} left</p>
            <OrderForm
              itemId={item.id}
              priceCents={item.price_cents}
              maxQuantity={Math.min(item.stock, 10)}
            />
          </>
        )}
      </div>
    </div>
  );
}
