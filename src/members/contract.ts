import type { MembershipStatus, PermissionName, RoleName, UserStatus } from "@/db/schema";

export type { MembershipStatus, PermissionName, RoleName, UserStatus };

/** One row of a club's member directory. */
export interface MemberSummary {
  userId: string;
  name: string;
  email: string;
  image: string | null;
  role: RoleName;
  status: MembershipStatus;
}

/** A global account as exposed to callers: no credentials, no hashes. */
export interface UserSummary {
  id: string;
  name: string;
  email: string;
  status: UserStatus;
}

export interface ClubSummary {
  id: string;
  slug: string;
  name: string;
}

/** A club as seen by one of its members. */
export interface MyClub extends ClubSummary {
  role: RoleName;
  status: MembershipStatus;
}
