import "server-only";

import { cookies } from "next/headers";
import type { EventRecord } from "@/types/events";
import type { OfficerAssignment } from "@/types/officers";
import type { Invitee, InviteePagination } from "@/types/invitees";
import type { ImportJob } from "@/types/imports";

type ResourceResponse<T> = { data: T };

async function apiGet<T>(path: string): Promise<T | null> {
  const apiUrl = process.env.API_URL ?? "http://localhost:8000";
  const cookieHeader = (await cookies()).toString();

  try {
    const response = await fetch(`${apiUrl}${path}`, {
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

    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function getEvents(): Promise<EventRecord[] | null> {
  const response = await apiGet<ResourceResponse<EventRecord[]>>("/api/v1/events?per_page=100");

  return response?.data ?? null;
}

export async function getEvent(id: string): Promise<EventRecord | null> {
  const response = await apiGet<ResourceResponse<EventRecord>>(`/api/v1/events/${id}`);

  return response?.data ?? null;
}

export async function getEventOfficers(eventId: string): Promise<OfficerAssignment[] | null> {
  const response = await apiGet<ResourceResponse<OfficerAssignment[]>>(
    `/api/v1/events/${eventId}/officers`,
  );

  return response?.data ?? null;
}

export async function getEventInvitees(
  eventId: string,
  filters: Record<string, string | undefined>,
): Promise<{ invitees: Invitee[]; pagination: InviteePagination } | null> {
  const params = new URLSearchParams({ per_page: "20" });
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  const response = await apiGet<ResourceResponse<Invitee[]> & { meta: InviteePagination }>(
    `/api/v1/events/${eventId}/invitees?${params.toString()}`,
  );

  return response ? { invitees: response.data, pagination: response.meta } : null;
}

export async function getImportJob(
  eventId: string,
  importId: string,
): Promise<ImportJob | null> {
  const response = await apiGet<ResourceResponse<ImportJob>>(
    `/api/v1/events/${eventId}/imports/${importId}`,
  );

  return response?.data ?? null;
}
