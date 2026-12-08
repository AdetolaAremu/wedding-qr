import "server-only";

import { cookies } from "next/headers";
import type { RowDataPacket } from "mysql2";
import { unstable_rethrow } from "next/navigation";
import { rows } from "@/lib/db";
import { currentUser } from "@/lib/session";

export type EventAssignment = {
  event_id: number;
  event_name: string;
  role: "event_administrator" | "access_officer";
  entrance: string | null;
};

export type AuthenticatedUser = {
  id: number;
  name: string;
  email: string;
  platform_role: "platform_administrator" | null;
  event_assignments: EventAssignment[];
};

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  try {
    await cookies();
    const user = await currentUser();
    if (!user) return null;
    const assignments = await rows<(RowDataPacket & EventAssignment)>(`SELECT eu.event_id, e.name AS event_name, eu.role, eu.entrance
      FROM event_users eu JOIN events e ON e.id=eu.event_id
      WHERE eu.user_id=? AND eu.revoked_at IS NULL`, [user.id]);
    return { id: user.id, name: user.name, email: user.email, platform_role: user.platform_role, event_assignments: assignments };
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}
