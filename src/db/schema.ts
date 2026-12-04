import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const ROLE_NAMES = ["ADMIN", "MANAGER", "MEMBER"] as const;
export type RoleName = (typeof ROLE_NAMES)[number];

export const PERMISSION_NAMES = [
  "members.read",
  "members.create",
  "members.update",
  "members.delete",
  "roles.assign",
  "club.manage",
] as const;
export type PermissionName = (typeof PERMISSION_NAMES)[number];

export const USER_STATUSES = ["active", "inactive"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const MEMBERSHIP_STATUSES = ["pending", "active", "inactive"] as const;
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

// Better Auth core tables. `users` is Better Auth's user model plus `status`;
// password hashes live only in `accounts.password` and never leave this module.
export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    status: text("status", { enum: USER_STATUSES }).notNull().default("active"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("users_email_normalized", sql`${t.email} = lower(btrim(${t.email})) and ${t.email} like '_%@_%'`),
    check("users_name_not_blank", sql`btrim(${t.name}) <> ''`),
    check("users_status_valid", sql`${t.status} in ('active', 'inactive')`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("accounts_user_id_idx").on(t.userId)],
);

export const verifications = pgTable("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const clubs = pgTable(
  "clubs",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("clubs_name_lower_unique").on(sql`lower(${t.name})`),
    check("clubs_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check("clubs_name_not_blank", sql`btrim(${t.name}) <> ''`),
  ],
);

// Roles and permissions are reference data keyed by name; migrations load them.
export const roles = pgTable(
  "roles",
  {
    name: text("name").primaryKey(),
    description: text("description").notNull(),
  },
  (t) => [check("roles_name_format", sql`${t.name} ~ '^[A-Z_]+$'`)],
);

export const permissions = pgTable(
  "permissions",
  {
    name: text("name").primaryKey(),
    description: text("description").notNull(),
  },
  (t) => [check("permissions_name_format", sql`${t.name} ~ '^[a-z]+\\.[a-z]+$'`)],
);

export const rolePermissions = pgTable(
  "role_permissions",
  {
    role: text("role")
      .notNull()
      .references(() => roles.name, { onDelete: "cascade" }),
    permission: text("permission")
      .notNull()
      .references(() => permissions.name, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.role, t.permission] })],
);

export const memberships = pgTable(
  "memberships",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    clubId: text("club_id")
      .notNull()
      .references(() => clubs.id, { onDelete: "restrict" }),
    role: text("role")
      .$type<RoleName>()
      .notNull()
      .references(() => roles.name, { onDelete: "restrict" }),
    status: text("status", { enum: MEMBERSHIP_STATUSES }).notNull().default("pending"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("memberships_user_club_unique").on(t.userId, t.clubId),
    index("memberships_club_status_idx").on(t.clubId, t.status),
    check("memberships_status_valid", sql`${t.status} in ('pending', 'active', 'inactive')`),
  ],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: serial("id").primaryKey(),
    clubId: text("club_id")
      .notNull()
      .references(() => clubs.id, { onDelete: "cascade" }),
    actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetUserId: text("target_user_id").references(() => users.id, { onDelete: "set null" }),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index("audit_log_club_created_idx").on(t.clubId, t.createdAt)],
);

// Invitations for people without an account yet. Only the SHA-256 of the link token is
// stored; the role is always MEMBER and at most one invitation per club and email is open.
export const invitations = pgTable(
  "invitations",
  {
    id: text("id").primaryKey(),
    clubId: text("club_id")
      .notNull()
      .references(() => clubs.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: text("role")
      .$type<RoleName>()
      .notNull()
      .default("MEMBER")
      .references(() => roles.name, { onDelete: "restrict" }),
    tokenHash: text("token_hash").notNull().unique(),
    invitedBy: text("invited_by").references(() => users.id, { onDelete: "set null" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    acceptedBy: text("accepted_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("invitations_open_per_club_email").on(t.clubId, t.email).where(sql`${t.acceptedAt} is null`),
    index("invitations_email_idx").on(t.email),
    check("invitations_email_normalized", sql`${t.email} = lower(btrim(${t.email})) and ${t.email} like '_%@_%'`),
    check("invitations_role_member", sql`${t.role} = 'MEMBER'`),
  ],
);
