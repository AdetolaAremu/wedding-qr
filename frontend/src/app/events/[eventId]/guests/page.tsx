import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedUser } from "@/lib/auth";
import { getEvent, getEventInvitees } from "@/lib/server-api";
import { WorkspaceHeader } from "../../workspace-header";
import { GuestManager } from "./guest-manager";

export const instant = false;

export default async function GuestsPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{
    search?: string;
    status?: string;
    category?: string;
    table_number?: string;
    page?: string;
  }>;
}) {
  const { eventId } = await params;
  const filters = await searchParams;
  const [user, event, invitees] = await Promise.all([
    getAuthenticatedUser(),
    getEvent(eventId),
    getEventInvitees(eventId, filters),
  ]);

  if (!user) redirect("/login");
  if (!event) notFound();
  if (!event.permissions.update || invitees === null) redirect(`/admin/events/${event.id}`);

  return (
    <main className="min-h-screen bg-ivory px-6 py-8 sm:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
        <WorkspaceHeader user={user} />
        <section>
          <p className="text-sm font-semibold text-gold">{event.name}</p>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="mt-2 font-serif text-5xl tracking-[-0.03em] text-ink">Guests</h1>
              <p className="mt-3 text-ink/55">Add, edit, search and cancel invitees for this event.</p>
            </div>
            <Link className="rounded-xl border border-ink/15 bg-white/60 px-5 py-3 font-semibold text-ink" href={`/admin/events/${event.id}/guests/import`}>
              Import spreadsheet
            </Link>
          </div>
        </section>
        <GuestManager
          eventId={event.id}
          eventName={event.name}
          coupleNames={event.couple_names}
          eventDate={new Intl.DateTimeFormat("en-NG", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: event.timezone,
          }).format(new Date(event.starts_at))}
          eventVenue={event.venue}
          invitees={invitees.invitees}
          pagination={invitees.pagination}
          initialFilters={filters}
        />
      </div>
    </main>
  );
}
