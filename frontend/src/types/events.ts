export type EventStatus = "draft" | "active" | "completed" | "cancelled";

export type EventRecord = {
  id: number;
  name: string;
  couple_names: string;
  starts_at: string;
  timezone: string;
  venue: string;
  status: EventStatus;
  capacity: number | null;
  banner_path: string | null;
  permissions: {
    update: boolean;
    manage_lifecycle: boolean;
  };
  created_at: string;
  updated_at: string;
};

export type EventInput = {
  name: string;
  couple_names: string;
  starts_at: string;
  timezone: string;
  venue: string;
  capacity: number | null;
};
