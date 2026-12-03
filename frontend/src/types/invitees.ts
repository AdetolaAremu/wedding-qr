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
  invitation: {
    reference: string;
    status: "active" | "cancelled";
  } | null;
  created_at: string;
  updated_at: string;
};

export type InviteePagination = {
  current_page: number;
  last_page: number;
  total: number;
};

export type InviteeInput = {
  full_name: string;
  phone: string;
  category: string;
  table_number: string;
};
