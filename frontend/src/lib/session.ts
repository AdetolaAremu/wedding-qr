import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { io } from "next/cache";
import type { QueryResultRow } from "pg";
import { row } from "@/lib/db";

export const sessionCookie = "wedding_session";

type SessionPayload = { userId: number; expiresAt: number };

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("AUTH_SECRET must contain at least 32 characters.");
  return value;
}

function signature(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function createSessionToken(userId: number, remember = false): string {
  const payload = Buffer.from(JSON.stringify({
    userId,
    expiresAt: Date.now() + (remember ? 30 : 1) * 24 * 60 * 60 * 1000,
  } satisfies SessionPayload)).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

function readToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const [payload, supplied] = token.split(".");
  if (!payload || !supplied) return null;
  const expected = signature(payload);
  const suppliedBuffer = Buffer.from(supplied);
  const expectedBuffer = Buffer.from(expected);
  if (suppliedBuffer.length !== expectedBuffer.length || !timingSafeEqual(suppliedBuffer, expectedBuffer)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString()) as SessionPayload;
    return parsed.expiresAt > Date.now() ? parsed : null;
  } catch {
    return null;
  }
}

export type SessionUser = QueryResultRow & {
  id: number;
  name: string;
  email: string;
  platform_role: "platform_administrator" | null;
};

export async function currentUser(): Promise<SessionUser | null> {
  await io();
  const token = (await cookies()).get(sessionCookie)?.value;
  const session = readToken(token);
  if (!session) return null;
  return row<SessionUser>("SELECT id, name, email, platform_role FROM users WHERE id = ?", [session.userId]);
}
