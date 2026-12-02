export type OfficerAssignment = {
  id: number;
  user_id: number;
  name: string;
  email: string;
  role: "access_officer";
  entrance: string | null;
  status: "active" | "revoked";
  revoked_at: string | null;
};

export type AssignOfficerInput = {
  name: string;
  email: string;
  password: string;
  entrance: string;
};
