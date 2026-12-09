import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { getEvent, getInvitationCandidates } from "@/lib/server-api";
import { WorkspaceHeader } from "../../workspace-header";
import { InvitationStudio } from "./studio";

export const instant = false;

export default async function InvitationsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const [user, event, candidates] = await Promise.all([getAuthenticatedUser(), getEvent(eventId), getInvitationCandidates(eventId)]);
  if (!user) redirect("/login");
  if (!event) notFound();
  if (!event.permissions.update) redirect(`/admin/events/${event.id}`);

  return <main className="min-h-screen bg-ivory px-6 py-8"><div className="mx-auto flex max-w-6xl flex-col gap-8"><WorkspaceHeader user={user} /><header><p className="text-sm font-semibold text-gold">{event.name}</p><h1 className="mt-2 font-serif text-5xl text-ink">QR invitations</h1><p className="mt-3 text-ink/55">Place each guest&apos;s unique QR code on the wedding invitation, then download the personalized invitations as a ZIP.</p></header><InvitationStudio candidates={candidates ?? []} eventId={event.id} /></div></main>;
}
