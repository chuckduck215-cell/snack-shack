"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type OrderFormState = {
  error?: string;
  // Sent back so the form keeps what the customer typed.
  values?: { name: string; meetSpot: string };
};

export async function placeOrder(
  _prev: OrderFormState,
  formData: FormData,
): Promise<OrderFormState> {
  const itemId = String(formData.get("itemId") ?? "");
  const quantity = Number(formData.get("quantity"));
  const name = String(formData.get("name") ?? "").trim();
  const meetSpot = String(formData.get("meetSpot") ?? "").trim();

  const values = { name, meetSpot };

  if (!name) return { error: "Please enter your name.", values };
  if (!meetSpot) return { error: "Please say where and when to meet.", values };

  const supabase = await createClient();
  const { data: orderId, error } = await supabase.rpc("place_order", {
    p_item_id: itemId,
    p_quantity: quantity,
    p_customer_name: name,
    p_meet_spot: meetSpot,
  });

  if (error) {
    // P0001 = a friendly message we wrote in place_order (e.g. sold out).
    return {
      error:
        error.code === "P0001"
          ? error.message
          : "Something went wrong. Please try again.",
      values,
    };
  }

  revalidatePath("/");
  const params = new URLSearchParams({ order: String(orderId), meet: meetSpot });
  redirect(`/thanks?${params}`);
}
