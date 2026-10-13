"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { placeOrder, type OrderFormState } from "@/app/actions";
import { inputClass, primaryButtonClass } from "@/components/styles";
import { formatPrice } from "@/lib/format";

// Next.js keeps recent pages alive; start with a fresh form on every visit
// (Back still restores what was typed).
export function OrderForm(props: Parameters<typeof OrderFormFields>[0]) {
  const { bfcacheId } = useRouter();
  return <OrderFormFields key={bfcacheId} {...props} />;
}

function OrderFormFields({
  itemId,
  priceCents,
  maxQuantity,
}: {
  itemId: string;
  priceCents: number;
  maxQuantity: number;
}) {
  const [state, formAction, pending] = useActionState<OrderFormState, FormData>(
    placeOrder,
    {},
  );
  const [quantity, setQuantity] = useState(1);

  return (
    <form action={formAction} className="mt-4 space-y-4">
      <input type="hidden" name="itemId" value={itemId} />

      <label className="block">
        <span className="font-medium">Your name</span>
        <input
          name="name"
          required
          maxLength={60}
          autoComplete="name"
          defaultValue={state.values?.name}
          placeholder="First and last name"
          className={inputClass}
        />
      </label>

      <label className="block">
        <span className="font-medium">Where &amp; when should we meet you?</span>
        <input
          name="meetSpot"
          required
          maxLength={120}
          defaultValue={state.values?.meetSpot}
          placeholder="e.g. Lunch, cafeteria · or 3rd period, Room 204"
          className={inputClass}
        />
      </label>

      <label className="block">
        <span className="font-medium">How many?</span>
        <select
          name="quantity"
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          className={inputClass}
        >
          {Array.from({ length: maxQuantity }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>

      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className={primaryButtonClass}
      >
        {pending
          ? "Placing order…"
          : `Pre-order · ${formatPrice(priceCents * quantity)}`}
      </button>
      <p className="text-center text-sm text-stone-500">
        Pay when you pick it up.
      </p>
    </form>
  );
}
