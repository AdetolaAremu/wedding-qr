import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { getAdministrators, getEvents } from "@/lib/server-api";
import { WorkspaceHeader } from "@/app/events/workspace-header";
import { AdministratorManager } from "./administrator-manager";

export const instant = false;

export default async function AdministratorsPage() {
  const [user, administrators, events] = await Promise.all([getAuthenticatedUser(), getAdministrators(), getEvents()]);
  if (!user) redirect("/login?area=admin");
  if (user.platform_role !== "platform_administrator") redirect("/admin");

  return <main className="min-h-screen bg-ivory px-6 py-8"><div className="mx-auto flex max-w-6xl flex-col gap-8"><WorkspaceHeader user={user} /><header><p className="text-sm font-semibold text-gold">Platform security</p><h1 className="mt-2 font-serif text-5xl text-ink">Administrators</h1><p className="mt-3 max-w-2xl text-ink/55">Create administrators and control whether they can manage the entire platform or only selected events.</p></header><AdministratorManager administrators={administrators ?? []} currentUserId={user.id} events={events ?? []} /></div></main>;
}
