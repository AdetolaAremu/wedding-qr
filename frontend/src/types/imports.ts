export type ImportRowStatus = "valid" | "invalid" | "duplicate" | "imported";

export type ImportRow = {
  id: number;
  row_number: number;
  data: {
    full_name: string | null;
    email?: string | null;
    phone: string | null;
    additional_guests?: string | null;
    category: string | null;
    table_number: string | null;
  };
  status: ImportRowStatus;
  errors: Record<string, string[]>;
  duplicate_of_invitee_id: number | null;
};

export type ImportJob = {
  id: number;
  event_id: number;
  original_filename: string;
  status: "uploaded" | "preview_ready" | "confirmed" | "processing" | "completed" | "failed";
  summary: {
    valid: number;
    invalid: number;
    duplicate: number;
    imported: number;
  };
  confirmed_at: string | null;
  completed_at: string | null;
  rows?: ImportRow[];
  created_at: string;
};
