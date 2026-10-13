import { Suspense } from "react";
import { logOut } from "../login/actions";
import { AdminNav, CurrentAdminNav } from "./admin-nav";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-2">
        <Suspense fallback={<AdminNav pathname="" />}>
          <CurrentAdminNav />
        </Suspense>
        <form action={logOut}>
          <button className="rounded-lg px-3 py-2 text-sm font-medium text-stone-600 active:bg-stone-200">
            Log out
          </button>
        </form>
      </div>
      {children}
    </>
  );
}
