import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { getEvent } from "@/lib/server-api";
import { WorkspaceHeader } from "../../../workspace-header";
import { ImportWizard } from "./import-wizard";

export const instant = false;

export default async function GuestImportPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const [user, event] = await Promise.all([getAuthenticatedUser(), getEvent(eventId)]);

  if (!user) redirect("/login");
  if (!event) notFound();
  if (!event.permissions.update) redirect(`/admin/events/${event.id}`);

  return (
    <main className="min-h-screen bg-ivory px-6 py-8 sm:px-10">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-10">
        <WorkspaceHeader user={user} />
        <section>
          <p className="text-sm font-semibold text-gold">{event.name}</p>
          <h1 className="mt-2 font-serif text-5xl tracking-[-0.03em] text-ink">Import guests</h1>
          <p className="mt-3 text-ink/55">Upload a CSV or XLSX file, review rows, then confirm the valid entries.</p>
        </section>
        <ImportWizard eventId={event.id} />
      </div>
    </main>
  );
}
