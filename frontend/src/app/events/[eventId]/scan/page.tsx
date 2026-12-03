import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { getEvent } from "@/lib/server-api";
import { WorkspaceHeader } from "../../workspace-header";
import { AdmissionScanner } from "./scanner";
import { LiveAdmissionDashboard } from "./live-dashboard";

export const instant = false;

export default async function ScannerPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const [user, event] = await Promise.all([getAuthenticatedUser(), getEvent(eventId)]);

  if (!user) redirect("/login");
  if (!event) notFound();

  return (
    <main className="min-h-screen bg-ink px-4 py-5 text-white sm:px-8">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-6">
        <WorkspaceHeader user={user} />
        <header>
          <div className="flex items-center gap-2 text-sm font-semibold text-gold">
            <span className={`h-2.5 w-2.5 rounded-full ${event.status === "active" ? "bg-sage" : "bg-gold"}`} />
            Event {event.status}
          </div>
          <h1 className="mt-3 font-serif text-4xl">Guest access control</h1>
          <p className="mt-2 text-white/55">{event.name} · {event.venue}</p>
        </header>
        <AdmissionScanner eventId={event.id} eventIsActive={event.status === "active"} />
        <LiveAdmissionDashboard eventId={event.id} />
      </div>
    </main>
  );
}
