-- Reference data: the three club roles and the permission catalogue.
INSERT INTO "roles" ("name", "description") VALUES
  ('ADMIN', 'Runs the club: members, roles and club settings'),
  ('MANAGER', 'Adds members and approves pending MEMBER requests'),
  ('MEMBER', 'Reads the club directory')
ON CONFLICT ("name") DO NOTHING;
--> statement-breakpoint
INSERT INTO "permissions" ("name", "description") VALUES
  ('members.read', 'See the club member directory'),
  ('members.create', 'Add members to the club'),
  ('members.update', 'Approve pending memberships'),
  ('members.delete', 'Deactivate or remove memberships'),
  ('roles.assign', 'Change the role of a membership'),
  ('club.manage', 'Change club settings')
ON CONFLICT ("name") DO NOTHING;
--> statement-breakpoint
INSERT INTO "role_permissions" ("role", "permission") VALUES
  ('ADMIN', 'members.read'),
  ('ADMIN', 'members.create'),
  ('ADMIN', 'members.update'),
  ('ADMIN', 'members.delete'),
  ('ADMIN', 'roles.assign'),
  ('ADMIN', 'club.manage'),
  ('MANAGER', 'members.read'),
  ('MANAGER', 'members.create'),
  ('MANAGER', 'members.update'),
  ('MEMBER', 'members.read')
ON CONFLICT DO NOTHING;
