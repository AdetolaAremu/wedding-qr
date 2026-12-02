export type InviteeStatus = "active" | "cancelled";

export type Invitee = {
  id: number;
  event_id: number;
  full_name: string;
  phone: string | null;
  category: string | null;
  table_number: string | null;
  status: InviteeStatus;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
};

export type InviteeInput = {
  full_name: string;
  phone: string;
  category: string;
  table_number: string;
};
