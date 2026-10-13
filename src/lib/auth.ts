import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

// Call at the top of every admin page and admin action. Sends anyone who
// isn't a logged-in admin to the login page.
export async function requireAdmin() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    redirect("/admin/login");
  }

  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) {
    redirect("/admin/login?error=not-admin");
  }

  return supabase;
}
