export type StaffRole = "admin" | "coordinator";

export interface StaffProfile {
  id: string;
  full_name: string;
  email: string;
  role: StaffRole;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface StaffSession {
  userId: string;
  email: string;
  role: StaffRole;
  profile: StaffProfile;
}
