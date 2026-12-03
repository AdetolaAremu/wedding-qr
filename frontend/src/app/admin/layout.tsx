import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?area=admin");
  const isAdministrator = user.platform_role === "platform_administrator" || user.event_assignments.some((assignment) => assignment.role === "event_administrator");
  if (!isAdministrator) {
    const assignment = user.event_assignments.find((item) => item.role === "access_officer");
    redirect(assignment ? `/admit/${assignment.event_id}` : "/");
  }
  return children;
}
