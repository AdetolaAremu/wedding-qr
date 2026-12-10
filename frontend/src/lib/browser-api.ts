import type { EventInput, EventRecord, EventStatus } from "@/types/events";
import type { AssignOfficerInput, OfficerAssignment } from "@/types/officers";
import type { Invitee, InviteeInput } from "@/types/invitees";
import type { ImportJob } from "@/types/imports";
import type { Administrator, AdministratorInput } from "@/types/admins";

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

const apiUrl = "";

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
  return fetch(`${apiUrl}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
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

export async function saveAdministrator(input: AdministratorInput, id?: number): Promise<Administrator> {
  const response = await authenticatedRequest(`/api/v1/admins${id ? `/${id}` : ""}`, {
    method: id ? "PATCH" : "POST",
    body: JSON.stringify(input),
  });
  if (!response.ok) throw await parseError(response);
  return ((await response.json()) as { data: Administrator }).data;
}

export async function revokeAdministrator(id: number): Promise<void> {
  const response = await authenticatedRequest(`/api/v1/admins/${id}`, { method: "DELETE" });
  if (!response.ok) throw await parseError(response);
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

export async function saveInvitee(
  eventId: number,
  input: InviteeInput,
  inviteeId?: number,
): Promise<Invitee> {
  const response = await authenticatedRequest(
    `/api/v1/events/${eventId}/invitees${inviteeId ? `/${inviteeId}` : ""}`,
    {
      method: inviteeId ? "PATCH" : "POST",
      body: JSON.stringify({
        ...input,
        email: input.email || null,
        phone: input.phone || null,
        invited_by: input.invited_by || null,
        category: input.category || null,
        table_number: input.table_number || null,
        additional_guests: input.additional_guests,
      }),
    },
  );

  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { data: Invitee };
  return payload.data;
}

export async function cancelInvitee(
  eventId: number,
  inviteeId: number,
): Promise<Invitee> {
  const response = await authenticatedRequest(
    `/api/v1/events/${eventId}/invitees/${inviteeId}/cancellation`,
    { method: "POST" },
  );

  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { data: Invitee };
  return payload.data;
}

export async function uploadGuestImport(eventId: number, file: File): Promise<ImportJob> {
  const form = new FormData();
  form.append("file", file);
  const response = await authenticatedRequest(
    `/api/v1/events/${eventId}/imports`,
    { method: "POST", body: form },
  );

  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { data: ImportJob };
  return payload.data;
}

export async function confirmGuestImport(eventId: number, importId: number): Promise<ImportJob> {
  const response = await authenticatedRequest(
    `/api/v1/events/${eventId}/imports/${importId}/confirm`,
    { method: "POST" },
  );

  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { data: ImportJob };
  return payload.data;
}

export type GeneratedInvitation = {
  id: number;
  invitee_id: number;
  reference: string;
  status: "active" | "cancelled";
  token: string;
};

export async function generateInvitation(
  eventId: number,
  inviteeId: number,
): Promise<GeneratedInvitation> {
  const response = await authenticatedRequest(
    `/api/v1/events/${eventId}/invitees/${inviteeId}/invitation`,
    { method: "POST" },
  );

  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { data: GeneratedInvitation };
  return payload.data;
}

export type InvitationVerification = {
  valid: boolean;
  reason: string | null;
  message: string;
  invitation_id: number | null;
  reference: string | null;
  guest_name: string | null;
  category: string | null;
  table_number: string | null;
  admitted: boolean;
  admitted_at: string | null;
  presence_status: "inside" | "outside" | null;
  admission_allowance: number;
};

export type AdmissionResult = {
  admitted: boolean;
  idempotent: boolean;
  reason: string | null;
  message: string;
  invitation_id: number | null;
  reference: string | null;
  guest_name: string | null;
  category: string | null;
  table_number: string | null;
  admitted_at: string | null;
  party_size: number;
  presence_status: "inside" | "outside" | null;
};

export async function recordGuestMovement(eventId: number, token: string, direction: "in" | "out") {
  const response = await authenticatedRequest(`/api/v1/events/${eventId}/admissions/movement`, {
    method: "POST",
    body: JSON.stringify({ token, direction }),
  });
  if (!response.ok) throw await parseError(response);
  return (await response.json()) as { data: { guest_name: string; table_number: string | null; presence_status: "inside" | "outside"; message: string } };
}

export async function verifyInvitation(
  eventId: number,
  token: string,
): Promise<InvitationVerification> {
  const response = await authenticatedRequest(
    `/api/v1/events/${eventId}/admissions/verify`,
    { method: "POST", body: JSON.stringify({ token }) },
  );

  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { data: InvitationVerification };
  return payload.data;
}

export async function admitInvitation(
  eventId: number,
  token: string,
  idempotencyKey: string,
): Promise<AdmissionResult> {
  const response = await authenticatedRequest(
    `/api/v1/events/${eventId}/admissions`,
    {
      method: "POST",
      body: JSON.stringify({ token, idempotency_key: idempotencyKey }),
    },
  );

  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { data: AdmissionResult };
  return payload.data;
}

export type AdmissionGuest = {
  invitation_id: number;
  reference: string;
  guest_name: string;
  phone: string | null;
  category: string | null;
  table_number: string | null;
  additional_guests: number;
  admission_allowance: number;
  status: "active" | "cancelled";
  admitted: boolean;
  admitted_at: string | null;
  presence_status: "inside" | "outside" | null;
};

export type AdmissionDashboard = {
  summary: {
    active_guests: number;
    invitations_issued: number;
    admitted: number;
    people_admitted: number;
    currently_inside: number;
    currently_outside: number;
    remaining: number;
    rejected_attempts: number;
  };
  recent_admissions: Array<{
    id: number;
    guest_name: string;
    reference: string;
    category: string | null;
    table_number: string | null;
    officer_name: string | null;
    entrance: string | null;
    method: "qr" | "manual";
    admitted_at: string;
  }>;
  generated_at: string;
};

export async function searchAdmissionGuests(eventId: number, search: string): Promise<AdmissionGuest[]> {
  const response = await authenticatedRequest(
    `/api/v1/events/${eventId}/admissions/search?q=${encodeURIComponent(search)}`,
    { method: "GET" },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { data: AdmissionGuest[] };
  return payload.data;
}

export async function admitGuestManually(eventId: number, invitationId: number): Promise<AdmissionResult> {
  const response = await authenticatedRequest(
    `/api/v1/events/${eventId}/admissions/manual`,
    {
      method: "POST",
      body: JSON.stringify({ invitation_id: invitationId, idempotency_key: crypto.randomUUID() }),
    },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { data: AdmissionResult };
  return payload.data;
}

export async function updateManualAdmissionStatus(eventId: number, invitationId: number, action: "step_out" | "step_in" | "reject") {
  const response = await authenticatedRequest(`/api/v1/events/${eventId}/admissions/manual/status`, {
    method: "POST",
    body: JSON.stringify({ invitation_id: invitationId, action }),
  });
  if (!response.ok) throw await parseError(response);
  return (await response.json()) as { data: { guest_name: string; presence_status: "inside" | "outside" | null; message: string } };
}

export async function getAdmissionDashboard(eventId: number): Promise<AdmissionDashboard> {
  const response = await authenticatedRequest(
    `/api/v1/events/${eventId}/admissions/dashboard`,
    { method: "GET" },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { data: AdmissionDashboard };
  return payload.data;
}

export type GenerationJob = {
  id: number;
  status: "pending" | "processing" | "completed" | "partially_completed" | "failed";
  total: number;
  completed: number;
  failed: number;
  download_ready: boolean;
  failure_details: Array<{ invitee_id: number; message: string }> | null;
};

export async function startCardGeneration(eventId: number, inviteeIds?: number[]): Promise<GenerationJob> {
  const response = await authenticatedRequest(`/api/v1/events/${eventId}/generations`, {
    method: "POST",
    body: JSON.stringify(inviteeIds ? { invitee_ids: inviteeIds } : {}),
  });
  if (!response.ok) throw await parseError(response);
  return ((await response.json()) as { data: GenerationJob }).data;
}

export type InvitationEmailJob = {
  id: number;
  status: "pending" | "processing" | "completed" | "partially_completed" | "failed";
  total: number;
  processed: number;
  sent: number;
  failed: number;
  skipped: number;
  next_batch_at: string | null;
  message: string;
};

export async function startInvitationEmailJob(eventId: number, inviteeIds: number[], subject?: string): Promise<InvitationEmailJob> {
  const response = await authenticatedRequest(`/api/v1/events/${eventId}/invitations/email-jobs`, {
    method: "POST", body: JSON.stringify({ invitee_ids: inviteeIds, subject }),
  });
  if (!response.ok) throw await parseError(response);
  return ((await response.json()) as { data: InvitationEmailJob }).data;
}

export async function processInvitationEmailJob(eventId: number, jobId: number): Promise<InvitationEmailJob> {
  const response = await authenticatedRequest(`/api/v1/events/${eventId}/invitations/email-jobs/${jobId}/process`, { method: "POST" });
  if (!response.ok) throw await parseError(response);
  return ((await response.json()) as { data: InvitationEmailJob }).data;
}

export async function getLatestInvitationEmailJob(eventId: number): Promise<InvitationEmailJob | null> {
  const response = await authenticatedRequest(`/api/v1/events/${eventId}/invitations/email-jobs`, { method: "GET" });
  if (!response.ok) throw await parseError(response);
  return ((await response.json()) as { data: InvitationEmailJob | null }).data;
}

export async function downloadInvitationRecoveryCsv(eventId: number): Promise<void> {
  const response = await authenticatedRequest(`/api/v1/events/${eventId}/invitations/recovery.csv`, { method: "GET" });
  if (!response.ok) throw await parseError(response);
  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") ?? "";
  const filename = disposition.match(/filename=([^;]+)/i)?.[1]?.replaceAll('"', "") ?? `event-${eventId}-recovery.csv`;
  const url = URL.createObjectURL(blob);const link = document.createElement("a");link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
}

export async function getGeneration(eventId: number, generationId: number): Promise<GenerationJob> {
  const response = await authenticatedRequest(`/api/v1/events/${eventId}/generations/${generationId}`, { method: "GET" });
  if (!response.ok) throw await parseError(response);
  return ((await response.json()) as { data: GenerationJob }).data;
}

export async function saveCardTemplate(eventId: number, input: FormData): Promise<void> {
  const response = await authenticatedRequest(`/api/v1/events/${eventId}/card-template`, { method: "POST", body: input });
  if (!response.ok) throw await parseError(response);
}

export async function regenerateInvitation(eventId: number, invitationId: number): Promise<GeneratedInvitation> {
  const response = await authenticatedRequest(`/api/v1/events/${eventId}/invitations/${invitationId}/regeneration`, { method: "POST" });
  if (!response.ok) throw await parseError(response);
  return ((await response.json()) as { data: GeneratedInvitation }).data;
}

export type AdmissionReportRow = {
  id: number;
  guest_name: string | null;
  reference: string | null;
  table_number: string | null;
  officer_name: string | null;
  entrance: string | null;
  method: "qr" | "manual";
  party_size: number | null;
  presence_status: "inside" | "outside" | null;
  outcome: "admitted" | "rejected" | "stepped_out" | "stepped_in";
  reason: string | null;
  attempted_at: string;
};

export async function getAdmissionReport(eventId: number, filters: URLSearchParams): Promise<AdmissionReportRow[]> {
  const response = await authenticatedRequest(`/api/v1/events/${eventId}/reports/admissions?${filters.toString()}`, { method: "GET" });
  if (!response.ok) throw await parseError(response);
  return ((await response.json()) as { data: AdmissionReportRow[] }).data;
}
