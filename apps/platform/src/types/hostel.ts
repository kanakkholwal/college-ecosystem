import type { OUTPASS_STATUS, REASONS } from "~/constants/hostel.outpass";

export type HostelStaffRole = "warden" | "mmca" | "assistant_warden";

export interface RawHostelType {
  name: string;
  slug: string;
  gender: "male" | "female" | "guest_hostel";
  administrators: {
    name: string;
    email: string;
    role: HostelStaffRole;
    userId: string | null;
  }[];
  warden: {
    name: string;
    email: string;
    userId: string | null;
  };
  createdAt?: Date;
  updatedAt?: Date;
}

export interface HostelType extends RawHostelType {
  _id: string;
}

export type HostelRef = {
  _id: string;
  name: string;
  slug: string;
  gender: HostelType["gender"];
};

export interface rawHostelStudentType {
  rollNumber: string;
  userId: string | null;
  name: string;
  email: string;
  gender: "male" | "female" | "not_specified";
  position: string;
  hostelId: string | null;
  hostelSlug: string | null;
  roomNumber: string;
  phoneNumber?: string | null;
  banned: boolean;
  bannedTill?: Date | null;
  bannedReason?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
  cgpi?: number;
}

export type HostelStudentType = Omit<rawHostelStudentType, "hostelId"> & {
  hostelId: HostelRef | null;
  _id: string;
};

export type HostelStudentJson = rawHostelStudentType & { _id: string };

export interface rawOutPassType {
  roomNumber: string;
  address: string;
  reason: (typeof REASONS)[number];
  expectedOutTime: Date;
  expectedInTime: Date;
  actualOutTime: Date | null;
  actualInTime: Date | null;
  status: (typeof OUTPASS_STATUS)[number];
  validTill: Date | null;
  rejectionReason?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: Date | null;
  exitLoggedBy?: string | null;
  entryLoggedBy?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type OutPassType = rawOutPassType & {
  student: { _id: string; name: string; email: string; rollNumber: string };
  hostel: HostelRef;
  _id: string;
};

// Mirrors the one_open_outpass_per_student partial index; unused approved passes never leave "approved".
export const OPEN_OUTPASS_STATUSES = ["pending", "in_use"] as const;

export interface HostelRoomJson {
  _id: string;
  roomNumber: string;
  capacity: number;
  occupied_seats: number;
  isLocked: boolean;
  hostel: string;
  hostStudent?: string | { name: string; rollNumber: string; email: string };
}
