import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { getEvent } from "@/lib/server-api";
import { WorkspaceHeader } from "../../workspace-header";
import { AdmissionReport } from "./report";

export const instant = false;

export default async function ReportsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const [user, event] = await Promise.all([getAuthenticatedUser(), getEvent(eventId)]);
  if (!user) redirect("/login");
  if (!event) notFound();
  return <main className="min-h-screen bg-ivory px-6 py-8"><div className="mx-auto flex max-w-[1500px] flex-col gap-8"><WorkspaceHeader user={user} /><header><p className="text-sm font-semibold text-gold">{event.name}</p><h1 className="mt-2 font-serif text-5xl text-ink">Admission history</h1></header><AdmissionReport eventId={event.id} /></div></main>;
}
