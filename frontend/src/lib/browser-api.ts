import type { EventInput, EventRecord, EventStatus } from "@/types/events";
import type { AssignOfficerInput, OfficerAssignment } from "@/types/officers";

export type ApiValidationErrors = Record<string, string[]>;

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly errors: ApiValidationErrors = {},
  ) {
    super(message);
  }
}

type LoginInput = {
  email: string;
  password: string;
  remember: boolean;
};

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

function getCookie(name: string): string | null {
  const prefix = `${name}=`;
  const cookie = document.cookie
    .split("; ")
    .find((value) => value.startsWith(prefix));

  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : null;
}

async function initializeCsrf(): Promise<void> {
  const response = await fetch(`${apiUrl}/sanctum/csrf-cookie`, {
    credentials: "include",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new ApiError("Unable to initialize a secure session.", response.status);
  }
}

async function parseError(response: Response): Promise<ApiError> {
  const fallback = "Something went wrong. Please try again.";

  try {
    const payload = (await response.json()) as {
      message?: string;
      errors?: ApiValidationErrors;
    };

    return new ApiError(
      payload.message ?? fallback,
      response.status,
      payload.errors ?? {},
    );
  } catch {
    return new ApiError(fallback, response.status);
  }
}

async function authenticatedRequest(
  path: string,
  options: RequestInit,
): Promise<Response> {
  await initializeCsrf();
  const csrfToken = getCookie("XSRF-TOKEN");

  if (!csrfToken) {
    throw new ApiError("Unable to verify the secure session.", 419);
  }

  return fetch(`${apiUrl}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-XSRF-TOKEN": csrfToken,
      ...options.headers,
    },
  });
}

export async function login(input: LoginInput): Promise<void> {
  const response = await authenticatedRequest("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw await parseError(response);
  }
}

export async function logout(): Promise<void> {
  const response = await authenticatedRequest("/api/v1/auth/logout", {
    method: "DELETE",
  });

  if (!response.ok && response.status !== 401) {
    throw await parseError(response);
  }
}

async function eventMutation(
  path: string,
  method: "POST" | "PATCH",
  input?: EventInput,
): Promise<EventRecord> {
  const response = await authenticatedRequest(path, {
    method,
    body: input ? JSON.stringify(input) : undefined,
  });

  if (!response.ok) {
    throw await parseError(response);
  }

  const payload = (await response.json()) as { data: EventRecord };

  return payload.data;
}

export function createEvent(input: EventInput): Promise<EventRecord> {
  return eventMutation("/api/v1/events", "POST", input);
}

export function updateEvent(id: number, input: EventInput): Promise<EventRecord> {
  return eventMutation(`/api/v1/events/${id}`, "PATCH", input);
}

export function transitionEvent(
  id: number,
  target: Exclude<EventStatus, "draft">,
): Promise<EventRecord> {
  const resource =
    target === "active"
      ? "activation"
      : target === "completed"
        ? "completion"
        : "cancellation";

  return eventMutation(`/api/v1/events/${id}/${resource}`, "POST");
}

async function officerMutation(
  path: string,
  input?: AssignOfficerInput,
): Promise<OfficerAssignment> {
  const response = await authenticatedRequest(path, {
    method: "POST",
    body: input ? JSON.stringify(input) : undefined,
  });

  if (!response.ok) {
    throw await parseError(response);
  }

  const payload = (await response.json()) as { data: OfficerAssignment };

  return payload.data;
}

export function assignOfficer(eventId: number, input: AssignOfficerInput) {
  return officerMutation(`/api/v1/events/${eventId}/officers`, input);
}

export function setOfficerRevoked(eventId: number, assignmentId: number, revoked: boolean) {
  const operation = revoked ? "revocation" : "restoration";

  return officerMutation(`/api/v1/events/${eventId}/officers/${assignmentId}/${operation}`);
}
