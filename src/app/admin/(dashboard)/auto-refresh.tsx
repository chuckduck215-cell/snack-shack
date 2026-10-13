"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Reloads the order list every 30 seconds so new orders show up on their own.
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 30_000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
