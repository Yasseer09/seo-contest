# Spec Delta: club-membership

## Purpose

Stores each club's members with one role per membership and decides, from the database, what an identity may read or change in a given club.

## ADDED Requirements

### Requirement: Relational member model
The system SHALL store users, clubs, memberships, roles, permissions and role_permissions, enforce every reference with a foreign key, and hold a user's role in a club on their membership. The database SHALL reject a duplicate email after normalization (trimmed, lowercase), a second membership for the same user and club, a duplicate role/permission pair, and any status outside membership `pending|active|inactive` or user `active|inactive`.

#### Scenario: Foreign keys are enforced
- **WHEN** a membership is written for a user id or club id that does not exist
- **THEN** the database rejects the write

#### Scenario: Email is stored normalized and unique
- **WHEN** a user is created with email `  Ana.Ruiz@Example.TEST ` and then another with `ana.ruiz@example.test`
- **THEN** the first is stored as `ana.ruiz@example.test`
- **AND** the second fails with CONFLICT

#### Scenario: One membership per user and club
- **WHEN** a second membership is written for a user and club that already have one
- **THEN** the database rejects the write

#### Scenario: Invalid status is rejected
- **WHEN** a membership is written with status `banned`, or a user with status `deleted`
- **THEN** the database rejects the write

#### Scenario: Duplicate role permission is rejected
- **WHEN** the pair (MEMBER, members.read) is inserted a second time
- **THEN** the database rejects the write

### Requirement: Fixed role permission matrix
The system SHALL define exactly three roles: ADMIN with members.read, members.create, members.update, members.delete, roles.assign and club.manage; MANAGER with members.read, members.create and members.update; MEMBER with members.read.

#### Scenario: Active ADMIN gets all six permissions
- **WHEN** `getPermissions` is called for an active user with an active ADMIN membership in the club
- **THEN** it returns exactly members.read, members.create, members.update, members.delete, roles.assign and club.manage

#### Scenario: Active MANAGER gets read, create and update
- **WHEN** `getPermissions` is called for an active user with an active MANAGER membership
- **THEN** it returns exactly members.read, members.create and members.update

#### Scenario: Active MEMBER gets read only
- **WHEN** `getPermissions` is called for an active user with an active MEMBER membership
- **THEN** it returns exactly members.read

### Requirement: Permission queries
`getPermissions(actorId, clubId)` SHALL return the permissions of the actor's role in that club, read from the database on every call. It SHALL return an empty set when the actor's account is inactive or their membership in the club is missing, pending or inactive. `hasPermission(actorId, clubId, permission)` SHALL return true only when the permission is in that set.

#### Scenario: Inactive account grants no permissions
- **GIVEN** a user with an active ADMIN membership whose account status is inactive
- **WHEN** `getPermissions` and `hasPermission(…, "members.read")` are called for that club
- **THEN** they return an empty list and false

#### Scenario: Pending membership grants no permissions
- **WHEN** `getPermissions` is called for a user whose membership in the club is pending
- **THEN** it returns an empty list

#### Scenario: Inactive membership grants no permissions
- **WHEN** `getPermissions` is called for a user whose membership in the club is inactive
- **THEN** it returns an empty list

#### Scenario: Missing membership grants no permissions
- **WHEN** `getPermissions` is called for a club where the actor has no membership, or for a club id that does not exist
- **THEN** it returns an empty list

#### Scenario: Role change applies on the next call
- **WHEN** an actor's role in a club changes from MANAGER to MEMBER
- **THEN** the next `hasPermission(actor, club, "members.create")` returns false

### Requirement: Club-scoped authorization
Every member read or write SHALL check the actor's permission in the requested club before looking up the target, and SHALL look up the target membership inside that club only. A caller lacking the permission SHALL get ACCESS_DENIED whether or not the target exists. A target with no membership in that club SHALL give NOT_FOUND.

#### Scenario: Admin of one club is denied in another
- **GIVEN** a user who is ADMIN in Robótica and has no membership in Inteligencia Artificial
- **WHEN** they call `assignRole` for a member of Inteligencia Artificial
- **THEN** the call fails with ACCESS_DENIED
- **AND** the target's role is unchanged

#### Scenario: Missing target in a forbidden club is denied
- **WHEN** an actor without members.update in a club calls `approveMembership` for a user id that does not exist
- **THEN** the call fails with ACCESS_DENIED, not NOT_FOUND

#### Scenario: Target from another club is not found
- **GIVEN** an ADMIN of Robótica and a user whose only membership is in Ciberseguridad
- **WHEN** the ADMIN calls `removeMember` for that user in Robótica
- **THEN** the call fails with NOT_FOUND
- **AND** the Ciberseguridad membership is unchanged

### Requirement: Member listing
`listMembers(actorId, clubId, {role?, status?, search?})` SHALL require members.read and return only that club's memberships as `{userId, name, email, role, status}`, where status is the membership status. `role` and `status` SHALL filter by exact value; `search` SHALL match a case-insensitive substring of the name or the email.

#### Scenario: Filter by role
- **WHEN** `listMembers` is called with role MANAGER
- **THEN** only the club's MANAGER memberships are returned

#### Scenario: Filter by status
- **WHEN** `listMembers` is called with status pending
- **THEN** only the club's pending memberships are returned

#### Scenario: Search by name or email
- **WHEN** `listMembers` is called with search `RUIZ`
- **THEN** it returns the club's members whose name or email contains `ruiz` in any letter case

#### Scenario: Listing stays inside the club
- **WHEN** `listMembers` is called for Robótica
- **THEN** no membership from another club is returned

### Requirement: No credentials in public results
No public function SHALL return password hashes, session tokens or any other credential. User data in results SHALL be limited to id, name, email and status.

#### Scenario: Results never expose credentials
- **WHEN** `listMembers`, `getUser` or `listMyClubs` return user data
- **THEN** each returned object holds only its documented fields
- **AND** no value comes from the account, session or verification tables

### Requirement: User records
`createUser` SHALL store a user with a normalized email and status active, failing with CONFLICT on a duplicate email and INVALID_INPUT on malformed input. `getUser(actorId, userId)` SHALL return the user only to that same user or to an actor holding members.read in a club where the user has a membership; any other caller SHALL get ACCESS_DENIED.

#### Scenario: Malformed email is rejected
- **WHEN** `createUser` is called with email `not-an-email`
- **THEN** it fails with INVALID_INPUT and no user is stored

#### Scenario: Unrelated user cannot read a profile
- **GIVEN** two users who share no club
- **WHEN** one calls `getUser` for the other
- **THEN** the call fails with ACCESS_DENIED

### Requirement: Club creation with first admin
`createClub(actorId, {name})` SHALL create the club and an active ADMIN membership for the actor in one transaction; if either write fails, neither SHALL persist. The actor SHALL have an active account. Club names SHALL be unique ignoring letter case, and a duplicate SHALL fail with CONFLICT.

#### Scenario: Creator becomes the first admin
- **WHEN** an active user creates club `Astronomía`
- **THEN** the club exists
- **AND** the user holds an active ADMIN membership in it

#### Scenario: Club creation is atomic
- **WHEN** the ADMIN membership cannot be written during `createClub`
- **THEN** no club row remains

#### Scenario: Duplicate club name conflicts
- **WHEN** a club named `robótica` is created while `Robótica` exists
- **THEN** the call fails with CONFLICT

#### Scenario: Inactive account cannot create a club
- **WHEN** a user whose account is inactive calls `createClub`
- **THEN** the call fails with ACCESS_DENIED and no club is created

### Requirement: Club reads
`getClub(clubId)` and `getClubBySlug(slug)` SHALL return only the public fields `{id, slug, name}` to any caller, because the public website lists clubs and joining needs them, and SHALL fail with NOT_FOUND for an unknown club. `listMyClubs(actorId)` SHALL return every membership of the actor, in any status, as `{id, slug, name, role, status}`, and nothing else.

#### Scenario: Club reads expose public fields only
- **WHEN** anyone calls `getClub` for an existing club
- **THEN** the result has exactly `id`, `slug` and `name`
- **AND** an unknown club id fails with NOT_FOUND

#### Scenario: User lists own clubs
- **GIVEN** a user who is ADMIN in Robótica and MEMBER in Ciberseguridad
- **WHEN** they call `listMyClubs`
- **THEN** it returns exactly those two memberships with their roles and statuses

### Requirement: Adding and requesting membership
`addMember(actorId, clubId, userId)` SHALL require members.create and create an active membership whose role is always MEMBER. `requestMembership(actorId, clubId)` SHALL create a pending MEMBER membership for an actor with an active account. Both SHALL fail with CONFLICT when the user already has a membership in the club, in any status, and with NOT_FOUND for an unknown user or club.

#### Scenario: Manager adds a member
- **WHEN** a MANAGER calls `addMember` for a user with no membership in the club
- **THEN** an active MEMBER membership exists for that user

#### Scenario: Member cannot add members
- **WHEN** a MEMBER calls `addMember`
- **THEN** the call fails with ACCESS_DENIED and no membership is created

#### Scenario: Existing membership conflicts
- **WHEN** `addMember` or `requestMembership` targets a user who has an inactive membership in the club
- **THEN** the call fails with CONFLICT

#### Scenario: User requests to join a club
- **WHEN** an active user with no membership calls `requestMembership`
- **THEN** a pending MEMBER membership exists
- **AND** `getPermissions` for that club returns an empty list

### Requirement: Approving and reactivating membership
`approveMembership(actorId, clubId, userId)` SHALL require members.update and set a pending membership to active. Approving a pending membership whose role is not MEMBER, or reactivating an inactive membership, SHALL also require roles.assign, so a MANAGER approves only pending MEMBER memberships. Approving an active membership SHALL fail with CONFLICT.

#### Scenario: Manager approves a pending member
- **WHEN** a MANAGER approves a pending MEMBER membership
- **THEN** the membership becomes active

#### Scenario: Manager cannot approve a pending non-member role
- **GIVEN** a pending membership whose role is MANAGER
- **WHEN** a MANAGER calls `approveMembership` for it
- **THEN** the call fails with ACCESS_DENIED and the membership stays pending

#### Scenario: Manager cannot reactivate an admin
- **GIVEN** an inactive ADMIN membership
- **WHEN** a MANAGER calls `approveMembership` for it
- **THEN** the call fails with ACCESS_DENIED and the membership stays inactive

#### Scenario: Admin reactivates an inactive member
- **WHEN** an ADMIN calls `approveMembership` for an inactive membership
- **THEN** the membership becomes active

#### Scenario: Approving an active membership conflicts
- **WHEN** an ADMIN calls `approveMembership` for an active membership
- **THEN** the call fails with CONFLICT

### Requirement: Assigning roles
`assignRole(actorId, clubId, userId, role)` SHALL require roles.assign and set the target membership's role to ADMIN, MANAGER or MEMBER. Any other role value SHALL fail with INVALID_INPUT.

#### Scenario: Admin promotes a member to manager
- **WHEN** an ADMIN assigns MANAGER to a MEMBER
- **THEN** the membership's role is MANAGER

#### Scenario: Manager cannot change roles
- **WHEN** a MANAGER calls `assignRole`
- **THEN** the call fails with ACCESS_DENIED and the target's role is unchanged

#### Scenario: Unknown role is rejected
- **WHEN** an ADMIN calls `assignRole` with role `OWNER`
- **THEN** the call fails with INVALID_INPUT

### Requirement: Removing members
`removeMember(actorId, clubId, userId, mode)` SHALL require members.delete. Mode `deactivate` SHALL set the membership to inactive; mode `delete` SHALL delete the membership row. Neither mode SHALL change the user's global account. Any other mode SHALL fail with INVALID_INPUT.

#### Scenario: Admin deactivates a member
- **WHEN** an ADMIN removes a MEMBER with mode deactivate
- **THEN** the membership is inactive
- **AND** the user's account is unchanged and has no permissions in that club

#### Scenario: Admin deletes a membership
- **WHEN** an ADMIN removes a MEMBER with mode delete
- **THEN** the membership no longer exists
- **AND** the user still exists

#### Scenario: Manager cannot remove members
- **WHEN** a MANAGER calls `removeMember` in either mode
- **THEN** the call fails with ACCESS_DENIED and the membership is unchanged

### Requirement: Last active admin protection
A change that would leave a club with no active ADMIN membership held by an active account SHALL fail with CONFLICT and change nothing. This SHALL cover demotion, deactivation and deletion, and SHALL hold when two such changes run at the same time. An ADMIN SHALL be able to leave the ADMIN role while another active ADMIN remains.

#### Scenario: Last admin cannot demote themself
- **WHEN** the only active ADMIN of a club assigns themself MANAGER
- **THEN** the call fails with CONFLICT and their role stays ADMIN

#### Scenario: Last admin cannot be deactivated or deleted
- **WHEN** `removeMember` targets the only active ADMIN with mode deactivate or delete
- **THEN** the call fails with CONFLICT and the membership is unchanged

#### Scenario: Admin with an inactive account does not count
- **GIVEN** a club with two active ADMIN memberships where one user's account is inactive
- **WHEN** the other ADMIN is demoted
- **THEN** the call fails with CONFLICT

#### Scenario: Admin steps down while another admin remains
- **GIVEN** a club with two active ADMINs with active accounts
- **WHEN** one assigns themself MEMBER
- **THEN** the call succeeds and the club keeps one active ADMIN

#### Scenario: Two admins demote each other at the same time
- **GIVEN** a club with exactly two active ADMINs
- **WHEN** each calls `assignRole` to make the other MEMBER at the same time
- **THEN** exactly one call succeeds and the other fails with CONFLICT
- **AND** the club keeps one active ADMIN

### Requirement: Audit trail
Every successful change to a membership or role SHALL write one audit entry in the same transaction, recording actor, club, target user, action, previous and new values, and time. A failed or denied operation SHALL leave no audit entry.

#### Scenario: Role change is audited
- **WHEN** an ADMIN assigns MANAGER to a MEMBER
- **THEN** one audit entry records the actor, club, target, action `role.assign`, previous role MEMBER and new role MANAGER

#### Scenario: Rejected change leaves no audit entry
- **WHEN** `assignRole` fails with CONFLICT or ACCESS_DENIED
- **THEN** no audit entry is written

### Requirement: Typed errors
Expected failures SHALL be typed domain errors with a code that maps to an HTTP status: ACCESS_DENIED 403, NOT_FOUND 404, INVALID_INPUT 422, CONFLICT 409. Input SHALL be validated before any database access, and invalid input SHALL fail with INVALID_INPUT.

#### Scenario: Invalid filter is rejected
- **WHEN** `listMembers` is called with status `banned`
- **THEN** the call fails with INVALID_INPUT

#### Scenario: Error codes map to HTTP statuses
- **WHEN** each domain error code is mapped to an HTTP response
- **THEN** ACCESS_DENIED gives 403, NOT_FOUND 404, INVALID_INPUT 422 and CONFLICT 409

### Requirement: Idempotent demo seed
The seed SHALL create the clubs Inteligencia Artificial, Robótica and Ciberseguridad and 12 fictional users, with memberships covering every role and every membership status, at least one inactive account, at least one active ADMIN with an active account per club, and one user who is ADMIN in Robótica and MEMBER in Ciberseguridad. Running the seed again SHALL create no duplicates.

#### Scenario: Seed covers every role and status
- **WHEN** the seed runs on an empty database
- **THEN** there are 3 clubs and 12 users
- **AND** memberships include each role and each of pending, active and inactive
- **AND** every club has an active ADMIN with an active account

#### Scenario: Seed is idempotent
- **WHEN** the seed runs a second time
- **THEN** the counts of users, clubs, memberships and role permissions are unchanged

### Requirement: Cross-club role journey
The same identity SHALL be able to change another member's role in a club where it is ADMIN, and SHALL get ACCESS_DENIED for the same change in a club where it is only MEMBER, where that membership's role SHALL stay unchanged.

#### Scenario: Robótica admin changes a member's role
- **GIVEN** the seeded user who is ADMIN in Robótica and MEMBER in Ciberseguridad
- **WHEN** they assign MANAGER to a MEMBER of Robótica
- **THEN** that membership's role is MANAGER and an audit entry records it

#### Scenario: Same identity is denied in Ciberseguridad
- **WHEN** the same user assigns MANAGER to a MEMBER of Ciberseguridad
- **THEN** the call fails with ACCESS_DENIED
- **AND** that membership's role stays MEMBER and no audit entry is written
