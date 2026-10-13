"use client";

import { useFormStatus } from "react-dom";

export function DeleteButton({ name }: { name: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (!confirm(`Remove "${name}" from the shop? Past orders are kept.`)) {
          e.preventDefault();
        }
      }}
      className="w-full rounded-lg border border-red-300 px-4 py-3 font-semibold text-red-600 active:bg-red-50 disabled:opacity-60"
    >
      {pending ? "Removing…" : "Remove item"}
    </button>
  );
}
