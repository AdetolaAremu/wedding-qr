import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { getEvent } from "@/lib/server-api";
import { LifecycleControls } from "../lifecycle-controls";
import { StatusBadge } from "../status-badge";
import { WorkspaceHeader } from "../workspace-header";

export const instant = false;

export default async function EventPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const [user, event] = await Promise.all([getAuthenticatedUser(), getEvent(eventId)]);

  if (!user) {
    redirect("/login");
  }

  if (!event) {
    notFound();
  }
  const isAdministrator = user.platform_role === "platform_administrator" || user.event_assignments.some((assignment) => assignment.event_id === event.id && assignment.role === "event_administrator");
  if (!isAdministrator) redirect(`/admit/${event.id}`);

  return (
    <main className="min-h-screen bg-ivory px-6 py-8 sm:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
        <WorkspaceHeader user={user} />

        <section className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex max-w-3xl flex-col gap-4">
            <div className="flex items-center gap-3">
              <StatusBadge status={event.status} />
              <span className="text-sm text-ink/40">Event #{event.id}</span>
            </div>
            <h1 className="font-serif text-5xl tracking-[-0.03em] text-ink sm:text-6xl">
              {event.name}
            </h1>
            <p className="text-xl text-ink/55">{event.couple_names}</p>
          </div>
          {event.permissions.update ? (
            <div className="flex flex-wrap gap-3">
              <Link
                className="rounded-xl bg-wine px-5 py-3 font-semibold text-white"
                href={`/admin/events/${event.id}/officers`}
              >
                Manage officers
              </Link>
              <Link
                className="rounded-xl border border-ink/15 bg-white/60 px-5 py-3 font-semibold text-ink transition hover:border-wine/30 hover:text-wine"
                href={`/admin/events/${event.id}/edit`}
              >
                Edit details
              </Link>
            </div>
          ) : null}
          <Link
            className="rounded-xl bg-sage px-5 py-3 font-semibold text-ink"
            href={`/admit/${event.id}`}
          >
            Scan invitations
          </Link>
        </section>

        <section className="grid gap-5 md:grid-cols-3">
          <Detail label="Date and time">
            {new Intl.DateTimeFormat("en-NG", {
              dateStyle: "full",
              timeStyle: "short",
              timeZone: event.timezone,
            }).format(new Date(event.starts_at))}
          </Detail>
          <Detail label="Venue">{event.venue}</Detail>
          <Detail label="Capacity">{event.capacity?.toLocaleString() ?? "Not set"}</Detail>
        </section>

        {event.permissions.manage_lifecycle ? (
          <section className="rounded-2xl border border-ink/10 bg-white/60 p-6">
            <h2 className="font-serif text-2xl text-ink">Event lifecycle</h2>
            <p className="mb-5 mt-2 text-sm leading-6 text-ink/55">
              Activate when admissions are ready. Completed and cancelled events are final.
            </p>
            <LifecycleControls event={event} />
          </section>
        ) : null}

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Guests", "Manage names, categories and invitations"],
            ["Invitations", "Add unique QR codes to invitations"],
            ["Officers", "Assign venue access teams"],
            ["Reports", "Monitor live attendance"],
          ].map(([title, description]) => (
            <Link
              className="rounded-2xl border border-ink/10 bg-white/45 p-5 transition hover:border-wine/30"
              href={title === "Guests" ? `/admin/events/${event.id}/guests` : title === "Invitations" ? `/admin/events/${event.id}/invitations` : title === "Reports" ? `/admin/events/${event.id}/reports` : `/admin/events/${event.id}/officers`}
              key={title}
            >
              <h3 className="font-semibold text-ink">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-ink/50">{description}</p>
            </Link>
          ))}
        </section>
      </div>
    </main>
  );
}

function Detail({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-white/65 p-6 shadow-sm">
      <p className="text-xs font-semibold tracking-[0.15em] text-gold uppercase">{label}</p>
      <p className="mt-3 leading-7 text-ink">{children}</p>
    </div>
  );
}
