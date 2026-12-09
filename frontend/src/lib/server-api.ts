import "server-only";

import type { QueryResultRow } from "pg";
import { unstable_rethrow } from "next/navigation";
import { currentUser } from "@/lib/session";
import { row, rows } from "@/lib/db";
import type { EventRecord } from "@/types/events";
import type { OfficerAssignment } from "@/types/officers";
import type { InvitationCandidate, Invitee, InviteePagination } from "@/types/invitees";
import type { ImportJob } from "@/types/imports";
import type { Administrator } from "@/types/admins";

type DataRow = QueryResultRow & Record<string, unknown>;

async function canAccessEvent(eventId: number): Promise<{ userId: number; canManage: boolean } | null> {
  const user = await currentUser();
  if (!user) return null;
  if (user.platform_role === "platform_administrator") return { userId: user.id, canManage: true };
  const assignment = await row<DataRow>(
    "SELECT role FROM event_users WHERE event_id=? AND user_id=? AND revoked_at IS NULL",
    [eventId, user.id],
  );
  return assignment ? { userId: user.id, canManage: assignment.role === "event_administrator" } : null;
}

function eventResource(item: DataRow, canManage: boolean): EventRecord {
  return {
    ...(item as unknown as EventRecord),
    permissions: { update: canManage, manage_lifecycle: canManage },
  };
}

function inviteeResource(item: DataRow): Invitee {
  const invitation = item.invitation_id ? {
    id: Number(item.invitation_id),
    reference: String(item.reference),
    status: item.invitation_status as "active" | "cancelled",
  } : null;
  const result = { ...item };
  delete result.invitation_id;
  delete result.reference;
  delete result.invitation_status;
  return {
    ...(result as unknown as Invitee),
    additional_guests: Number(item.additional_guests),
    admission_allowance: 1 + Number(item.additional_guests),
    invitation,
  };
}

export async function getEvents(): Promise<EventRecord[] | null> {
  try {
    const user = await currentUser();
    if (!user) return [];
    if (user.platform_role === "platform_administrator") {
      const items = await rows<DataRow>("SELECT * FROM events ORDER BY starts_at DESC");
      return items.map((item) => eventResource(item, true));
    }
    const items = await rows<DataRow>(`SELECT e.*, eu.role AS assigned_role FROM events e
      JOIN event_users eu ON eu.event_id=e.id
      WHERE eu.user_id=? AND eu.revoked_at IS NULL ORDER BY e.starts_at DESC`, [user.id]);
    return items.map((item) => eventResource(item, item.assigned_role === "event_administrator"));
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load events from PostgreSQL.", error);
    return null;
  }
}

export async function getEvent(id: string): Promise<EventRecord | null> {
  try {
    const eventId = Number(id);
    const access = await canAccessEvent(eventId);
    if (!access) return null;
    const item = await row<DataRow>("SELECT * FROM events WHERE id=?", [eventId]);
    return item ? eventResource(item, access.canManage) : null;
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load event from PostgreSQL.", error);
    return null;
  }
}

export async function getEventOfficers(eventId: string): Promise<OfficerAssignment[] | null> {
  try {
    const id = Number(eventId);
    if (!await canAccessEvent(id)) return null;
    const items = await rows<DataRow>(`SELECT eu.id, u.id AS user_id, u.name, u.email, eu.role, eu.entrance,
      CASE WHEN eu.revoked_at IS NULL THEN 'active' ELSE 'revoked' END AS status, eu.revoked_at
      FROM event_users eu JOIN users u ON u.id=eu.user_id
      WHERE eu.event_id=? AND eu.role='access_officer' ORDER BY u.name`, [id]);
    return items as unknown as OfficerAssignment[];
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load officers from PostgreSQL.", error);
    return null;
  }
}

export async function getEventInvitees(
  eventId: string,
  filters: Record<string, string | undefined>,
): Promise<{ invitees: Invitee[]; pagination: InviteePagination } | null> {
  try {
    const id = Number(eventId);
    if (!await canAccessEvent(id)) return null;
    const page = Math.max(1, Number(filters.page ?? 1));
    const perPage = 20;
    const conditions = ["g.event_id=?"];
    const values: unknown[] = [id];
    for (const key of ["status", "category", "table_number"]) {
      if (filters[key]) { conditions.push(`g.${key}=?`); values.push(filters[key]); }
    }
    if (filters.search) {
      conditions.push("(g.full_name ILIKE ? OR g.phone ILIKE ? OR g.email ILIKE ?)");
      const query = `%${filters.search}%`;
      values.push(query, query, query);
    }
    const count = await row<DataRow>(`SELECT COUNT(*) AS total FROM invitees g WHERE ${conditions.join(" AND ")}`, values);
    const items = await rows<DataRow>(`SELECT g.*, i.id AS invitation_id, i.reference, i.status AS invitation_status
      FROM invitees g LEFT JOIN invitations i ON i.invitee_id=g.id
      WHERE ${conditions.join(" AND ")} ORDER BY g.created_at DESC LIMIT ? OFFSET ?`,
      [...values, perPage, (page - 1) * perPage]);
    const total = Number(count?.total ?? 0);
    return {
      invitees: items.map(inviteeResource),
      pagination: { current_page: page, last_page: Math.max(1, Math.ceil(total / perPage)), total },
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load invitees from PostgreSQL.", error);
    return null;
  }
}

export async function getImportJob(eventId: string, importId: string): Promise<ImportJob | null> {
  try {
    const id = Number(eventId);
    if (!await canAccessEvent(id)) return null;
    const item = await row<DataRow>("SELECT * FROM import_jobs WHERE id=? AND event_id=?", [Number(importId), id]);
    if (!item) return null;
    const summary = typeof item.summary === "string" ? JSON.parse(item.summary) : item.summary;
    const importRows = typeof item.rows_json === "string" ? JSON.parse(item.rows_json) : item.rows_json;
    return { ...(item as unknown as ImportJob), summary, rows: importRows };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load import job from PostgreSQL.", error);
    return null;
  }
}

export async function getInvitationCandidates(eventId: string): Promise<InvitationCandidate[] | null> {
  try {
    const id = Number(eventId);
    if (!await canAccessEvent(id)) return null;
    const items = await rows<DataRow>(`SELECT g.id,g.guest_number,g.full_name,g.email,g.phone,g.category,g.rsvp_status,
      g.table_number,g.table_name,i.id AS invitation_id,mail.email_sent_at
      FROM invitees g LEFT JOIN invitations i ON i.invitee_id=g.id
      LEFT JOIN LATERAL (SELECT MAX(sent_at) AS email_sent_at FROM invitation_emails WHERE invitee_id=g.id AND status='sent') mail ON TRUE
      WHERE g.event_id=? AND g.status='active'
      ORDER BY g.category NULLS LAST,g.full_name`, [id]);
    return items as unknown as InvitationCandidate[];
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load invitation candidates from PostgreSQL.", error);
    return null;
  }
}

export async function getAdministrators(): Promise<Administrator[] | null> {
  try {
    const user = await currentUser();
    if (user?.platform_role !== "platform_administrator") return null;
    const items = await rows<DataRow>(`SELECT u.id,u.name,u.email,u.platform_role,
      COALESCE(jsonb_agg(jsonb_build_object('event_id',e.id,'event_name',e.name) ORDER BY e.name)
        FILTER (WHERE e.id IS NOT NULL),'[]'::jsonb) AS event_assignments
      FROM users u
      LEFT JOIN event_users eu ON eu.user_id=u.id AND eu.role='event_administrator' AND eu.revoked_at IS NULL
      LEFT JOIN events e ON e.id=eu.event_id
      WHERE u.platform_role='platform_administrator' OR eu.id IS NOT NULL
      GROUP BY u.id ORDER BY u.name`);
    return items as unknown as Administrator[];
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load administrators from PostgreSQL.", error);
    return null;
  }
}
