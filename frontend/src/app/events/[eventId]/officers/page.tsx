import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { getEvent, getEventOfficers } from "@/lib/server-api";
import { WorkspaceHeader } from "../../workspace-header";
import { OfficerManager } from "./officer-manager";

export const instant = false;

export default async function OfficersPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const [user, event, officers] = await Promise.all([
    getAuthenticatedUser(),
    getEvent(eventId),
    getEventOfficers(eventId),
  ]);

  if (!user) redirect("/login");
  if (!event) notFound();
  if (!event.permissions.update || officers === null) redirect(`/admin/events/${event.id}`);

  return (
    <main className="min-h-screen bg-ivory px-6 py-8 sm:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
        <WorkspaceHeader user={user} />
        <section>
          <p className="text-sm font-semibold text-gold">{event.name}</p>
          <h1 className="mt-2 font-serif text-5xl tracking-[-0.03em] text-ink">Access officers</h1>
          <p className="mt-3 text-ink/55">Assign venue staff and control their event access.</p>
        </section>
        <OfficerManager eventId={event.id} officers={officers} />
      </div>
    </main>
  );
}
