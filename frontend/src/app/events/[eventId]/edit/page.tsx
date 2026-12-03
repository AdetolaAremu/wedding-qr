import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { getEvent } from "@/lib/server-api";
import { EventForm } from "../../event-form";
import { WorkspaceHeader } from "../../workspace-header";

export const instant = false;

export default async function EditEventPage({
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

  if (!event.permissions.update) {
    redirect(`/admin/events/${event.id}`);
  }

  return (
    <main className="min-h-screen bg-ivory px-6 py-8 sm:px-10">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-10">
        <WorkspaceHeader user={user} />
        <section className="flex flex-col gap-3">
          <p className="text-sm font-semibold text-gold">Event settings</p>
          <h1 className="font-serif text-5xl tracking-[-0.03em] text-ink">Edit event</h1>
          <p className="text-ink/55">Update the public details for {event.name}.</p>
        </section>
        <section className="rounded-3xl border border-ink/10 bg-white/65 p-6 shadow-sm sm:p-8">
          <EventForm event={event} />
        </section>
      </div>
    </main>
  );
}
