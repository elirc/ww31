# Request Lifecycle

Request: Admin creates a new feature flag
1. `src/app/api/flags/route.ts` — `POST` receives JSON and enters `withUserRoute(request, "flags:write", ...)`.
2. `src/lib/http/route-context.ts` — `withUserRoute()` resolves the session and checks `flags:write`.
3. `src/lib/auth/session.ts` — `requireUserSession()` loads the user from the session cookie.
4. `src/lib/auth/permissions.ts` — `assertPermission()` verifies the caller's role.
5. `src/services/featureFlagService.ts` — `createFeatureFlag()` parses with `createFlagSchema`, validates rollout priorities, resolves dependency keys, and opens a Prisma transaction.
6. `src/repositories/featureFlagRepository.ts` — `createFlagWithInitialVersion()` writes `FeatureFlag`, `FlagVersion`, `RolloutRule`, and `FlagDependency`.
7. `src/services/evaluationService.ts` — `invalidateFlagCaches(flag.key)` clears hot evaluator cache entries after the write.
8. Returns `201` with the created flag payload.

Request: Service evaluates one flag in real time
1. `src/app/api/sdk/evaluate/route.ts` — `POST` parses the SDK payload with `evaluationRequestSchema`.
2. `src/lib/http/route-context.ts` — `withServiceRoute()` authenticates the bearer token.
3. `src/lib/auth/session.ts` — `requireServiceAccount()` resolves the service account.
4. `src/app/api/sdk/evaluate/route.ts` — environment access is checked against `serviceAccount.allowedEnvironments`.
5. `src/services/evaluationService.ts` — `evaluateFlag()` loads the flag snapshot, checks the kill switch, resolves dependencies, matches segments, computes percentage rollout, caches the result, and records exposure metrics.
6. `src/repositories/featureFlagRepository.ts` — `getFeatureFlagByKeyWithActiveVersion()` loads the active version, rules, segments, and dependencies.
7. `src/services/exposureMetricService.ts` — `recordExposureMetric()` prepares the daily bucket.
8. `src/repositories/exposureMetricRepository.ts` — `incrementExposureMetric()` upserts the aggregate counter.
9. Returns `200` with `{ flagKey, enabled, variant, reason, versionNumber, fromCache }`.

Correction to steps 1-4: the order in code is authentication first, then parsing. `withServiceRoute()`
(`src/lib/http/route-context.ts:39-47`) resolves the bearer token before the handler runs; the handler then
parses `evaluationRequestSchema` (`src/app/api/sdk/evaluate/route.ts:17`) and checks the environment
(lines 20-22). Step 5 also skips caching and exposure entirely for missing, version-less and kill-switched
flags (`src/services/evaluationService.ts:54-91`), and step 9's response also includes `dependencies` and
`payload` (`evaluationService.ts:31-46`).

Request: Admin rolls back a flag to a previous published version
1. `src/app/api/flags/[flagId]/rollback/route.ts` — `POST` enters `withUserRoute(request, "flags:publish", ...)`.
2. `src/lib/http/route-context.ts` — user session and publish permission are enforced.
3. `src/services/featureFlagService.ts` — `rollbackFeatureFlag()` parses `rollbackSchema`, loads the flag, verifies the target version belongs to the flag and is published, then calls the repository write.
4. `src/repositories/featureFlagRepository.ts` — `rollbackFlag()` repoints `activeVersionId` and clears the kill switch.
5. `src/services/evaluationService.ts` — `invalidateFlagCaches(flag.key)` removes stale decisions.
6. Returns `200` with the refreshed flag detail.

Request: Viewer attempts to provision a service account and is rejected
1. `src/app/api/services/route.ts` — `POST` enters `withUserRoute(request, "services:write", ...)`.
2. `src/lib/http/route-context.ts` — `withUserRoute()` resolves the session.
3. `src/lib/auth/session.ts` — `requireUserSession()` returns the viewer role.
4. `src/lib/auth/permissions.ts` — `assertPermission()` rejects because `VIEWER` is not allowed for `services:write`.
5. `src/lib/http/responses.ts` — `fail()` converts the thrown `ForbiddenError` into JSON.
6. Returns `403` with `{ error: { code: "FORBIDDEN", ... } }`.

## Request: Admin publishes a new version

1. `src/app/api/flags/[flagId]/publish/route.ts:18` — `withUserRoute(request, "flags:publish", ...)` (ADMIN only).
2. `src/services/featureFlagService.ts:79-104` — `publishFlagVersion()` parses `publishVersionSchema`, checks
   rollout priorities are unique per environment (`assertUniqueRulePriority`, lines 149-160), resolves dependency
   keys to ids (lines 131-147; unknown keys -> 409), and opens a transaction.
3. `src/repositories/featureFlagRepository.ts:255-322` — `createPublishedVersion()` reads the latest
   `versionNumber`, inserts version `n+1`, its rules and dependencies, and repoints `activeVersionId`.
4. Route — `invalidateFlagCaches(flag.key)` (`publish/route.ts:21`).
5. Returns the refreshed flag detail.

Two things this flow does not check: dependency cycles (a cycle is only detected when the SDK evaluates,
`evaluationService.ts:117-119`), and concurrent publishes (the read-max-then-insert can collide on
`@@unique([featureFlagId, versionNumber])`, `prisma/schema.prisma:111`).

**Exercise — Goal:** predict an SDK error. **Check:** publish flag `a` with a dependency on `a` itself, then
evaluate `a` from the SDK; predict 409 `ConflictError` "Circular flag dependency detected for a" — the
recursive call sees `a` already in `trail`.
