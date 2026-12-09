export type Administrator = {
  id: number;
  name: string;
  email: string;
  platform_role: "platform_administrator" | null;
  event_assignments: Array<{ event_id: number; event_name: string }>;
};

export type AdministratorInput = {
  name: string;
  email: string;
  password?: string;
  access_type: "platform" | "events";
  event_ids: number[];
};
