import { randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { compare } from "bcryptjs";
import JSZip from "jszip";
import type { QueryResultRow } from "pg";
import QRCode from "qrcode";
import sharp from "sharp";
import * as XLSX from "xlsx";
import { NextResponse, type NextRequest } from "next/server";
import { execute, row, rows, transaction } from "@/lib/db";
import { createSessionToken, currentUser, sessionCookie, type SessionUser } from "@/lib/session";

export const maxDuration = 300;

type Params = { path: string[] };
type Context = { params: Promise<Params> };
type DataRow = QueryResultRow & Record<string, unknown>;

const json = (data: unknown, status = 200) => NextResponse.json({ data }, { status });
const message = (text: string, status: number, errors?: Record<string, string[]>) =>
  NextResponse.json({ message: text, ...(errors ? { errors } : {}) }, { status });
const now = () => new Date().toISOString();
const integer = (value: string | undefined) => Number.parseInt(value ?? "", 10);
const postgresDate = (value: unknown) => {
  const date = new Date(String(value ?? ""));
  return Number.isNaN(date.getTime()) ? String(value ?? "") : date.toISOString();
};
let invitationTemplatePromise:Promise<Buffer>|null=null;

function invitationTemplate(){
  invitationTemplatePromise??=(async()=>{
    const root=process.cwd();const candidates=[join(root,"public","invitation-template-enhanced-v2.png"),join(root,"frontend","public","invitation-template-enhanced-v2.png")];
    const local=candidates.find(existsSync);if(local)return readFile(local);
    const host=process.env.VERCEL_URL||process.env.VERCEL_PROJECT_PRODUCTION_URL;if(!host)throw new Error("Invitation template is unavailable.");
    const response=await fetch(`https://${host}/invitation-template-enhanced-v2.png`,{cache:"force-cache"});if(!response.ok)throw new Error(`Invitation template request failed (${response.status}).`);return Buffer.from(await response.arrayBuffer());
  })();return invitationTemplatePromise;
}

async function body(request: NextRequest): Promise<Record<string, unknown>> {
  try { return await request.json() as Record<string, unknown>; } catch { return {}; }
}

async function requireUser(): Promise<SessionUser | NextResponse> {
  return (await currentUser()) ?? message("Unauthenticated.", 401);
}

function isResponse(value: SessionUser | NextResponse): value is NextResponse {
  return value instanceof NextResponse;
}

async function assignment(user: SessionUser, eventId: number) {
  if (user.platform_role === "platform_administrator") return { role: "platform_administrator", entrance: null };
  return row<DataRow>("SELECT role, entrance FROM event_users WHERE event_id = ? AND user_id = ? AND revoked_at IS NULL", [eventId, user.id]);
}

async function requireEvent(user: SessionUser, eventId: number, administrator = false) {
  const access = await assignment(user, eventId);
  if (!access || (administrator && access.role === "access_officer")) return null;
  return access;
}

function eventResource(event: DataRow, canManage = true) {
  return { ...event, permissions: { update: canManage, manage_lifecycle: canManage } };
}

function inviteeResource(item: DataRow) {
  const invitation = item.invitation_id ? {
    id: Number(item.invitation_id), reference: item.reference, status: item.invitation_status,
  } : null;
  const invitee = { ...item };
  delete invitee.invitation_id;
  delete invitee.reference;
  delete invitee.invitation_status;
  return { ...invitee, additional_guests: Number(item.additional_guests), admission_allowance: 1 + Number(item.additional_guests), invitation };
}

async function administratorResource(userId: number) {
  return row<DataRow>(`SELECT u.id,u.name,u.email,u.platform_role,
    COALESCE(jsonb_agg(jsonb_build_object('event_id',e.id,'event_name',e.name) ORDER BY e.name)
      FILTER (WHERE e.id IS NOT NULL),'[]'::jsonb) AS event_assignments
    FROM users u
    LEFT JOIN event_users eu ON eu.user_id=u.id AND eu.role='event_administrator' AND eu.revoked_at IS NULL
    LEFT JOIN events e ON e.id=eu.event_id
    WHERE u.id=? GROUP BY u.id`, [userId]);
}

async function findInvitation(eventId: number, token?: string, invitationId?: number) {
  return row<DataRow>(`SELECT i.*, g.full_name, g.category, g.table_number, g.phone, g.additional_guests,
    g.status AS guest_status, a.id AS admission_id, a.admitted_at, a.presence_status, a.party_size
    FROM invitations i JOIN invitees g ON g.id=i.invitee_id
    LEFT JOIN admissions a ON a.invitation_id=i.id
    WHERE i.event_id=? AND ${token ? "i.token=?" : "i.id=?"}`, [eventId, token ?? invitationId]);
}

function verification(invitation: DataRow | null) {
  const active = invitation && invitation.status === "active" && invitation.guest_status === "active";
  return {
    valid: Boolean(active), reason: active ? null : invitation ? "cancelled" : "not_found",
    message: active ? "Invitation verified." : invitation ? "This invitation has been cancelled." : "Invitation not found.",
    invitation_id: invitation?.id ?? null, reference: invitation?.reference ?? null,
    guest_name: invitation?.full_name ?? null, category: invitation?.category ?? null,
    table_number: invitation?.table_number ?? null, admitted: Boolean(invitation?.admission_id),
    admitted_at: invitation?.admitted_at ?? null, presence_status: invitation?.presence_status ?? null,
    admission_allowance: invitation ? 1 + Number(invitation.additional_guests) : 0,
  };
}

async function recordAdmission(user: SessionUser, eventId: number, invitation: DataRow, method: "qr" | "manual", idempotencyKey: string) {
  const access = await assignment(user, eventId);
  const existingAttempt = await row<DataRow>("SELECT id FROM admission_attempts WHERE idempotency_key=?", [idempotencyKey]);
  if (existingAttempt || invitation.admission_id) return {
    admitted: true, idempotent: true, reason: null, message: "Guest was already admitted.",
    invitation_id: invitation.id, reference: invitation.reference, guest_name: invitation.full_name,
    category: invitation.category, table_number: invitation.table_number, admitted_at: invitation.admitted_at,
    party_size: Number(invitation.party_size ?? (1 + Number(invitation.additional_guests))),
    presence_status: invitation.presence_status ?? "inside",
  };
  const partySize = 1 + Number(invitation.additional_guests);
  const admittedAt = now();
  await transaction(async (connection) => {
    await connection.execute(`INSERT INTO admissions
      (event_id, invitation_id, officer_id, entrance, method, party_size, presence_status, admitted_at)
      VALUES (?, ?, ?, ?, ?, ?, 'inside', ?)`, [eventId, invitation.id, user.id, access?.entrance ?? null, method, partySize, admittedAt]);
    await connection.execute(`INSERT INTO admission_attempts
      (event_id, invitation_id, officer_id, entrance, method, party_size, presence_status, outcome, idempotency_key, attempted_at)
      VALUES (?, ?, ?, ?, ?, ?, 'inside', 'admitted', ?, ?)`, [eventId, invitation.id, user.id, access?.entrance ?? null, method, partySize, idempotencyKey, admittedAt]);
  });
  return {
    admitted: true, idempotent: false, reason: null, message: "Guest admitted successfully.",
    invitation_id: invitation.id, reference: invitation.reference, guest_name: invitation.full_name,
    category: invitation.category, table_number: invitation.table_number, admitted_at: admittedAt,
    party_size: partySize, presence_status: "inside",
  };
}

async function handle(request: NextRequest, context: Context) {
  const { path } = await context.params;
  const method = request.method;

  if (path[0] === "health") return json({ status: "ok", runtime: "nextjs" });

  if (path[0] === "auth" && path[1] === "login" && method === "POST") {
    const input = await body(request);
    const email = String(input.email ?? "").trim().toLowerCase();
    const user = await row<DataRow>("SELECT * FROM users WHERE email=?", [email]);
    if (!user || !await compare(String(input.password ?? ""), String(user.password))) return message("The provided credentials are incorrect.", 422, { email: ["The provided credentials are incorrect."] });
    const response = json({ authenticated: true });
    response.cookies.set(sessionCookie, createSessionToken(Number(user.id), Boolean(input.remember)), {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/",
      maxAge: (input.remember ? 30 : 1) * 24 * 60 * 60,
    });
    return response;
  }

  if (path[0] === "auth" && path[1] === "logout" && method === "DELETE") {
    const response = json({ authenticated: false });
    response.cookies.set(sessionCookie, "", { expires: new Date(0), path: "/" });
    return response;
  }

  const user = await requireUser();
  if (isResponse(user)) return user;

  if (path[0] === "auth" && path[1] === "me") {
    const assignments = await rows<DataRow>(`SELECT eu.event_id, e.name AS event_name, eu.role, eu.entrance
      FROM event_users eu JOIN events e ON e.id=eu.event_id WHERE eu.user_id=? AND eu.revoked_at IS NULL`, [user.id]);
    return json({ id: user.id, name: user.name, email: user.email, platform_role: user.platform_role, event_assignments: assignments });
  }

  if (path[0] === "admins") {
    if (user.platform_role !== "platform_administrator") return message("Only platform administrators can manage administrators.", 403);
    if (method === "GET" && path.length === 1) {
      return json(await rows<DataRow>(`SELECT u.id,u.name,u.email,u.platform_role,
        COALESCE(jsonb_agg(jsonb_build_object('event_id',e.id,'event_name',e.name) ORDER BY e.name)
          FILTER (WHERE e.id IS NOT NULL),'[]'::jsonb) AS event_assignments
        FROM users u
        LEFT JOIN event_users eu ON eu.user_id=u.id AND eu.role='event_administrator' AND eu.revoked_at IS NULL
        LEFT JOIN events e ON e.id=eu.event_id
        WHERE u.platform_role='platform_administrator' OR eu.id IS NOT NULL
        GROUP BY u.id ORDER BY u.name`));
    }
    if ((method === "POST" && path.length === 1) || (method === "PATCH" && path.length === 2)) {
      const input = await body(request);
      const name = String(input.name ?? "").trim();
      const email = String(input.email ?? "").trim().toLowerCase();
      const password = String(input.password ?? "");
      const accessType = input.access_type === "events" ? "events" : "platform";
      const eventIds = Array.isArray(input.event_ids) ? Array.from(new Set(input.event_ids.map(Number).filter(Number.isInteger))) : [];
      const errors: Record<string, string[]> = {};
      if (!name) errors.name = ["Name is required."];
      if (!/^\S+@\S+\.\S+$/.test(email)) errors.email = ["A valid email is required."];
      if (method === "POST" && password.length < 8) errors.password = ["Password must contain at least 8 characters."];
      if (password && password.length < 8) errors.password = ["Password must contain at least 8 characters."];
      if (accessType === "events" && !eventIds.length) errors.event_ids = ["Select at least one event."];
      if (Object.keys(errors).length) return message("The given data was invalid.", 422, errors);
      const targetId = method === "PATCH" ? integer(path[1]) : null;
      const emailOwner = await row<DataRow>("SELECT id FROM users WHERE email=?", [email]);
      if (targetId && emailOwner && Number(emailOwner.id) !== targetId) return message("The given data was invalid.",422,{email:["That email address is already in use."]});
      let target = targetId ? await row<DataRow>("SELECT id FROM users WHERE id=?", [targetId]) : await row<DataRow>("SELECT id FROM users WHERE email=?", [email]);
      const { hash } = await import("bcryptjs");
      if (!target) {
        const created = await execute("INSERT INTO users (name,email,password) VALUES (?,?,?)", [name,email,await hash(password,12)]);
        target = { id: created.insertId } as DataRow;
      } else {
        if (Number(target.id) === Number(user.id) && accessType !== "platform") return message("You cannot remove your own platform administrator access.", 422);
        await execute(`UPDATE users SET name=?,email=?${password ? ",password=?" : ""},updated_at=NOW() WHERE id=?`, password ? [name,email,await hash(password,12),target.id] : [name,email,target.id]);
      }
      if (accessType === "platform") {
        await execute("UPDATE users SET platform_role='platform_administrator' WHERE id=?", [target.id]);
        await execute("DELETE FROM event_users WHERE user_id=? AND role='event_administrator'", [target.id]);
      } else {
        const validEvents = await rows<DataRow>(`SELECT id FROM events WHERE id IN (${eventIds.map(()=>"?").join(",")})`, eventIds);
        if (validEvents.length !== eventIds.length) return message("One or more selected events do not exist.", 422);
        await execute("UPDATE users SET platform_role=NULL WHERE id=?", [target.id]);
        await execute("DELETE FROM event_users WHERE user_id=? AND role='event_administrator'", [target.id]);
        for (const eventId of eventIds) await execute(`INSERT INTO event_users (event_id,user_id,role,revoked_at) VALUES (?,?,'event_administrator',NULL)
          ON CONFLICT (event_id,user_id) DO UPDATE SET role='event_administrator',entrance=NULL,revoked_at=NULL`, [eventId,target.id]);
      }
      return json(await administratorResource(Number(target.id)), method === "POST" ? 201 : 200);
    }
    if (method === "DELETE" && path.length === 2) {
      const targetId = integer(path[1]);
      if (targetId === Number(user.id)) return message("You cannot revoke your own administrator access.", 422);
      await execute("UPDATE users SET platform_role=NULL WHERE id=?", [targetId]);
      await execute("DELETE FROM event_users WHERE user_id=? AND role='event_administrator'", [targetId]);
      return json({ revoked: true });
    }
    return message("Not found.",404);
  }

  if (path[0] !== "events") return message("Not found.", 404);

  if (path.length === 1 && method === "GET") {
    const list = user.platform_role === "platform_administrator"
      ? await rows<DataRow>("SELECT * FROM events ORDER BY starts_at DESC")
      : await rows<DataRow>(`SELECT e.* FROM events e JOIN event_users eu ON eu.event_id=e.id
          WHERE eu.user_id=? AND eu.revoked_at IS NULL ORDER BY e.starts_at DESC`, [user.id]);
    return json(list.map((item) => eventResource(item, user.platform_role === "platform_administrator" || item.created_by === user.id)));
  }

  if (path.length === 1 && method === "POST") {
    if (user.platform_role !== "platform_administrator") return message("Only platform administrators can create events.",403);
    const input = await body(request);
    const required = ["name", "couple_names", "starts_at", "timezone", "venue"];
    const errors = Object.fromEntries(required.filter((key) => !input[key]).map((key) => [key, ["This field is required."]]));
    if (Object.keys(errors).length) return message("The given data was invalid.", 422, errors);
    const result = await execute(`INSERT INTO events (name,couple_names,starts_at,timezone,venue,capacity,created_by)
      VALUES (?,?,?,?,?,?,?)`, [input.name, input.couple_names, postgresDate(input.starts_at), input.timezone, input.venue, input.capacity || null, user.id]);
    await execute("INSERT INTO event_users (event_id,user_id,role) VALUES (?,?,'event_administrator')", [result.insertId, user.id]);
    const event = await row<DataRow>("SELECT * FROM events WHERE id=?", [result.insertId]);
    return json(eventResource(event!), 201);
  }

  const eventId = integer(path[1]);
  if (!Number.isFinite(eventId)) return message("Not found.", 404);
  const access = await requireEvent(user, eventId);
  if (!access) return message("Forbidden.", 403);

  if (path.length === 2 && method === "GET") {
    const event = await row<DataRow>("SELECT * FROM events WHERE id=?", [eventId]);
    return event ? json(eventResource(event, access.role !== "access_officer")) : message("Not found.", 404);
  }

  if (path.length === 2 && method === "PATCH") {
    if (!await requireEvent(user, eventId, true)) return message("Forbidden.", 403);
    const input = await body(request);
    await execute(`UPDATE events SET name=?,couple_names=?,starts_at=?,timezone=?,venue=?,capacity=? WHERE id=?`,
      [input.name, input.couple_names, postgresDate(input.starts_at), input.timezone, input.venue, input.capacity || null, eventId]);
    return json(eventResource((await row<DataRow>("SELECT * FROM events WHERE id=?", [eventId]))!));
  }

  if (["activation", "completion", "cancellation"].includes(path[2]) && method === "POST") {
    if (!await requireEvent(user, eventId, true)) return message("Forbidden.", 403);
    const status = path[2] === "activation" ? "active" : path[2] === "completion" ? "completed" : "cancelled";
    await execute("UPDATE events SET status=? WHERE id=?", [status, eventId]);
    return json(eventResource((await row<DataRow>("SELECT * FROM events WHERE id=?", [eventId]))!));
  }

  if (path[2] === "officers") {
    if (method === "GET" && path.length === 3) {
      return json(await rows<DataRow>(`SELECT eu.id, u.id AS user_id, u.name, u.email, eu.role, eu.entrance,
        CASE WHEN eu.revoked_at IS NULL THEN 'active' ELSE 'revoked' END AS status, eu.revoked_at FROM event_users eu
        JOIN users u ON u.id=eu.user_id WHERE eu.event_id=? AND eu.role='access_officer' ORDER BY u.name`, [eventId]));
    }
    if (method === "POST" && path.length === 3) {
      const input = await body(request);
      if (!input.email || !input.name || !input.password) return message("Name, email and password are required.", 422);
      const { hash } = await import("bcryptjs");
      let officer = await row<DataRow>("SELECT id FROM users WHERE email=?", [String(input.email).toLowerCase()]);
      if (!officer) {
        const created = await execute("INSERT INTO users (name,email,password) VALUES (?,?,?)", [input.name, String(input.email).toLowerCase(), await hash(String(input.password), 12)]);
        officer = { id: created.insertId } as DataRow;
      }
      await execute(`INSERT INTO event_users (event_id,user_id,role,entrance,revoked_at) VALUES (?,?,'access_officer',?,NULL)
        ON CONFLICT (event_id,user_id) DO UPDATE SET role='access_officer',entrance=EXCLUDED.entrance,revoked_at=NULL`, [eventId, officer.id, input.entrance || null]);
      const assignmentRow = await row<DataRow>(`SELECT eu.id,u.id AS user_id,u.name,u.email,eu.role,eu.entrance,'active' AS status,eu.revoked_at
        FROM event_users eu JOIN users u ON u.id=eu.user_id WHERE eu.event_id=? AND eu.user_id=?`, [eventId, officer.id]);
      return json(assignmentRow, 201);
    }
    if (method === "POST" && path.length === 5) {
      await execute(`UPDATE event_users SET revoked_at=${path[4] === "revocation" ? "NOW()" : "NULL"} WHERE id=? AND event_id=?`, [integer(path[3]), eventId]);
      const item = await row<DataRow>(`SELECT eu.id,u.id AS user_id,u.name,u.email,eu.role,eu.entrance,
        CASE WHEN eu.revoked_at IS NULL THEN 'active' ELSE 'revoked' END AS status,eu.revoked_at FROM event_users eu JOIN users u ON u.id=eu.user_id WHERE eu.id=?`, [integer(path[3])]);
      return json(item);
    }
  }

  if (path[2] === "invitees") {
    if (method === "GET" && path.length === 3) {
      const url = new URL(request.url); const page = Math.max(1, integer(url.searchParams.get("page") ?? "1")); const perPage = 20;
      const conditions = ["g.event_id=?"]; const values: unknown[] = [eventId];
      for (const key of ["status", "category", "table_number"]) if (url.searchParams.get(key)) { conditions.push(`g.${key}=?`); values.push(url.searchParams.get(key)); }
      if (url.searchParams.get("search")) { conditions.push("(g.full_name ILIKE ? OR g.phone ILIKE ? OR g.email ILIKE ?)"); const q = `%${url.searchParams.get("search")}%`; values.push(q, q, q); }
      const count = await row<DataRow>(`SELECT COUNT(*) AS total FROM invitees g WHERE ${conditions.join(" AND ")}`, values);
      const list = await rows<DataRow>(`SELECT g.*,i.id AS invitation_id,i.reference,i.status AS invitation_status FROM invitees g
        LEFT JOIN invitations i ON i.invitee_id=g.id WHERE ${conditions.join(" AND ")} ORDER BY g.created_at DESC LIMIT ? OFFSET ?`, [...values, perPage, (page - 1) * perPage]);
      return NextResponse.json({ data: list.map(inviteeResource), meta: { current_page: page, last_page: Math.max(1, Math.ceil(Number(count?.total ?? 0) / perPage)), total: Number(count?.total ?? 0) } });
    }
    if ((method === "POST" && path.length === 3) || (method === "PATCH" && path.length === 4)) {
      const input = await body(request); if (!input.full_name) return message("The given data was invalid.", 422, { full_name: ["Full name is required."] });
      const values = [input.full_name,input.email || null,input.phone || null,input.invited_by || null,input.category || null,input.table_number || null,Number(input.additional_guests ?? 0)];
      let id = integer(path[3]);
      if (method === "POST") { const result = await execute(`INSERT INTO invitees (event_id,full_name,email,phone,invited_by,category,table_number,additional_guests) VALUES (?,?,?,?,?,?,?,?)`, [eventId,...values]); id = result.insertId; }
      else await execute(`UPDATE invitees SET full_name=?,email=?,phone=?,invited_by=?,category=?,table_number=?,additional_guests=? WHERE id=? AND event_id=?`, [...values,id,eventId]);
      const item = await row<DataRow>(`SELECT g.*,i.id AS invitation_id,i.reference,i.status AS invitation_status FROM invitees g LEFT JOIN invitations i ON i.invitee_id=g.id WHERE g.id=?`, [id]);
      return json(inviteeResource(item!), method === "POST" ? 201 : 200);
    }
    if (method === "POST" && path[4] === "cancellation") {
      await execute("UPDATE invitees SET status='cancelled',cancelled_at=NOW() WHERE id=? AND event_id=?", [integer(path[3]),eventId]);
      await execute("UPDATE invitations SET status='cancelled' WHERE invitee_id=?", [integer(path[3])]);
      const item = await row<DataRow>(`SELECT g.*,i.id AS invitation_id,i.reference,i.status AS invitation_status FROM invitees g LEFT JOIN invitations i ON i.invitee_id=g.id WHERE g.id=?`, [integer(path[3])]);
      return json(inviteeResource(item!));
    }
    if (method === "POST" && path[4] === "invitation") return json(await makeInvitation(eventId, integer(path[3])), 201);
  }

  if (path[2] === "admissions") {
    if (method === "POST" && path[3] === "verify") { const input = await body(request); return json(verification(await findInvitation(eventId, String(input.token ?? "")))); }
    if (method === "POST" && path.length === 3) {
      const input = await body(request); const invitation = await findInvitation(eventId, String(input.token ?? ""));
      if (!invitation || invitation.status !== "active" || invitation.guest_status !== "active") return json({ ...verification(invitation), admitted: false });
      return json(await recordAdmission(user,eventId,invitation,"qr",String(input.idempotency_key ?? randomUUID())));
    }
    if (method === "GET" && path[3] === "search") {
      const q = `%${new URL(request.url).searchParams.get("q") ?? ""}%`;
      const list = await rows<DataRow>(`SELECT i.id AS invitation_id,i.reference,g.full_name AS guest_name,g.phone,g.category,g.table_number,g.additional_guests,
        1+g.additional_guests AS admission_allowance,i.status,(a.id IS NOT NULL) AS admitted,a.admitted_at,a.presence_status
        FROM invitations i JOIN invitees g ON g.id=i.invitee_id LEFT JOIN admissions a ON a.invitation_id=i.id
        WHERE i.event_id=? AND (g.full_name ILIKE ? OR g.phone ILIKE ? OR i.reference ILIKE ?) ORDER BY g.full_name LIMIT 30`, [eventId,q,q,q]);
      return json(list);
    }
    if (method === "POST" && path[3] === "manual") { const input = await body(request); const invitation = await findInvitation(eventId,undefined,Number(input.invitation_id)); return invitation ? json(await recordAdmission(user,eventId,invitation,"manual",String(input.idempotency_key ?? randomUUID()))) : message("Invitation not found.",404); }
    if (method === "POST" && (path[3] === "movement" || path[3] === "manual") && path[4] === "status" || method === "POST" && path[3] === "movement") {
      const input = await body(request); const invitation = path[3] === "movement" ? await findInvitation(eventId,String(input.token ?? "")) : await findInvitation(eventId,undefined,Number(input.invitation_id));
      if (!invitation?.admission_id) return message("Guest has not been admitted.",422);
      const action = path[3] === "movement" ? (input.direction === "out" ? "step_out" : "step_in") : String(input.action);
      if (action === "reject") { await execute("INSERT INTO admission_attempts (event_id,invitation_id,officer_id,method,outcome,reason,attempted_at) VALUES (?,?,?,'manual','rejected','Rejected by officer',NOW())",[eventId,invitation.id,user.id]); return json({ guest_name: invitation.full_name,presence_status:invitation.presence_status,message:"Entry rejected." }); }
      const presence = action === "step_out" ? "outside" : "inside"; const outcome = action === "step_out" ? "stepped_out" : "stepped_in";
      await execute("UPDATE admissions SET presence_status=? WHERE invitation_id=?",[presence,invitation.id]);
      await execute("INSERT INTO admission_attempts (event_id,invitation_id,officer_id,method,presence_status,outcome,attempted_at) VALUES (?,?,?,'manual',?,?,NOW())",[eventId,invitation.id,user.id,presence,outcome]);
      return json({ guest_name: invitation.full_name,table_number: invitation.table_number,presence_status:presence,message:presence === "inside" ? "Guest stepped back in." : "Guest stepped out." });
    }
    if (method === "GET" && path[3] === "dashboard") {
      const stats = await row<DataRow>(`SELECT
        (SELECT COUNT(*) FROM invitees WHERE event_id=? AND status='active') active_guests,
        (SELECT COUNT(*) FROM invitations WHERE event_id=? AND status='active') invitations_issued,
        COUNT(*) admitted,COALESCE(SUM(party_size),0) people_admitted,
        COUNT(*) FILTER (WHERE presence_status='inside') currently_inside,COUNT(*) FILTER (WHERE presence_status='outside') currently_outside
        FROM admissions WHERE event_id=?`,[eventId,eventId,eventId]);
      const rejected = await row<DataRow>("SELECT COUNT(*) total FROM admission_attempts WHERE event_id=? AND outcome='rejected'",[eventId]);
      const recent = await rows<DataRow>(`SELECT a.id,g.full_name guest_name,i.reference,g.category,g.table_number,u.name officer_name,a.entrance,a.method,a.admitted_at FROM admissions a JOIN invitations i ON i.id=a.invitation_id JOIN invitees g ON g.id=i.invitee_id LEFT JOIN users u ON u.id=a.officer_id WHERE a.event_id=? ORDER BY a.admitted_at DESC LIMIT 20`,[eventId]);
      return json({ summary: { ...stats, remaining:Number(stats?.invitations_issued ?? 0)-Number(stats?.admitted ?? 0), rejected_attempts:Number(rejected?.total ?? 0) }, recent_admissions:recent, generated_at:new Date().toISOString() });
    }
  }

  if (path[2] === "reports" && path[3] === "admissions") {
    const list = await admissionReport(eventId, new URL(request.url).searchParams);
    if (path[4] === "export") {
      const header = "Guest,Reference,Table,Officer,Entrance,Method,Party size,Presence,Outcome,Reason,Attempted at\n";
      const csv = header + list.map((item) => [item.guest_name,item.reference,item.table_number,item.officer_name,item.entrance,item.method,item.party_size,item.presence_status,item.outcome,item.reason,item.attempted_at].map(csvCell).join(",")).join("\n");
      return new NextResponse(csv,{ headers:{"Content-Type":"text/csv","Content-Disposition":`attachment; filename=admissions-${eventId}.csv`} });
    }
    return json(list);
  }

  if (path[2] === "imports") return handleImports(request,path,eventId);
  if (path[2] === "generations") return handleGenerations(request,path,eventId);
  if (path[2] === "invitations" && path[3] === "email-jobs") {
    if (method === "POST" && !path[4]) return createInvitationEmailJob(request,eventId,user);
    if (method === "GET" && !path[4]) return getLatestInvitationEmailJob(eventId);
    const jobId=integer(path[4]);
    if (method === "GET" && jobId) return getInvitationEmailJob(eventId,jobId);
    if (method === "POST" && jobId && path[5] === "process") return processInvitationEmailJob(eventId,jobId);
  }
  if (path[2] === "invitations" && path[3] === "recovery.csv" && method === "GET") {
    if(!await requireEvent(user,eventId,true))return message("Forbidden.",403);
    return invitationRecoveryCsv(eventId);
  }
  if (path[2] === "card-template" && method === "POST") {
    const form=await request.formData();
    const settings={qr_x:Number(form.get("qr_x")??1225),qr_y:Number(form.get("qr_y")??1920),qr_size:Number(form.get("qr_size")??280)};
    const background=form.get("background");
    if(background instanceof File && background.size>0){
      if(!["image/png","image/jpeg"].includes(background.type)||background.size>10*1024*1024)return message("Background must be a PNG or JPEG no larger than 10 MB.",422);
      await execute(`INSERT INTO card_templates (event_id,background_mime,background_data,settings) VALUES (?,?,?,?)
        ON CONFLICT (event_id) DO UPDATE SET background_mime=EXCLUDED.background_mime,background_data=EXCLUDED.background_data,settings=EXCLUDED.settings`,[eventId,background.type,Buffer.from(await background.arrayBuffer()),JSON.stringify(settings)]);
    }else{
      await execute(`INSERT INTO card_templates (event_id,settings) VALUES (?,?) ON CONFLICT (event_id) DO UPDATE SET settings=EXCLUDED.settings`,[eventId,JSON.stringify(settings)]);
    }
    return json({ saved:true });
  }
  if (path[2] === "invitations" && path[4] === "regeneration" && method === "POST") { const old=await row<DataRow>("SELECT invitee_id FROM invitations WHERE id=? AND event_id=?",[integer(path[3]),eventId]); return old ? json(await makeInvitation(eventId,Number(old.invitee_id),true)) : message("Not found.",404); }
  return message("Not found.",404);
}

async function makeInvitation(eventId:number,inviteeId:number,regenerate=false) {
  const existing=await row<DataRow>("SELECT * FROM invitations WHERE event_id=? AND invitee_id=?",[eventId,inviteeId]);
  if (existing && !regenerate) return existing;
  const reference=`WED-${eventId}-${inviteeId}-${randomBytes(2).toString("hex").toUpperCase()}`; const token=randomBytes(32).toString("base64url");
  if (existing) { await execute("UPDATE invitations SET reference=?,token=?,status='active' WHERE id=?",[reference,token,existing.id]); return { ...existing,reference,token,status:"active" }; }
  const result=await execute("INSERT INTO invitations (event_id,invitee_id,reference,token) VALUES (?,?,?,?)",[eventId,inviteeId,reference,token]);
  return { id:result.insertId,invitee_id:inviteeId,reference,token,status:"active" };
}

async function handleImports(request:NextRequest,path:string[],eventId:number) {
  if (request.method==="GET" && path[3]==="template") { const csv="full_name,email,phone,additional_guests,category,table_number\n"; return new NextResponse(csv,{headers:{"Content-Type":"text/csv","Content-Disposition":"attachment; filename=guest-import-template.csv"}}); }
  if (request.method==="POST" && path.length===3) {
    const form=await request.formData(); const file=form.get("file"); if (!(file instanceof File)) return message("Please select a file.",422);
    const workbook=XLSX.read(await file.arrayBuffer()); const raw=XLSX.utils.sheet_to_json<Record<string,unknown>>(workbook.Sheets[workbook.SheetNames[0]],{defval:null});
    const parsed=[]; let valid=0; let invalid=0; let duplicate=0;
    for (let index=0;index<raw.length;index++) { const data=raw[index]; const errors:Record<string,string[]>={}; if(!String(data.full_name??"").trim()) errors.full_name=["Full name is required."];
      const exists=data.phone ? await row<DataRow>("SELECT id FROM invitees WHERE event_id=? AND phone=?",[eventId,String(data.phone)]) : null; const status=Object.keys(errors).length?"invalid":exists?"duplicate":"valid"; if(status==="valid")valid++;else if(status==="invalid")invalid++;else duplicate++;
      parsed.push({id:index+1,row_number:index+2,data,status,errors,duplicate_of_invitee_id:exists?.id??null}); }
    const summary={valid,invalid,duplicate,imported:0}; const result=await execute("INSERT INTO import_jobs (event_id,original_filename,status,summary,rows_json) VALUES (?,?,'preview_ready',?,?)",[eventId,file.name,JSON.stringify(summary),JSON.stringify(parsed)]);
    return json({id:result.insertId,event_id:eventId,original_filename:file.name,status:"preview_ready",summary,confirmed_at:null,completed_at:null,rows:parsed,created_at:new Date().toISOString()},201);
  }
  const importId=integer(path[3]); const job=await row<DataRow>("SELECT * FROM import_jobs WHERE id=? AND event_id=?",[importId,eventId]); if(!job)return message("Not found.",404);
  if(request.method==="GET")return json(importResource(job));
  if(request.method==="POST"&&path[4]==="confirm") { const importedRows=JSON.parse(String(job.rows_json)) as Array<{data:Record<string,unknown>;status:string}>; let imported=0;
    for(const item of importedRows)if(item.status==="valid"){const data=item.data;await execute("INSERT INTO invitees (event_id,full_name,email,phone,additional_guests,category,table_number) VALUES (?,?,?,?,?,?,?)",[eventId,data.full_name,data.email||null,data.phone||null,Number(data.additional_guests??0),data.category||null,data.table_number||null]);item.status="imported";imported++;}
    const summary={...(typeof job.summary==="string"?JSON.parse(job.summary):job.summary),imported}; await execute("UPDATE import_jobs SET status='completed',summary=?,rows_json=?,confirmed_at=NOW(),completed_at=NOW() WHERE id=?",[JSON.stringify(summary),JSON.stringify(importedRows),importId]);
    return json({...importResource(job),status:"completed",summary,rows:importedRows,confirmed_at:new Date().toISOString(),completed_at:new Date().toISOString()}); }
  return message("Not found.",404);
}

function importResource(job:DataRow){return {...job,summary:typeof job.summary==="string"?JSON.parse(job.summary):job.summary,rows:typeof job.rows_json==="string"?JSON.parse(job.rows_json):job.rows_json,rows_json:undefined};}

async function handleGenerations(request:NextRequest,path:string[],eventId:number){
  if(request.method==="POST"&&path.length===3){const input=await body(request);const selectionProvided=Array.isArray(input.invitee_ids);const requestedIds=selectionProvided ? input.invitee_ids as unknown[] : [];let invitations:DataRow[];
    if(selectionProvided){const ids=Array.from(new Set(requestedIds.map(Number).filter(Number.isInteger)));if(!ids.length)return message("Select at least one guest.",422);const placeholders=ids.map(()=>"?").join(",");const eligible=await rows<DataRow>(`SELECT id FROM invitees WHERE event_id=? AND status='active' AND id IN (${placeholders})`,[eventId,...ids]);if(eligible.length!==ids.length)return message("One or more selected guests are not active members of this event.",422);invitations=await rows<DataRow>(`SELECT * FROM invitations WHERE event_id=? AND invitee_id IN (${placeholders})`,[eventId,...ids]);for(const id of ids)if(!invitations.some(i=>Number(i.invitee_id)===id))await makeInvitation(eventId,id);invitations=await rows<DataRow>(`SELECT * FROM invitations WHERE event_id=? AND invitee_id IN (${placeholders})`,[eventId,...ids]);}
    else {const guests=await rows<DataRow>("SELECT id FROM invitees WHERE event_id=? AND status='active'",[eventId]);for(const guest of guests)await makeInvitation(eventId,Number(guest.id));invitations=await rows<DataRow>("SELECT * FROM invitations WHERE event_id=? AND status='active'",[eventId]);}
    const result=await execute("INSERT INTO generation_jobs (event_id,status,total,completed,invitation_ids) VALUES (?,'completed',?,?,?)",[eventId,invitations.length,invitations.length,JSON.stringify(invitations.map(i=>i.id))]);return json({id:result.insertId,status:"completed",total:invitations.length,completed:invitations.length,failed:0,download_ready:true,failure_details:null},201);}
  const job=await row<DataRow>("SELECT * FROM generation_jobs WHERE id=? AND event_id=?",[integer(path[3]),eventId]);if(!job)return message("Not found.",404);
  if(path[4]==="download"){const ids=(typeof job.invitation_ids==="string"?JSON.parse(job.invitation_ids):job.invitation_ids) as number[];if(!ids.length)return message("No invitations generated.",422);const placeholders=ids.map(()=>"?").join(",");const invitations=await rows<DataRow>(`SELECT i.*,g.full_name,g.table_number,e.name event_name,e.couple_names,e.starts_at,e.venue FROM invitations i JOIN invitees g ON g.id=i.invitee_id JOIN events e ON e.id=i.event_id WHERE i.id IN (${placeholders})`,ids);const zip=new JSZip();
    const template=await row<DataRow>("SELECT background_mime,background_data,settings FROM card_templates WHERE event_id=?",[eventId]);
    const settings=(typeof template?.settings==="string"?JSON.parse(template.settings):template?.settings) as {qr_x?:number;qr_y?:number;qr_size?:number}|undefined;
    const background=template?.background_data ? `data:${template.background_mime};base64,${Buffer.from(template.background_data as Buffer).toString("base64")}` : "/invitation-template-enhanced-v2.png";
    for(const item of invitations){const qr=await QRCode.toDataURL(String(item.token),{width:500,margin:2,errorCorrectionLevel:"H"});const qrX=settings?.qr_x??1225;const qrY=settings?.qr_y??1920;const qrSize=settings?.qr_size??280;zip.file(`${String(item.full_name).replace(/[^a-z0-9]+/gi,"-")}-${item.reference}.html`,`<!doctype html><meta charset="utf-8"><title>${escapeHtml(String(item.full_name))}</title><style>*{box-sizing:border-box}body{margin:0;background:#eee;font-family:system-ui}.card{position:relative;width:1792px;height:2400px;margin:auto;background:#fff;overflow:hidden}.art{width:100%;height:100%;object-fit:cover}.qr{position:absolute;left:${qrX}px;top:${qrY}px;width:${qrSize}px;height:${qrSize}px}.guest{position:absolute;left:565px;top:1970px;width:570px;text-align:center;font-size:30px;font-weight:700;color:#27112b}.reference{position:absolute;left:${qrX}px;top:${qrY+qrSize+10}px;width:${qrSize}px;text-align:center;font-size:16px}@media print{body{background:#fff}.card{width:100vw;height:auto;aspect-ratio:1792/2400}}</style><div class="card"><img class="art" src="${background}"><div class="guest">${escapeHtml(String(item.full_name))}${item.table_number?` · Table ${escapeHtml(String(item.table_number))}`:""}</div><img class="qr" src="${qr}"><div class="reference">${item.reference}</div></div>`);}const content=await zip.generateAsync({type:"uint8array"});return new NextResponse(Buffer.from(content),{headers:{"Content-Type":"application/zip","Content-Disposition":`attachment; filename=invitations-${eventId}.zip`}});}
  return json({id:job.id,status:job.status,total:Number(job.total),completed:Number(job.completed),failed:Number(job.failed),download_ready:job.status==="completed",failure_details:job.failure_details});
}

function emailJobResource(job:DataRow){
  const processed=Number(job.processed);const total=Number(job.total);const sent=Number(job.sent);const failed=Number(job.failed);const skipped=Number(job.skipped);
  return {id:Number(job.id),status:job.status,total,processed,sent,failed,skipped,next_batch_at:job.next_batch_at?postgresDate(job.next_batch_at):null,message:job.status==="completed"?`${sent} invitation emails sent successfully.`:job.status==="partially_completed"?`${sent} sent; ${failed} failed.`:job.status==="failed"?`Email job failed for ${failed} guests.`:`${processed} of ${total} processed · 10 emails every 15 minutes.`};
}

async function createInvitationEmailJob(request:NextRequest,eventId:number,user:SessionUser){
  if(process.env.INVITATION_EMAIL_ENABLED!=="true")return message("Invitation email delivery is temporarily disabled.",503);
  if(!process.env.GMAIL_USER||!process.env.GMAIL_PASSWORD)return message("Email delivery is not configured. Add GMAIL_USER and GMAIL_PASSWORD in Vercel.",503);
  const input=await body(request);const requested=Array.isArray(input.invitee_ids)?input.invitee_ids.map(Number).filter(Number.isInteger):[];const ids=Array.from(new Set(requested));
  if(!ids.length)return message("Select at least one guest.",422);
  const placeholders=ids.map(()=>"?").join(",");
  const guests=await rows<DataRow>(`SELECT g.id,g.email,EXISTS(SELECT 1 FROM invitation_emails m WHERE m.invitee_id=g.id AND m.status='sent') email_already_sent FROM invitees g WHERE g.event_id=? AND g.status='active' AND g.id IN (${placeholders})`,[eventId,...ids]);
  if(guests.length!==ids.length)return message("One or more selected guests are not active members of this event.",422);
  const validEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;const eligible=guests.filter((guest)=>validEmail.test(String(guest.email??""))&&!guest.email_already_sent);let skipped=guests.length-eligible.length;
  if(!eligible.length)return message("None of the selected guests is eligible: their email is missing, invalid, or already sent.",422);
  const subject=String(input.subject??"").trim()||null;
  const created=await execute("INSERT INTO invitation_email_jobs (event_id,created_by,subject,status,total,skipped) VALUES (?,?,?,'pending',?,?)",[eventId,user.id,subject,eligible.length,skipped]);
  const values:unknown[]=[];const itemRows=eligible.map((guest)=>{values.push(created.insertId,guest.id);return "(?,?)";});
  const inserted=await execute(`INSERT INTO invitation_email_job_items (job_id,invitee_id) VALUES ${itemRows.join(",")} ON CONFLICT DO NOTHING`,values);
  skipped+=eligible.length-inserted.rowCount;
  if(!inserted.rowCount){await execute("DELETE FROM invitation_email_jobs WHERE id=?",[created.insertId]);return message("All selected guests are already queued or have already been sent an invitation email.",409);}
  await execute("UPDATE invitation_email_jobs SET total=?,skipped=? WHERE id=?",[inserted.rowCount,skipped,created.insertId]);
  const job=await row<DataRow>("SELECT * FROM invitation_email_jobs WHERE id=?",[created.insertId]);return json(emailJobResource(job!));
}

async function getInvitationEmailJob(eventId:number,jobId:number){
  const job=await row<DataRow>("SELECT * FROM invitation_email_jobs WHERE id=? AND event_id=?",[jobId,eventId]);return job?json(emailJobResource(job)):message("Email job not found.",404);
}

async function getLatestInvitationEmailJob(eventId:number){
  const job=await row<DataRow>("SELECT * FROM invitation_email_jobs WHERE event_id=? ORDER BY created_at DESC LIMIT 1",[eventId]);return json(job?emailJobResource(job):null);
}

async function invitationRecoveryCsv(eventId:number){
  const event=await row<DataRow>("SELECT name FROM events WHERE id=?",[eventId]);if(!event)return message("Event not found.",404);
  const records=await rows<DataRow>(`SELECT g.id guest_id,g.guest_number,g.full_name,g.email,g.phone,g.category,g.table_number,g.table_name,g.additional_guests,g.status guest_status,
    i.id invitation_id,i.reference,i.token,i.status invitation_status,
    mail.status email_status,mail.recipient email_recipient,mail.provider_id gmail_message_id,mail.sent_at email_updated_at,mail.error_message email_error
    FROM invitees g LEFT JOIN invitations i ON i.invitee_id=g.id
    LEFT JOIN LATERAL (SELECT status,recipient,provider_id,sent_at,error_message FROM invitation_emails WHERE invitee_id=g.id ORDER BY sent_at DESC,id DESC LIMIT 1) mail ON TRUE
    WHERE g.event_id=? ORDER BY g.id`,[eventId]);
  const headers=["guest_id","guest_number","full_name","email","phone","category","table_number","table_name","admits","guest_status","invitation_id","invitation_reference","qr_token","invitation_status","email_status","email_recipient","gmail_message_id","email_updated_at","email_error"];
  const lines=[headers.map(csvCell).join(","),...records.map((item)=>[item.guest_id,item.guest_number,item.full_name,item.email,item.phone,item.category,item.table_number,item.table_name,1+Number(item.additional_guests??0),item.guest_status,item.invitation_id,item.reference,item.token,item.invitation_status,item.email_status,item.email_recipient,item.gmail_message_id,item.email_updated_at?postgresDate(item.email_updated_at):"",item.email_error].map(csvCell).join(","))];
  const sent=records.filter((item)=>item.email_status==="sent").length;const slug=String(event.name).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||`event-${eventId}`;
  return new NextResponse(lines.join("\r\n"),{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":`attachment; filename=${slug}-recovery-${sent}-sent.csv`,"Cache-Control":"no-store, private"}});
}

async function processInvitationEmailJob(eventId:number,jobId:number){
  if(process.env.INVITATION_EMAIL_ENABLED!=="true")return message("Invitation email delivery is temporarily disabled.",503);
  const gmailUser=process.env.GMAIL_USER;const gmailPassword=process.env.GMAIL_PASSWORD;if(!gmailUser||!gmailPassword)return message("Email delivery is not configured.",503);
  const job=await row<DataRow>("SELECT * FROM invitation_email_jobs WHERE id=? AND event_id=?",[jobId,eventId]);if(!job)return message("Email job not found.",404);
  if(["completed","partially_completed","failed"].includes(String(job.status)))return json(emailJobResource(job));
  if(new Date(String(job.next_batch_at)).getTime()>Date.now())return json(emailJobResource(job));
  const batchSize=Math.max(1,Math.min(10,Number(job.batch_size??10)));
  const claimed=await transaction(async(client)=>{
    const lock=await client.query<DataRow>("SELECT next_batch_at FROM invitation_email_jobs WHERE id=$1 FOR UPDATE",[jobId]);
    if(new Date(String(lock.rows[0]?.next_batch_at)).getTime()>Date.now())return [];
    const result=await client.query<DataRow>(`UPDATE invitation_email_job_items SET status='processing',attempts=attempts+1,updated_at=CURRENT_TIMESTAMP WHERE id IN (SELECT id FROM invitation_email_job_items WHERE job_id=$1 AND status='pending' ORDER BY id FOR UPDATE SKIP LOCKED LIMIT $2) RETURNING *`,[jobId,batchSize]);
    await client.query("UPDATE invitation_email_jobs SET status='processing',started_at=COALESCE(started_at,CURRENT_TIMESTAMP),next_batch_at=CURRENT_TIMESTAMP+(batch_interval_minutes*INTERVAL '1 minute'),updated_at=CURRENT_TIMESTAMP WHERE id=$1",[jobId]);return result.rows;
  });
  if(claimed.length){
    const inviteeIds=claimed.map((item)=>Number(item.invitee_id));const placeholders=inviteeIds.map(()=>"?").join(",");
    const guests=await rows<DataRow>(`SELECT g.id,g.full_name,g.email,g.table_number,g.additional_guests,e.name event_name,e.couple_names,e.starts_at,e.venue,i.id invitation_id,i.reference,i.token FROM invitees g JOIN events e ON e.id=g.event_id LEFT JOIN invitations i ON i.invitee_id=g.id WHERE g.event_id=? AND g.id IN (${placeholders})`,[eventId,...inviteeIds]);
    const transporter=(await import("nodemailer")).default.createTransport({service:"gmail",pool:true,maxConnections:3,maxMessages:20,auth:{user:gmailUser,pass:gmailPassword}});
    await Promise.all(claimed.map(async(item)=>{const guest=guests.find((entry)=>Number(entry.id)===Number(item.invitee_id));try{
      if(!guest)throw new Error("Guest no longer exists.");if(!guest.invitation_id){const invitation=await makeInvitation(eventId,Number(guest.id));Object.assign(guest,{invitation_id:invitation.id,reference:invitation.reference,token:invitation.token});}
      const admits=1+Number(guest.additional_guests??0);const eventDate=new Date(String(guest.starts_at)).toLocaleString("en-NG",{dateStyle:"full",timeStyle:"short",timeZone:"Africa/Lagos"});const invitationCard=await renderInvitationAttachment(guest);const subject=String(job.subject??"").trim()||"Wedding Invitation SayChis27";
      const info=await transporter.sendMail({from:{name:"SayChis27",address:gmailUser},to:String(guest.email),subject,html:invitationEmailBodyPalette(guest,eventDate,admits),text:`Dear ${guest.full_name}, ${guest.couple_names} joyfully invite you to celebrate their wedding. Please see your personalised invitation attached and present its QR code at the entrance.`,attachments:[{filename:`SayChis27-${guest.reference}.jpg`,content:invitationCard,contentType:"image/jpeg"}]});
      await execute("INSERT INTO invitation_emails (event_id,invitee_id,invitation_id,recipient,provider_id,status) VALUES (?,?,?,?,?,'sent')",[eventId,guest.id,guest.invitation_id,guest.email,info.messageId]);await execute("UPDATE invitation_email_job_items SET status='sent',sent_at=CURRENT_TIMESTAMP,error_message=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?",[item.id]);
    }catch(error){const detail=error instanceof Error?error.message:"Email delivery failed.";await execute("UPDATE invitation_email_job_items SET status='failed',error_message=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",[detail,item.id]);if(guest?.invitation_id)try{await execute("INSERT INTO invitation_emails (event_id,invitee_id,invitation_id,recipient,status,error_message) VALUES (?,?,?,?,'failed',?)",[eventId,guest.id,guest.invitation_id,guest.email,detail]);}catch{}}}));transporter.close();
  }
  const totals=await row<DataRow>(`SELECT COUNT(*) FILTER (WHERE status IN ('sent','failed')) processed,COUNT(*) FILTER (WHERE status='sent') sent,COUNT(*) FILTER (WHERE status='failed') failed,COUNT(*) FILTER (WHERE status IN ('pending','processing')) remaining FROM invitation_email_job_items WHERE job_id=?`,[jobId]);
  const remaining=Number(totals?.remaining??0);const sent=Number(totals?.sent??0);const failed=Number(totals?.failed??0);const status=remaining?"processing":failed===0?"completed":sent===0?"failed":"partially_completed";
  await execute("UPDATE invitation_email_jobs SET status=?,processed=?,sent=?,failed=?,completed_at=CASE WHEN ?=0 THEN CURRENT_TIMESTAMP ELSE completed_at END,updated_at=CURRENT_TIMESTAMP WHERE id=?",[status,Number(totals?.processed??0),sent,failed,remaining,jobId]);
  const updated=await row<DataRow>("SELECT * FROM invitation_email_jobs WHERE id=?",[jobId]);return json(emailJobResource(updated!));
}

// Retained temporarily for backwards compatibility with in-flight deployments.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function sendInvitationEmails(request:NextRequest,eventId:number){
  const gmailUser=process.env.GMAIL_USER;const gmailPassword=process.env.GMAIL_PASSWORD;
  if(!gmailUser||!gmailPassword)return message("Email delivery is not configured. Add GMAIL_USER and GMAIL_PASSWORD in Vercel.",503);
  const input=await body(request);const requested=Array.isArray(input.invitee_ids)?input.invitee_ids.map(Number).filter(Number.isInteger):[];
  const ids=Array.from(new Set(requested));if(!ids.length)return message("Select at least one guest.",422);
  const placeholders=ids.map(()=>"?").join(",");
  const guests=await rows<DataRow>(`SELECT g.id,g.full_name,g.email,g.table_number,g.additional_guests,e.name event_name,e.couple_names,e.starts_at,e.venue,
    i.id invitation_id,i.reference,i.token FROM invitees g JOIN events e ON e.id=g.event_id LEFT JOIN invitations i ON i.invitee_id=g.id
    WHERE g.event_id=? AND g.status='active' AND g.id IN (${placeholders})`,[eventId,...ids]);
  if(guests.length!==ids.length)return message("One or more selected guests are not active members of this event.",422);
  for(const guest of guests)if(!guest.invitation_id){const invitation=await makeInvitation(eventId,Number(guest.id));Object.assign(guest,{invitation_id:invitation.id,reference:invitation.reference,token:invitation.token});}
  const validEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const eligible=guests.filter((guest)=>validEmail.test(String(guest.email??"")));
  const skipped=guests.length-eligible.length;if(!eligible.length)return json({sent:0,skipped,failed:0,message:"None of the selected guests has a valid email address."});
  const subject=String(input.subject??"").trim()||"Wedding Invitation SayChis27";
  const nodemailer=(await import("nodemailer")).default;
  const transporter=nodemailer.createTransport({service:"gmail",pool:true,maxConnections:3,maxMessages:100,auth:{user:gmailUser,pass:gmailPassword}});
  let sent=0;let failed=0;const errors:string[]=[];
  for(let offset=0;offset<eligible.length;offset+=10){const chunk=eligible.slice(offset,offset+10);const results=await Promise.all(chunk.map(async(guest)=>{
    try{const admits=1+Number(guest.additional_guests??0);const invitationCard=await renderInvitationAttachment(guest);const eventDate=new Date(String(guest.starts_at)).toLocaleString("en-NG",{dateStyle:"full",timeStyle:"short",timeZone:"Africa/Lagos"});
      const html=`<!doctype html><html><body style="margin:0;padding:0;background:#fffaf2;font-family:Arial,sans-serif;color:#27112b"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fffaf2"><tr><td align="center" style="padding:28px 12px"><table role="presentation" width="620" cellpadding="0" cellspacing="0" style="max-width:620px;background:#f8ebe7;border:1px solid #c6a15b;border-radius:24px;overflow:hidden"><tr><td style="height:12px;background:#7b1838"></td></tr><tr><td align="center" style="padding:40px 30px 20px"><p style="margin:0 0 12px;color:#a97c3b;font-size:12px;font-weight:bold;letter-spacing:4px;text-transform:uppercase">Together with their families</p><h1 style="margin:0;color:#27112b;font-family:Georgia,serif;font-size:42px;font-weight:normal;line-height:1.15">${escapeHtml(String(guest.couple_names))}</h1><div style="width:72px;height:2px;margin:22px auto;background:#c6a15b"></div><p style="margin:0;color:#7b1838;font-family:Georgia,serif;font-size:24px;font-style:italic">joyfully invite</p><p style="margin:12px 0 0;color:#27112b;font-family:Georgia,serif;font-size:30px;font-weight:bold">${escapeHtml(String(guest.full_name))}</p></td></tr><tr><td align="center" style="padding:8px 30px 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:18px;border:1px solid #ead6cf"><tr><td align="center" style="padding:25px"><p style="margin:0 0 8px;color:#7b1838;font-size:18px;font-weight:bold">${escapeHtml(String(guest.event_name))}</p><p style="margin:0 0 6px;font-size:16px;line-height:1.6"><strong>${escapeHtml(eventDate)}</strong><br>${escapeHtml(String(guest.venue))}</p>${guest.table_number?`<span style="display:inline-block;margin:10px 4px 0;padding:8px 14px;background:#9bc77c;color:#27112b;border-radius:999px;font-size:13px;font-weight:bold">Table ${escapeHtml(String(guest.table_number))}</span>`:""}<span style="display:inline-block;margin:10px 4px 0;padding:8px 14px;background:#c6a15b;color:#27112b;border-radius:999px;font-size:13px;font-weight:bold">Admits ${admits}</span></td></tr></table></td></tr><tr><td align="center" style="padding:0 30px 35px"><p style="margin:0 0 14px;color:#7b1838;font-size:14px;font-weight:bold;letter-spacing:1px;text-transform:uppercase">Your private access code</p><div style="display:inline-block;padding:14px;background:#fff;border:2px solid #27112b;border-radius:16px"><img alt="Invitation QR code" src="cid:invitation-qr-${guest.id}" width="240" height="240" style="display:block"></div><p style="margin:14px 0 0;color:#5e5060;font-size:13px;line-height:1.6">Present this QR code at the entrance.<br>Reference: <strong>${escapeHtml(String(guest.reference))}</strong></p></td></tr><tr><td align="center" style="padding:22px;background:#27112b;color:#f8ebe7"><p style="margin:0;font-family:Georgia,serif;font-size:18px">We cannot wait to celebrate with you.</p><p style="margin:8px 0 0;color:#c6a15b;font-size:12px;letter-spacing:3px;text-transform:uppercase">SayChis27</p></td></tr></table></td></tr></table></body></html>`;
      void html;const emailHtml=invitationEmailBody(guest,eventDate,admits);
      const info=await transporter.sendMail({from:{name:"SayChis27",address:gmailUser},to:String(guest.email),subject,html:emailHtml,text:`Dear ${guest.full_name}, ${guest.couple_names} joyfully invite you to celebrate their wedding. Please see your personalised invitation card attached to this email and present its QR code at the entrance. ${guest.event_name}, ${eventDate}, ${guest.venue}. With love, ${guest.couple_names}.`,attachments:[{filename:`SayChis27-${guest.reference}.jpg`,content:invitationCard,contentType:"image/jpeg"}]});
      await execute("INSERT INTO invitation_emails (event_id,invitee_id,invitation_id,recipient,provider_id,status) VALUES (?,?,?,?,?,'sent')",[eventId,guest.id,guest.invitation_id,guest.email,info.messageId]);return true;
    }catch(error){const detail=error instanceof Error?error.message:"Gmail delivery failed.";errors.push(detail);try{await execute("INSERT INTO invitation_emails (event_id,invitee_id,invitation_id,recipient,status,error_message) VALUES (?,?,?,?,'failed',?)",[eventId,guest.id,guest.invitation_id,guest.email,detail]);}catch{}return false;}}));
    sent+=results.filter(Boolean).length;failed+=results.filter((result)=>!result).length;
  }
  transporter.close();
  return json({sent,skipped,failed,message:failed?`${sent} sent; ${failed} failed. ${errors[0]}`:`${sent} invitation emails sent successfully.`});
}

async function renderInvitationAttachment(guest:DataRow){
  const qr=await QRCode.toBuffer(String(guest.token),{type:"png",width:280,margin:3,errorCorrectionLevel:"H"});
  const name=escapeHtml(String(guest.full_name).slice(0,48));const table=escapeHtml(String(guest.table_number??"To be assigned"));const admits=1+Number(guest.additional_guests??0);const nameSize=name.length>30?36:name.length>22?44:56;
  const details=guest.table_number?`Table No: ${table.toUpperCase()}  •  Admits ${admits}`:`Admits ${admits}`;
  const overlay=Buffer.from(`<svg width="1792" height="2400" xmlns="http://www.w3.org/2000/svg"><rect x="565" y="1960" width="570" height="135" fill="#f8ebe7"/><rect x="1219" y="1914" width="292" height="292" fill="#ffffff"/><style>.guest{font:700 ${nameSize}px Arial,sans-serif;fill:#27112b}.details{font:700 32px Arial,sans-serif;fill:#27112b}</style><text x="860" y="2018" text-anchor="middle" class="guest">${name}</text><text x="860" y="2070" text-anchor="middle" class="details">${details}</text></svg>`);
  return sharp(await invitationTemplate()).resize(1792,2400).modulate({saturation:1.04}).linear(1.08,-10).composite([{input:overlay,left:0,top:0},{input:qr,left:1225,top:1920}]).jpeg({quality:92,chromaSubsampling:"4:4:4",mozjpeg:true}).toBuffer();
}

function invitationEmailBody(guest:DataRow,eventDate:string,admits:number){
  const couples=escapeHtml(String(guest.couple_names));
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f5eee8;color:#27112b;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5eee8"><tr><td align="center" style="padding:38px 12px"><table role="presentation" width="620" cellpadding="0" cellspacing="0" style="max-width:620px;background:#fffaf7;border:1px solid #c6a15b;border-radius:28px;overflow:hidden;box-shadow:0 12px 40px rgba(39,17,43,.10)"><tr><td style="height:11px;background:#7b1838"></td></tr><tr><td align="center" style="padding:45px 38px 31px;background:#f8ebe7"><p style="margin:0 0 16px;color:#a97c3b;font-size:11px;font-weight:bold;letter-spacing:4px;text-transform:uppercase">Together with their families</p><p style="margin:0;color:#7b1838;font:italic 19px Georgia,serif">a celebration of love</p><h1 style="margin:12px 0 0;color:#27112b;font:normal 44px/1.15 Georgia,serif">${couples}</h1><div style="width:76px;height:2px;margin:22px auto 0;background:#c6a15b"></div></td></tr><tr><td align="center" style="padding:35px 42px 12px"><p style="margin:0 0 17px;font-size:17px">Dear <strong>${escapeHtml(String(guest.full_name))}</strong>,</p><p style="margin:0;max-width:490px;color:#5e5060;font:18px/1.75 Georgia,serif">With hearts full of joy, <strong style="color:#7b1838">${couples}</strong> would be truly honoured to have you share in the beauty, laughter and love of their wedding celebration.</p></td></tr><tr><td style="padding:16px 42px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #ead6cf;border-radius:18px"><tr><td align="center" style="padding:24px"><p style="margin:0 0 10px;color:#7b1838;font:700 18px Georgia,serif">${escapeHtml(String(guest.event_name))}</p><p style="margin:0;color:#27112b;font-size:15px;line-height:1.8"><strong>${escapeHtml(eventDate)}</strong><br>${escapeHtml(String(guest.venue))}</p><p style="margin:14px 0 0;color:#a97c3b;font-size:12px;font-weight:bold;letter-spacing:1px">${guest.table_number?`TABLE ${escapeHtml(String(guest.table_number))} &nbsp; • &nbsp; `:""}ADMITS ${admits}</p></td></tr></table></td></tr><tr><td align="center" style="padding:18px 42px 38px"><table role="presentation" cellpadding="0" cellspacing="0" style="background:#7b1838;border-radius:14px"><tr><td align="center" style="padding:16px 24px;color:#fffaf2"><p style="margin:0;font-size:15px;font-weight:bold">Please see your invitation attached</p><p style="margin:7px 0 0;color:#f1d8c8;font-size:13px;line-height:1.55">Save the attached card and present its QR code at the entrance.</p></td></tr></table><p style="margin:27px 0 0;color:#7b1838;font:italic 21px Georgia,serif">With love,<br><strong>${couples}</strong></p></td></tr><tr><td align="center" style="padding:19px;background:#27112b;color:#c6a15b;font-size:10px;letter-spacing:3px;text-transform:uppercase">We cannot wait to celebrate with you</td></tr></table></td></tr></table></body></html>`;
}

function invitationEmailBodyPaletteWithFamilyHeading(guest:DataRow,eventDate:string,admits:number){
  const couples=escapeHtml(String(guest.couple_names));
  const guestName=escapeHtml(String(guest.full_name));
  const eventName=escapeHtml(String(guest.event_name));
  const venue=escapeHtml(String(guest.venue));
  const table=guest.table_number?`TABLE ${escapeHtml(String(guest.table_number))} &nbsp; • &nbsp; `:"";
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f6f0e8;color:#243e32;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f0e8"><tr><td align="center" style="padding:38px 12px"><table role="presentation" width="620" cellpadding="0" cellspacing="0" style="max-width:620px;background:#fffbf4;border:1px solid #c6a15b;border-radius:28px;overflow:hidden;box-shadow:0 12px 40px rgba(57,43,48,.12)"><tr><td style="height:11px;background:#2f7652"></td></tr><tr><td align="center" style="padding:45px 38px 32px;background:#f3e7ed"><p style="margin:0 0 16px;color:#2f7652;font-size:11px;font-weight:bold;letter-spacing:4px;text-transform:uppercase">Together with their families</p><h1 style="margin:0;color:#243e32;font:normal 44px/1.15 Georgia,serif">${couples}</h1><div style="width:76px;height:3px;margin:22px auto 0;background:#c6a15b"></div></td></tr><tr><td align="center" style="padding:35px 42px 13px"><p style="margin:0 0 17px;font-size:17px;color:#243e32">Dear <strong style="color:#9b5a7a">${guestName}</strong>,</p><p style="margin:0;max-width:490px;color:#53675d;font:18px/1.75 Georgia,serif">With hearts full of joy, <strong style="color:#2f7652">${couples}</strong> would be honoured to have you at their wedding celebration.</p></td></tr><tr><td style="padding:16px 42px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #ddc78e;border-radius:18px"><tr><td align="center" style="padding:24px"><p style="margin:0 0 10px;color:#9b5a7a;font:700 18px Georgia,serif">${eventName}</p><p style="margin:0;color:#243e32;font-size:15px;line-height:1.8"><strong>${escapeHtml(eventDate)}</strong><br>${venue}</p><p style="margin:14px 0 0;color:#9b7a2f;font-size:12px;font-weight:bold;letter-spacing:1px">${table}ADMITS ${admits}</p></td></tr></table></td></tr><tr><td align="center" style="padding:18px 42px 38px"><table role="presentation" cellpadding="0" cellspacing="0" style="background:#2f7652;border:1px solid #c6a15b;border-radius:14px"><tr><td align="center" style="padding:17px 25px;color:#fffbf4"><p style="margin:0;font-size:15px;font-weight:bold">Please see your invitation attached</p><p style="margin:7px 0 0;color:#e9dcb9;font-size:13px;line-height:1.55">Save the attached card and present its QR code at the entrance.</p></td></tr></table><p style="margin:27px 0 0;color:#9b5a7a;font:italic 21px Georgia,serif">With love,<br><strong>${couples}</strong></p></td></tr><tr><td align="center" style="padding:19px;background:#9b5a7a;color:#fff3d2;font-size:10px;letter-spacing:3px;text-transform:uppercase;border-top:3px solid #c6a15b">We cannot wait to celebrate with you</td></tr></table></td></tr></table></body></html>`;
}

function invitationEmailBodyPalette(guest:DataRow,eventDate:string,admits:number){
  return invitationEmailBodyPaletteWithFamilyHeading(guest,eventDate,admits)
    .replace(/<p style="margin:0 0 16px;[^>]*>Together with their families<\/p>/," ");
}

async function admissionReport(eventId:number,params:URLSearchParams){const conditions=["t.event_id=?"];const values:unknown[]=[eventId];for(const [key,column] of [["method","t.method"],["outcome","t.outcome"],["entrance","t.entrance"],["officer_id","t.officer_id"]])if(params.get(key)){conditions.push(`${column}=?`);values.push(params.get(key));}if(params.get("from")){conditions.push("t.attempted_at>=?");values.push(postgresDate(params.get("from")));}if(params.get("to")){conditions.push("t.attempted_at<=?");values.push(postgresDate(params.get("to")));}return rows<DataRow>(`SELECT t.id,g.full_name guest_name,i.reference,g.table_number,u.name officer_name,t.entrance,t.method,t.party_size,t.presence_status,t.outcome,t.reason,t.attempted_at FROM admission_attempts t LEFT JOIN invitations i ON i.id=t.invitation_id LEFT JOIN invitees g ON g.id=i.invitee_id LEFT JOIN users u ON u.id=t.officer_id WHERE ${conditions.join(" AND ")} ORDER BY t.attempted_at DESC`,values);}
function csvCell(value:unknown){const text=String(value??"");return `"${text.replaceAll('"','""')}"`;}
function escapeHtml(value:string){return value.replace(/[&<>"']/g,(character)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[character]!);}

export const GET=handle; export const POST=handle; export const PATCH=handle; export const DELETE=handle;
