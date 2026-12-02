import Link from "next/link";
import type { AuthenticatedUser } from "@/lib/auth";
import { LogoutButton } from "./logout-button";

export function WorkspaceHeader({ user }: { user: AuthenticatedUser }) {
  return (
    <header className="flex items-center justify-between gap-6 border-b border-ink/10 pb-6">
      <div>
        <Link
          className="text-xs font-semibold tracking-[0.2em] text-wine uppercase"
          href="/events"
        >
          Wedding Guest Access
        </Link>
        <p className="mt-1 text-sm text-ink/50">Signed in as {user.name}</p>
      </div>
      <LogoutButton />
    </header>
  );
}
