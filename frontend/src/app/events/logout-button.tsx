"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { logout } from "@/lib/browser-api";

export function LogoutButton() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  async function handleLogout() {
    setIsPending(true);

    try {
      await logout();
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <button
      className="rounded-full border border-ink/15 px-4 py-2 text-sm font-semibold text-ink/65 transition hover:border-wine/30 hover:text-wine disabled:opacity-50"
      disabled={isPending}
      onClick={handleLogout}
      type="button"
    >
      {isPending ? "Signing out…" : "Sign out"}
    </button>
  );
}
