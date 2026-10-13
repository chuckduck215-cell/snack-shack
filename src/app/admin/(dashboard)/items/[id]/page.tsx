import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import type { Item } from "@/lib/types";
import { deleteItem } from "../../actions";
import { ItemForm } from "../item-form";
import { DeleteButton } from "./delete-button";

export default function EditItemPage({ params }: PageProps<"/admin/items/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-white" />}>
      <EditItem params={params} />
    </Suspense>
  );
}

async function EditItem({
  params,
}: Pick<PageProps<"/admin/items/[id]">, "params">) {
  const supabase = await requireAdmin();
  const { id } = await params;
  const { data: item } = await supabase
    .from("items")
    .select("*")
    .eq("id", id)
    .maybeSingle<Item>();

  if (!item) notFound();

  return (
    <>
      <div className="rounded-xl bg-white p-4 shadow-sm">
        <h1 className="text-xl font-bold">Edit item</h1>
        <ItemForm item={item} />
      </div>
      <form action={deleteItem} className="mt-6">
        <input type="hidden" name="id" value={item.id} />
        <DeleteButton name={item.name} />
      </form>
    </>
  );
}
