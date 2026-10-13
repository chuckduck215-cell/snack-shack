"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/admin", label: "Orders" },
  { href: "/admin/items", label: "Items" },
];

export function CurrentAdminNav() {
  return <AdminNav pathname={usePathname()} />;
}

export function AdminNav({ pathname }: { pathname: string }) {
  return (
    <nav className="flex rounded-lg bg-stone-200 p-1">
      {tabs.map((tab) => {
        const active =
          tab.href === "/admin"
            ? pathname === "/admin"
            : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`rounded-md px-4 py-2 text-sm font-semibold ${
              active ? "bg-white shadow-sm" : "text-stone-600"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
