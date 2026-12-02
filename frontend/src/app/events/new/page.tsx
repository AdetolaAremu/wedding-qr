import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { EventForm } from "../event-form";
import { WorkspaceHeader } from "../workspace-header";

export const instant = false;

export default async function NewEventPage() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  if (user.platform_role !== "platform_administrator") {
    redirect("/events");
  }

  return (
    <main className="min-h-screen bg-ivory px-6 py-8 sm:px-10">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-10">
        <WorkspaceHeader user={user} />
        <section className="flex flex-col gap-3">
          <p className="text-sm font-semibold text-gold">New event</p>
          <h1 className="font-serif text-5xl tracking-[-0.03em] text-ink">Create an event</h1>
          <p className="text-ink/55">Start with the essential details. Invitations and officers come next.</p>
        </section>
        <section className="rounded-3xl border border-ink/10 bg-white/65 p-6 shadow-sm sm:p-8">
          <EventForm />
        </section>
      </div>
    </main>
  );
}
