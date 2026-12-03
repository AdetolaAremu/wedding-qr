export type InviteeStatus = "active" | "cancelled";

export type Invitee = {
  id: number;
  event_id: number;
  full_name: string;
  submitted_at: string | null;
  email: string | null;
  phone: string | null;
  attending: boolean | null;
  plus_one: boolean;
  comments: string | null;
  invited_by: string | null;
  whose_guest: string | null;
  category: string | null;
  table_number: string | null;
  status: InviteeStatus;
  cancelled_at: string | null;
  invitation: {
    id: number;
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
  plus_one: boolean;
};
