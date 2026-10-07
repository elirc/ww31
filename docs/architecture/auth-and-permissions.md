# Auth And Permissions

Human auth starts in `src/app/api/auth/login/route.ts`, where `loginSchema.parse()` validates the request body before `loginUser()` in `src/services/authService.ts` verifies the password and creates a hashed session record. The cookie name comes from `sessionCookieName` in `src/lib/auth/session.ts`, and `src/app/api/auth/logout/route.ts` clears both the cookie and the session row.

User sessions are resolved in `src/lib/auth/session.ts` by `requireUserSession()`. That function hashes the incoming cookie token, reads `Session` plus `User` from Prisma, rejects expired sessions, and returns a server-trusted `{ id, email, name, role }` object. The key architectural point is that roles come from the database, not from any client header or local storage state.

Route-level authorization is centralized in `src/lib/http/route-context.ts`. `withUserRoute()` calls `requireUserSession()` and then `assertPermission()` from `src/lib/auth/permissions.ts` before the route handler executes. The permission matrix in `src/lib/auth/permissions.ts` is the only place that maps roles to capabilities:

- `flags:read` allows `ADMIN`, `OPERATOR`, `VIEWER`
- `flags:write` allows `ADMIN`, `OPERATOR`
- `flags:publish` allows `ADMIN`
- `segments:write` allows `ADMIN`, `OPERATOR`
- `services:write` allows `ADMIN`

Examples of permission enforcement:

- `src/app/api/flags/route.ts` uses `withUserRoute(request, "flags:read", ...)` for `GET` and `withUserRoute(request, "flags:write", ...)` for `POST`.
- `src/app/api/flags/[flagId]/publish/route.ts` and `src/app/api/flags/[flagId]/rollback/route.ts` require `flags:publish`, so only admins can promote versions or roll back.
- `src/app/api/services/route.ts` requires `services:write` for `POST`, which is why the test in `tests/auth/service-account-route.auth.test.ts` expects a `403` for a viewer.

Service auth is separate from human auth. `src/lib/auth/session.ts` exposes `requireServiceAccount()`, which reads a bearer token, hashes it, and resolves a `ServiceAccount`. `src/app/api/sdk/evaluate/route.ts` uses `withServiceRoute()` from `src/lib/http/route-context.ts` and then applies an environment-scope check before the request reaches `evaluateFlag()` in `src/services/evaluationService.ts`.

Environment scoping is the main isolation boundary for machine callers in this project. `src/app/api/sdk/evaluate/route.ts` checks `serviceAccount.allowedEnvironments.includes(body.environment)` and rejects with `ForbiddenError` if not. The test in `tests/isolation/sdk-environment-scope.test.ts` covers that rejection path.

## Line-level details

- Session lookup: `src/lib/auth/session.ts:27-49` reads the `flagship_session` cookie, looks up
  `Session.tokenHash = HMAC-SHA256(SESSION_SECRET, token)` (`src/lib/auth/token.ts:15-18`), and rejects missing or
  expired rows. Roles come from the `User` row on every request, so a role change takes effect immediately.
- Service lookup: `session.ts:51-79` requires `Authorization: Bearer …`, looks up the same HMAC, and rejects
  inactive accounts. `allowedEnvironments` is a JSON column coerced to strings (lines 68-70).
- Tokens are 24 random bytes in hex with a prefix (`token.ts:11-13`).
- Passwords use `scryptSync(password, salt, 64)` (`src/lib/auth/password.ts:9-16`); the constant named
  `SCRYPT_COST` is actually the derived key length, and Node's default scrypt cost applies.
- Full matrix (`permissions.ts:21-30`): `flags:read`, `segments:read`, `services:read`, `metrics:read` for all three
  roles; `flags:write` and `segments:write` for ADMIN and OPERATOR; `flags:publish` and `services:write` for ADMIN.
- `flags:publish` guards publish, rollback and the kill-switch `PATCH` on `src/app/api/flags/[flagId]/route.ts:29`.

## Review notes

- Rotating `SESSION_SECRET` invalidates every session **and** every service token at once, because both hashes
  use it (`token.ts:17`).
- Segment matching is described as failing closed, but `notEquals` on a missing attribute returns true
  (`src/lib/flags/segments.ts:19-20`), widening exposure.

**Exercise — Goal:** confirm immediate role changes. **Check:** trace `requireUserSession` and state where the role
comes from (`session.user.role`, line 47, read from the database on every request).

Multi-tenancy is intentionally not included. To add it later without a rewrite:

- Add `tenantId` to `FeatureFlag`, `FlagVersion`, `Segment`, `ServiceAccount`, and `ExposureMetric` in `prisma/schema.prisma`.
- Extend `requireUserSession()` in `src/lib/auth/session.ts` to return tenant context.
- Thread tenant context through `withUserRoute()` in `src/lib/http/route-context.ts`.
- Add tenant-scoped repository filters in `src/repositories/**` so every flag/segment/service query includes `tenantId`.
- Split platform permissions from org permissions in `src/lib/auth/permissions.ts`.
