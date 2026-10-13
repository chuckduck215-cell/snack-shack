import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { ItemForm } from "../item-form";

export default function NewItemPage() {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <h1 className="text-xl font-bold">Add item</h1>
      <Suspense>
        <AdminOnly>
          <ItemForm />
        </AdminOnly>
      </Suspense>
    </div>
  );
}

async function AdminOnly({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return children;
}
