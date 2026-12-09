export type InviteeStatus = "active" | "cancelled";

export type Invitee = {
  id: number;
  event_id: number;
  guest_number: string | null;
  full_name: string;
  submitted_at: string | null;
  email: string | null;
  phone: string | null;
  attending: boolean | null;
  rsvp_status: string | null;
  additional_guests: number;
  admission_allowance: number;
  comments: string | null;
  invited_by: string | null;
  whose_guest: string | null;
  category: string | null;
  table_number: string | null;
  table_name: string | null;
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
  email: string;
  phone: string;
  invited_by: string;
  category: string;
  table_number: string;
  additional_guests: number;
};

export type InvitationCandidate = {
  id: number;
  guest_number: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  category: string | null;
  rsvp_status: string | null;
  table_number: string | null;
  table_name: string | null;
  invitation_id: number | null;
  email_sent_at: string | null;
};
