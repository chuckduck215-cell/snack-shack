"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/types";

const BUCKET = "item-photos";

export type ItemFormState = {
  error?: string;
  // Sent back so the form keeps what was typed.
  values?: { name: string; price: string; stock: string };
};

export async function saveItem(
  _prev: ItemFormState,
  formData: FormData,
): Promise<ItemFormState> {
  const supabase = await requireAdmin();

  const id = String(formData.get("id") ?? "") || null;
  const name = String(formData.get("name") ?? "").trim();
  const price = Number(formData.get("price"));
  const stock = Number(formData.get("stock"));
  const photo = formData.get("photo");
  const values = {
    name,
    price: String(formData.get("price") ?? ""),
    stock: String(formData.get("stock") ?? ""),
  };

  if (!name || name.length > 80) {
    return { error: "Name is required (80 characters max).", values };
  }
  if (!Number.isFinite(price) || price < 0) {
    return { error: "Price must be a number like 1.50.", values };
  }
  if (!Number.isInteger(stock) || stock < 0) {
    return { error: "Stock must be a whole number, 0 or more.", values };
  }

  const fields: { name: string; price_cents: number; stock: number; photo_url?: string } = {
    name,
    price_cents: Math.round(price * 100),
    stock,
  };

  // Upload a new photo if one was picked.
  if (photo instanceof File && photo.size > 0) {
    const ext = photo.type === "image/png" ? "png" : photo.type === "image/webp" ? "webp" : "jpg";
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(path, photo, { contentType: photo.type || "image/jpeg" });
    if (error) {
      return { error: "Photo upload failed. Try a JPG or PNG under 5 MB.", values };
    }
    fields.photo_url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }

  if (id) {
    const { data: old } = await supabase
      .from("items")
      .select("photo_url")
      .eq("id", id)
      .single();
    const { error } = await supabase.from("items").update(fields).eq("id", id);
    if (error) return { error: "Couldn't save. Please try again.", values };
    if (fields.photo_url && old?.photo_url) {
      await removePhoto(supabase, old.photo_url);
    }
  } else {
    const { error } = await supabase.from("items").insert(fields);
    if (error) return { error: "Couldn't save. Please try again.", values };
  }

  revalidatePath("/", "layout");
  redirect("/admin/items");
}

export async function deleteItem(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("id"));

  const { data: item } = await supabase
    .from("items")
    .delete()
    .eq("id", id)
    .select("photo_url")
    .single();
  if (item?.photo_url) {
    await removePhoto(supabase, item.photo_url);
  }

  revalidatePath("/", "layout");
  redirect("/admin/items");
}

export async function setOrderStatus(formData: FormData) {
  const supabase = await requireAdmin();
  const id = Number(formData.get("id"));
  const status = String(formData.get("status")) as OrderStatus;
  if (!ORDER_STATUSES.includes(status)) return;

  await supabase.from("orders").update({ status }).eq("id", id);
  revalidatePath("/admin");
}

async function removePhoto(
  supabase: Awaited<ReturnType<typeof requireAdmin>>,
  photoUrl: string,
) {
  const path = photoUrl.split(`/${BUCKET}/`)[1];
  if (path) await supabase.storage.from(BUCKET).remove([path]);
}
