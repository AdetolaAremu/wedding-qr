import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { getEvents } from "@/lib/server-api";
import { StatusBadge } from "./status-badge";
import { WorkspaceHeader } from "./workspace-header";

export const instant = false;

export default async function EventsPage() {
  const [user, events] = await Promise.all([getAuthenticatedUser(), getEvents()]);

  if (!user) {
    redirect("/login");
  }
  const isAdministrator = user.platform_role === "platform_administrator" || user.event_assignments.some((assignment) => assignment.role === "event_administrator");
  if (!isAdministrator) {
    const assignment = user.event_assignments.find((item) => item.role === "access_officer");
    redirect(assignment ? `/admit/${assignment.event_id}` : "/");
  }

  return (
    <main className="min-h-screen bg-ivory px-6 py-8 sm:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
        <WorkspaceHeader user={user} />

        <section className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-gold">Your workspace</p>
            <h1 className="font-serif text-5xl tracking-[-0.03em] text-ink">Events</h1>
            <p className="max-w-2xl text-lg leading-8 text-ink/60">
              Manage event details, lifecycle, guest access, and venue operations.
            </p>
          </div>
          {user.platform_role === "platform_administrator" ? (
            <Link
              className="rounded-xl bg-wine px-5 py-3 font-semibold text-white shadow-lg shadow-wine/15 transition hover:bg-wine/90"
              href="/admin/events/new"
            >
              Create event
            </Link>
          ) : null}
        </section>

        {events === null ? (
          <div className="rounded-2xl border border-wine/15 bg-wine/5 p-6 text-wine">
            The event service is unavailable. Check the Laravel API connection and try again.
          </div>
        ) : events.length > 0 ? (
          <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <Link
                className="group flex min-h-56 flex-col justify-between rounded-2xl border border-ink/10 bg-white/65 p-6 shadow-sm transition hover:-translate-y-1 hover:border-gold/40 hover:shadow-xl hover:shadow-ink/5"
                href={`/admin/events/${event.id}`}
                key={event.id}
              >
                <div className="flex items-start justify-between gap-4">
                  <StatusBadge status={event.status} />
                  <span className="text-sm text-ink/35 transition group-hover:text-wine">↗</span>
                </div>
                <div className="mt-8">
                  <h2 className="font-serif text-2xl text-ink">{event.name}</h2>
                  <p className="mt-2 line-clamp-1 text-sm text-ink/55">{event.venue}</p>
                  <p className="mt-4 text-xs font-semibold tracking-wide text-gold uppercase">
                    {new Intl.DateTimeFormat("en-NG", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: event.timezone,
                    }).format(new Date(event.starts_at))}
                  </p>
                </div>
              </Link>
            ))}
          </section>
        ) : (
          <div className="rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center">
            <p className="font-serif text-2xl text-ink">No events yet</p>
            <p className="mt-2 text-sm text-ink/55">
              {user.platform_role === "platform_administrator"
                ? "Create the first event to begin managing invitations."
                : "A platform administrator can assign this account to an event."}
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
