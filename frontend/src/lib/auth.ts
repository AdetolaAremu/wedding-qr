import "server-only";

import { cookies } from "next/headers";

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

type UserResponse = {
  data: AuthenticatedUser;
};

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const apiUrl = process.env.API_URL ?? "http://localhost:8000";
  const cookieHeader = (await cookies()).toString();

  try {
    const response = await fetch(`${apiUrl}/api/v1/auth/me`, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Cookie: cookieHeader,
        Origin: process.env.FRONTEND_URL ?? "http://localhost:3000",
      },
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as UserResponse;

    return payload.data;
  } catch {
    return null;
  }
}
