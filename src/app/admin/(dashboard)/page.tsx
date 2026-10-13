import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { formatPrice, formatTime, STATUS_LABELS } from "@/lib/format";
import { ORDER_STATUSES, type Order } from "@/lib/types";
import { setOrderStatus } from "./actions";
import { AutoRefresh } from "./auto-refresh";

export default function OrdersPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<OrdersSkeleton />}>
      <Orders searchParams={searchParams} />
    </Suspense>
  );
}

async function Orders({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  const supabase = await requireAdmin();
  const showDone = (await searchParams).show === "done";

  let query = supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: !showDone })
    .limit(200);
  query = showDone
    ? query.eq("status", "delivered")
    : query.neq("status", "delivered");
  const { data, error } = await query;
  const orders = (data ?? []) as Order[];

  return (
    <>
      <AutoRefresh />
      <div className="flex gap-2">
        <FilterLink href="/admin" active={!showDone}>
          To do
        </FilterLink>
        <FilterLink href="/admin?show=done" active={showDone}>
          Delivered
        </FilterLink>
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-red-700">
          Couldn&apos;t load orders. Refresh to try again.
        </p>
      )}

      {orders.length === 0 ? (
        <p className="mt-6 rounded-xl bg-white p-6 text-center text-stone-500 shadow-sm">
          {showDone ? "No delivered orders yet." : "No orders to handle. Nice!"}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {orders.map((order) => (
            <li key={order.id}>
              <OrderCard order={order} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const statusColors: Record<Order["status"], string> = {
  new: "bg-blue-100 text-blue-800",
  getting_ready: "bg-amber-100 text-amber-800",
  ready: "bg-green-100 text-green-800",
  delivered: "bg-stone-200 text-stone-700",
};

function OrderCard({ order }: { order: Order }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm text-stone-500">
            #{order.id} · {formatTime(order.created_at)}
          </p>
          <p className="text-lg font-bold">{order.customer_name}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${statusColors[order.status]}`}
        >
          {STATUS_LABELS[order.status]}
        </span>
      </div>
      <p className="mt-2">
        {order.quantity} × {order.item_name}{" "}
        <span className="font-bold">
          · {formatPrice(order.price_cents * order.quantity)}
        </span>
      </p>
      <p className="mt-1 text-stone-700">
        <span className="font-medium">Meet:</span> {order.meet_spot}
      </p>

      <form action={setOrderStatus} className="mt-3 grid grid-cols-3 gap-2">
        <input type="hidden" name="id" value={order.id} />
        {ORDER_STATUSES.filter((s) => s !== "new").map((status) => (
          <button
            key={status}
            name="status"
            value={status}
            disabled={order.status === status}
            className="rounded-lg border border-stone-300 px-2 py-2.5 text-sm font-semibold active:bg-stone-100 disabled:border-amber-500 disabled:bg-amber-500 disabled:text-white"
          >
            {STATUS_LABELS[status]}
          </button>
        ))}
      </form>
    </div>
  );
}

function FilterLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
        active ? "bg-stone-900 text-white" : "bg-white text-stone-700 shadow-sm"
      }`}
    >
      {children}
    </Link>
  );
}

function OrdersSkeleton() {
  return (
    <div className="space-y-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-40 animate-pulse rounded-xl bg-white" />
      ))}
    </div>
  );
}
