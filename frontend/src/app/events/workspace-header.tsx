import Link from "next/link";
import type { AuthenticatedUser } from "@/lib/auth";
import { LogoutButton } from "./logout-button";
import { BackButton } from "./back-button";

export function WorkspaceHeader({ user }: { user: AuthenticatedUser }) {
  const isAdministrator = user.platform_role === "platform_administrator" || user.event_assignments.some((assignment) => assignment.role === "event_administrator");
  const officerEvent = user.event_assignments.find((assignment) => assignment.role === "access_officer");
  return (
    <header className="flex items-center justify-between gap-6 border-b border-ink/10 pb-6">
      <div className="flex min-w-0 items-center gap-3">
        <BackButton />
        <div className="min-w-0">
          <Link
            className="text-xs font-semibold tracking-[0.2em] text-wine uppercase"
            href={isAdministrator ? "/admin" : officerEvent ? `/admit/${officerEvent.event_id}` : "/"}
          >
            {isAdministrator ? "Admin Console" : "Entrance Desk"}
          </Link>
          <p className="mt-1 truncate text-sm text-ink/50">Signed in as {user.name}</p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        {user.platform_role === "platform_administrator" ? <Link className="rounded-lg border border-ink/15 px-3 py-2 text-sm font-semibold text-ink transition hover:border-wine/30 hover:text-wine" href="/admin/admins">Administrators</Link> : null}
        <LogoutButton />
      </div>
    </header>
  );
}
