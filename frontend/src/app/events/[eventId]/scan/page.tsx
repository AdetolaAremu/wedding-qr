import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { getEvent } from "@/lib/server-api";
import { OfficerWorkspace } from "./officer-workspace";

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
  const assignment = user.event_assignments.find((item) => item.event_id === event.id);

  return <OfficerWorkspace entrance={assignment?.entrance ?? null} eventId={event.id} eventIsActive={event.status === "active"} eventName={event.name} officerEmail={user.email} officerName={user.name} venue={event.venue} />;
}
