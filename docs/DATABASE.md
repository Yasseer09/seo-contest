# Módulo de datos: miembros y roles por club

Base de datos de miembros por club, con roles y permisos. El código vive en dos carpetas:

| Carpeta | Contenido |
| --- | --- |
| `src/db/` | Esquema Drizzle, conexión, migraciones SQL, seed y CLI |
| `src/members/` | API pública (`@/members`): consultas, operaciones autorizadas y errores tipados |

Motor: **PostgreSQL** en todos los entornos. Sin `DATABASE_URL` se usa PGlite, un PostgreSQL
embebido en el proceso (WASM), guardado en `./.pglite`. En AWS se usa Amazon RDS for PostgreSQL.
El brief inicial proponía SQLite. Lo cambiamos porque el equipo eligió Drizzle y Better Auth
(TypeScript), y así las restricciones, los bloqueos y las transacciones son las mismas en tests,
en local y en producción. PostgreSQL aplica siempre las claves foráneas, sin el `PRAGMA` por
conexión que necesitaría SQLite. Un test lo comprueba (`enforces foreign keys on every connection`).

## Diagrama ER

```mermaid
erDiagram
    users ||--o{ memberships : "pertenece"
    clubs ||--o{ memberships : "tiene"
    roles ||--o{ memberships : "rol del miembro"
    roles ||--o{ role_permissions : "concede"
    permissions ||--o{ role_permissions : "se concede en"
    clubs ||--o{ audit_log : "historial"
    users ||--o{ audit_log : "actor / afectado"
    users ||--o{ sessions : "Better Auth"
    users ||--o{ accounts : "Better Auth"
    clubs ||--o{ invitations : "invita"
    users ||--o{ invitations : "invita / acepta"

    users {
        text id PK
        text name "no vacío"
        text email UK "trim + minúsculas (CHECK)"
        boolean email_verified
        text status "active | inactive"
    }
    clubs {
        text id PK
        text slug UK "kebab-case"
        text name "único sin distinguir mayúsculas"
    }
    roles {
        text name PK "ADMIN | MANAGER | MEMBER"
        text description
    }
    permissions {
        text name PK "members.read, ..."
        text description
    }
    role_permissions {
        text role PK,FK
        text permission PK,FK
    }
    memberships {
        text id PK
        text user_id FK
        text club_id FK
        text role FK
        text status "pending | active | inactive"
    }
    audit_log {
        serial id PK
        text club_id FK
        text actor_id FK
        text action
        text target_user_id FK
        jsonb details
    }
    invitations {
        text id PK
        text club_id FK
        text email "normalizado"
        text role "siempre MEMBER (CHECK)"
        text token_hash UK "SHA-256 del token"
        timestamptz expires_at "7 días"
        timestamptz accepted_at
    }
```

Restricciones clave:

- `UNIQUE(user_id, club_id)` en `memberships`: una sola membresía por persona y club.
- Clave primaria compuesta `(role, permission)` en `role_permissions`.
- Los `CHECK` validan estados, el formato del slug, que los nombres no estén vacíos y que el email esté normalizado.
- `sessions`, `accounts` y `verifications` son las tablas de Better Auth. Los hashes de contraseña
  viven solo en `accounts.password` y ninguna función pública los lee.
- Los roles, los permisos y su matriz se cargan en la migración `0001_reference_data.sql`, así que
  cualquier base migrada los tiene.

## Matriz de permisos

| Permiso | Qué permite | ADMIN | MANAGER | MEMBER |
| --- | --- | :---: | :---: | :---: |
| `members.read` | Ver el directorio del club | ✓ | ✓ | ✓ |
| `members.create` | Añadir miembros (siempre como MEMBER) | ✓ | ✓ | |
| `members.update` | Aprobar solicitudes y reactivar miembros | ✓ | ✓ | |
| `members.delete` | Dar de baja o eliminar membresías | ✓ | | |
| `roles.assign` | Cambiar roles | ✓ | | |
| `club.manage` | Gestionar el club y ver su actividad | ✓ | | |

Reglas:

- **Los permisos efectivos se leen siempre de la base de datos.** Una cuenta inactiva o una
  membresía ausente, pendiente o inactiva concede cero permisos.
- Cada operación sobre miembros comprueba primero el permiso del actor en el club pedido y después
  busca la membresía objetivo **dentro de ese club**. Si al actor le falta el permiso, recibe
  `ACCESS_DENIED` aunque el objetivo no exista; así no se filtra qué existe.
- Un MANAGER solo actúa sobre membresías MEMBER: puede aprobar solicitudes MEMBER pendientes y
  reactivar MEMBER inactivos. No puede cambiar roles, reactivar ADMIN o MANAGER, dar de baja a
  nadie ni editar cuentas globales.
- **Último ADMIN activo:** no se puede degradar, desactivar ni eliminar al último ADMIN activo
  (con cuenta activa) de un club. La operación devuelve `CONFLICT`. Un ADMIN sí puede dejar su
  rol si queda otro ADMIN activo.
- **Concurrencia:** toda escritura en un club bloquea primero la fila del club
  (`SELECT … FOR UPDATE`), relee dentro de la transacción los permisos del actor y el número de
  ADMIN restantes, y solo entonces escribe. Dos peticiones simultáneas se serializan. Sin el
  bloqueo, el test de concurrencia falla en PostgreSQL real; está comprobado.
- Toda mutación escribe una fila en `audit_log` dentro de la misma transacción. Si la operación
  falla, no queda rastro parcial.

## Comandos

Requisitos: Node 24 y pnpm 10 (`corepack enable`). Docker solo hace falta para probar contra
PostgreSQL real.

```bash
pnpm install                 # instalar dependencias
pnpm db:migrate              # crear o actualizar el esquema (PGlite en ./.pglite si no hay DATABASE_URL)
pnpm db:seed                 # migrar y cargar los datos demo (idempotente: se puede repetir)
pnpm db:reset                # borrar ./.pglite (nunca toca un servidor PostgreSQL)

pnpm typecheck
pnpm test                    # unitarios + integración sobre PGlite en memoria
pnpm test:unit
pnpm test:integration

# Integración contra PostgreSQL real (como en CI)
docker run -d --name sea-pg-test -e POSTGRES_PASSWORD=postgres -p 55432:5432 postgres:17-alpine
TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:55432/postgres pnpm test:integration
docker rm -f sea-pg-test

# Contra un PostgreSQL existente (RDS, local…)
DATABASE_URL=postgres://user:pass@host:5432/db pnpm db:seed
pnpm db:generate             # solo al cambiar src/db/schema.ts: genera una migración nueva
```

Variables de entorno:

| Variable | Uso |
| --- | --- |
| `DATABASE_URL` | Conexión PostgreSQL. Si falta, se usa PGlite. |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Alternativa por partes, la que inyecta ECS desde Secrets Manager |
| `DB_SSL=true` | TLS con verificación del certificado (RDS; la imagen incluye el CA de RDS) |
| `PGLITE_DATA_DIR` | Carpeta de PGlite (por defecto `./.pglite`) |
| `MIGRATIONS_DIR` | Carpeta de migraciones si no se ejecuta desde la raíz |
| `TEST_DATABASE_URL` | Ejecuta los tests de integración contra ese PostgreSQL (borra los esquemas `public` y `drizzle`) |

## Datos demo

Clubs: Inteligencia Artificial, Robótica y Ciberseguridad. Hay 12 personas ficticias con emails
`@sea.example`, un dominio reservado que nunca entrega correo. En Better Auth, la contraseña demo
la crea la app al arrancar con `DEMO_MODE=true`.

| Persona | Robótica | Ciberseguridad | Inteligencia Artificial |
| --- | --- | --- | --- |
| Lucía Martín | ADMIN | MEMBER | |
| Andrés Romero | ADMIN | | |
| Javier Ruiz | MANAGER | | |
| Pablo Torres | MEMBER | | MEMBER (pendiente) |
| Hugo Castillo (cuenta inactiva) | MEMBER | | |
| Elena Navarro | MEMBER (inactiva) | | MANAGER |
| Diego Fernández | | ADMIN (único) | |
| Irene Alonso | | MANAGER | |
| Laura Jiménez | | MEMBER | MEMBER |
| Carmen Díaz | | MEMBER (pendiente) | |
| Marta Gómez | | | ADMIN |
| Sergio Moreno | | | MEMBER (inactiva) |

## API pública (`@/members`)

El backend obtiene `actorId` de la sesión autenticada (`session.user.id` de Better Auth), nunca
del cliente. `clubId` identifica el club sobre el que se pide la operación.

| Función | Permiso | Devuelve |
| --- | --- | --- |
| `getPermissions(db, actorId, clubId)` | ninguno | `PermissionName[]` ordenado (vacío si no hay acceso) |
| `hasPermission(db, actorId, clubId, permission)` | ninguno | `boolean` |
| `listMembers(db, actorId, clubId, { role?, status?, search? })` | `members.read` | `{ userId, name, email, role, status }[]` |
| `listMyClubs(db, actorId)` | ninguno | `{ id, slug, name, role, status }[]` |
| `getClub(db, clubId)` / `getClubBySlug(db, slug)` | público | `{ id, slug, name }` |
| `createClub(db, actorId, { name, slug })` | cuenta activa | club; el actor queda como ADMIN activo |
| `createUser(db, { name, email })` | ninguno | `{ id, name, email, status }` |
| `getUser(db, actorId, userId)` | uno mismo o compartir club | `{ id, name, email, status }` |
| `updateUser(db, actorId, userId, { name })` | solo uno mismo | `{ id, name, email, status }` |
| `addMember(db, actorId, clubId, { userId } \| { email })` | `members.create` | miembro (MEMBER, activo) |
| `requestMembership(db, actorId, clubId)` | cuenta activa | miembro (MEMBER, pendiente) |
| `approveMembership(db, actorId, clubId, userId)` | `members.update` (+ `roles.assign` si no es MEMBER) | miembro activo |
| `reactivateMember(db, actorId, clubId, userId)` | `members.update` (+ `roles.assign` si no es MEMBER) | miembro activo |
| `assignRole(db, actorId, clubId, userId, role)` | `roles.assign` | miembro con el rol nuevo |
| `removeMember(db, actorId, clubId, userId, { mode: "deactivate" \| "delete" })` | `members.delete` | miembro tal como queda |
| `listAuditLog(db, actorId, clubId)` | `club.manage` | historial, del más reciente al más antiguo |
| `getRoleMatrix(db)` | ninguno | roles con sus permisos, leídos de la BD |
| `inviteToClub(db, actorId, clubId, email)` | `members.create` | `{ id, email, expiresAt, token }` (el token solo se devuelve aquí) |
| `getInvitationPreview(db, token)` | quien tiene el enlace | `{ club, email, state, expiresAt }` o `null` |
| `acceptInvitation(db, actorId, token)` | cuenta activa con ese email, verificado | `{ club, member }` |
| `hasOpenInvitation(db, email)` | uso interno del registro | `boolean` |

Ningún resultado público incluye hashes, tokens ni columnas de `accounts`, `sessions` o
`verifications`. Un test lo verifica.

### Errores y cómo traducirlos

Las funciones lanzan subclases de `DomainError` con `code` y `httpStatus`:

| `code` | Clase | HTTP | Cuándo | Mensaje sugerido |
| --- | --- | :---: | --- | --- |
| `ACCESS_DENIED` | `AccessDeniedError` | 403 | Falta el permiso en ese club, o la cuenta o membresía no está activa | "No tienes permiso para hacer esto en este club." |
| `NOT_FOUND` | `NotFoundError` | 404 | El club, el usuario o la membresía objetivo no existe (con acceso concedido) | "No encontramos a esa persona en este club." |
| `INVALID_INPUT` | `InvalidInputError` | 422 | Datos mal formados. `details.issues` lista los campos | "Revisa los datos del formulario." |
| `CONFLICT` | `ConflictError` | 409 | Duplicados, estado incompatible o último ADMIN (`details.reason = "LAST_ACTIVE_ADMIN"`) | "El club necesita al menos un ADMIN activo." |

Cualquier otro error es inesperado. Respóndelo con un 500 y regístralo en los logs.

## Ejemplos de integración

Abre la base una sola vez por proceso:

```ts
// src/lib/db.ts
import { openDatabaseFromEnv, type DatabaseHandle } from "@/db/client";

const globalForDb = globalThis as unknown as { dbHandle?: Promise<DatabaseHandle> };
export const dbHandle = (globalForDb.dbHandle ??= openDatabaseFromEnv());
export async function getDb() {
  return (await dbHandle).db;
}
```

### 1. Listar miembros (Route Handler)

```ts
// src/app/api/clubs/[clubId]/members/route.ts
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isDomainError, listMembers } from "@/members";

export async function GET(request: Request, { params }: { params: Promise<{ clubId: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });

  const { clubId } = await params;
  const query = new URL(request.url).searchParams;
  try {
    const members = await listMembers(await getDb(), session.user.id, clubId, {
      role: (query.get("role") ?? undefined) as never, // la validación la hace listMembers
      status: (query.get("status") ?? undefined) as never,
      search: query.get("search") ?? undefined,
    });
    return Response.json(members);
  } catch (error) {
    if (isDomainError(error)) return Response.json({ error: error.code }, { status: error.httpStatus });
    throw error;
  }
}
```

### 2. Cambiar un rol (Server Action)

```ts
// src/app/clubs/[slug]/actions.ts
"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { assignRole, isDomainError, type RoleName } from "@/members";

export async function changeRole(clubId: string, slug: string, userId: string, role: RoleName) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { ok: false as const, error: "UNAUTHENTICATED" };
  try {
    const member = await assignRole(await getDb(), session.user.id, clubId, userId, role);
    revalidatePath(`/clubs/${slug}`);
    return { ok: true as const, member };
  } catch (error) {
    if (isDomainError(error)) return { ok: false as const, error: error.code };
    throw error;
  }
}
```

### Better Auth

```ts
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { accounts, sessions, users, verifications } from "@/db/schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user: users, session: sessions, account: accounts, verification: verifications },
  }),
  emailAndPassword: { enabled: true },
});
```

La columna `users.status` tiene `default 'active'`, así que los registros de Better Auth la
rellenan solos. Better Auth guarda el email en minúsculas, lo que cumple el `CHECK` de
normalización.

## Invitaciones

Para dar de alta a alguien que aún no tiene cuenta SEA:

1. En «Añadir miembro», si el email no tiene cuenta, aparece «Invitar a este club». Solo quien tiene
   `members.create` en ese club puede invitar, y el servidor fija el rol en MEMBER.
2. Se guarda una fila en `invitations` con el email normalizado, el club, la caducidad (7 días) y el
   SHA-256 del token; el token en claro no se guarda. El enlace `/invitacion/<token>` se muestra una sola vez,
   con «Copiar enlace de invitación». Invitar otra vez al mismo email no crea otra fila: renueva el
   enlace y el anterior deja de funcionar.
3. Better Auth solo deja registrarse a emails con una invitación abierta (hook `user.create.before`,
   error `INVITATION_REQUIRED`) y envía un enlace de verificación.
4. Al aceptar, el servidor comprueba que la sesión es de una cuenta activa con ese email y que el email
   está verificado. Después consume la invitación y crea la membresía MEMBER activa en la misma
   transacción, con la entrada `invitation.accepted` en el registro.

Motivos de error (`details.reason`): `INVITATION_NOT_FOUND` e `INVITATION_EXPIRED` dan NOT_FOUND;
`INVITATION_USED` y `ACCOUNT_EXISTS` dan CONFLICT; `EMAIL_MISMATCH` y `EMAIL_NOT_VERIFIED` dan ACCESS_DENIED.

## Qué está comprobado y dónde

| Comprobación | PGlite 0.6.1 (PostgreSQL 19, en memoria) | PostgreSQL 17 (Docker local y CI de GitHub) | RDS PostgreSQL 17 (AWS, eu-north-1) |
| --- | :---: | :---: | :---: |
| 68 tests de integración (contrato, permisos, operaciones, restricciones, seed, invitaciones) | ✓ | ✓ (Docker) | no ejecutados |
| 8 tests unitarios (errores, validación, URL de conexión) | ✓ | ✓ (CI) | n/a |
| Migraciones y seed demo al arrancar la app | ✓ | ✓ (contenedor local) | ✓ (tarea ECS: login, sesión y directorio por HTTPS) |
| Seed dos veces sin duplicar (`pnpm db:seed` ×2: 3 clubs, 12 usuarios, 16 membresías) | ✓ (`./.pglite`) | ✓ (test) | no ejecutado |
| Bloqueo del último ADMIN con dos peticiones simultáneas | ✓ (serializadas por PGlite) | ✓ (dos conexiones reales; falla sin el bloqueo) | no ejecutado |
| Invitación en navegador: invitar, registrarse, verificar el email (enlace del log) y aceptar; otra cuenta no puede | ✓ (`pnpm dev`) | n/a | no ejecutado |
| SQLite | no se usa | n/a | n/a |

## Limitaciones pendientes

- No existe una operación de desactivación global de cuentas, porque el proyecto no la ofrecía.
  Si se añade, debe aplicar la misma protección del último ADMIN en todos los clubs del usuario.
- `createUser` no gestiona contraseñas: las cuentas con contraseña las crea Better Auth, que
  guarda un hash scrypt en `accounts.password`.
- La protección del último ADMIN no considera ADMIN a una membresía con la cuenta inactiva. Un
  club cuyo único ADMIN tiene la cuenta desactivada necesita que alguien con acceso a la base
  asigne un ADMIN nuevo.
- Las lecturas de club (`getClub`, `getClubBySlug`) son públicas a propósito: la web pública
  muestra los clubs y la solicitud de acceso las necesita.
- La batería de tests no se ha ejecutado contra RDS (solo contra PostgreSQL 17 en Docker y en el CI). En RDS se comprobó la app desplegada: migraciones, seed, inicio de sesión y directorio.
- No hay proveedor de correo. Fuera de producción, el email de verificación se escribe en el log del
  servidor. En producción no se envía ni se registra el enlace, así que en AWS una persona invitada no
  puede verificar su email (ni aceptar) hasta configurar un proveedor, por ejemplo Amazon SES, en
  `src/lib/mailer.ts`.
- No hay pantalla para listar o revocar invitaciones. Una invitación se anula renovándola, porque el
  enlace anterior deja de valer, o esperando a que caduque.
