# Flow Traces

## Flow: Login and session creation
1. `src/components/auth/LoginForm.tsx` — submit handler calls `useLoginMutation()`.
2. `src/hooks/useSession.ts` — `useLoginMutation()` fires `POST /api/auth/login`.
3. `src/app/api/auth/login/route.ts` — `POST()` parses `loginSchema` and calls `loginUser()`.
4. `src/services/authService.ts` — `loginUser()` loads the user, verifies the password, creates a session token, and returns session data.
5. `src/repositories/userRepository.ts` — `findUserByEmail()` fetches the user row.
6. `src/repositories/sessionRepository.ts` — `createSession()` persists the hashed session token.
7. Returns `200` with the user payload and sets the `flagship_session` cookie.

## Flow: Create a new feature flag
1. `src/components/flags/FlagConsole.tsx` — create form submit builds the JSON payload and calls `useCreateFlagMutation()`.
2. `src/hooks/useFeatureFlags.ts` — `useCreateFlagMutation()` fires `POST /api/flags`.
3. `src/app/api/flags/route.ts` — `POST()` enters `withUserRoute(request, "flags:write", ...)`.
4. `src/lib/http/route-context.ts` — `withUserRoute()` resolves the session and checks permissions.
5. `src/services/featureFlagService.ts` — `createFeatureFlag()` runs `createFlagSchema.parse()`, validates priorities, resolves dependencies, and starts a transaction.
6. `src/repositories/featureFlagRepository.ts` — `createFlagWithInitialVersion()` writes the flag, initial version, rules, and dependencies.
7. `src/services/evaluationService.ts` — `invalidateFlagCaches(flag.key)` clears cached decisions.
8. Returns `201` with the created flag payload.

## Flow: SDK evaluation happy path
1. `src/sdk/featureRolloutClient.ts` — `evaluate()` sends `POST /api/sdk/evaluate`.
2. `src/app/api/sdk/evaluate/route.ts` — `POST()` parses `evaluationRequestSchema` and checks environment scope.
3. `src/lib/http/route-context.ts` — `withServiceRoute()` authenticates the bearer token.
4. `src/services/evaluationService.ts` — `evaluateFlag()` loads the active snapshot, checks dependencies, computes the bucket, matches rollout rules, caches the decision, and records exposure.
5. `src/repositories/featureFlagRepository.ts` — `getFeatureFlagByKeyWithActiveVersion()` loads the flag graph.
6. `src/lib/flags/segments.ts` — `matchesSegment()` evaluates any segment targeting.
7. `src/lib/flags/bucketing.ts` — `computeRolloutBucket()` produces the deterministic percentage bucket.
8. `src/services/exposureMetricService.ts` — `recordExposureMetric()` prepares the aggregate write.
9. `src/repositories/exposureMetricRepository.ts` — `incrementExposureMetric()` upserts the daily counter.
10. Returns `200` with the evaluation result.

Correction: steps 2 and 3 run in the opposite order — `withServiceRoute()` authenticates before the handler parses
the body (`src/lib/http/route-context.ts:39-47`, `src/app/api/sdk/evaluate/route.ts:16-22`). Step 4 also checks the
snapshot and decision caches (`evaluationService.ts:219-230`, `101-115`) before touching the repository.

## Flow: Kill switch

1. `src/components/flags/FlagConsole.tsx` — the kill-switch control calls the flag hook.
2. `src/app/api/flags/[flagId]/route.ts:25-35` — `PATCH()` requires `flags:publish` and calls `setFlagKillSwitch()`.
3. `src/services/featureFlagService.ts:106-109` — parses `toggleKillSwitchSchema`.
4. `src/repositories/featureFlagRepository.ts:324-333` — writes `isKillSwitched` and `status: "ACTIVE"`.
5. Route — `invalidateFlagCaches(flag.key)` (`[flagId]/route.ts:32`).
6. Next SDK evaluation on this process returns `reason: "KILL_SWITCH"` without recording an exposure
   (`evaluationService.ts:80-91`); other processes keep serving cached snapshots for up to 15 s.

**Exercise — Goal:** trace a rollback's effect on the kill switch. **Check:** after a rollback, state
`isKillSwitched` (`false`, `featureFlagRepository.ts:340`) and explain why an operator might be surprised.

## Flow: Permission rejection on service-account creation
1. `tests/auth/service-account-route.auth.test.ts` — calls `POST()` from `src/app/api/services/route.ts` as a viewer.
2. `src/app/api/services/route.ts` — `POST()` requires `services:write`.
3. `src/lib/http/route-context.ts` — `withUserRoute()` resolves the mocked viewer session.
4. `src/lib/auth/permissions.ts` — `assertPermission()` rejects because viewers cannot write service accounts.
5. `src/lib/http/responses.ts` — `fail()` turns the `ForbiddenError` into a `403`.
6. Returns `403` with an error body.

## Flow: Invalid rollback rejection
1. `src/components/flags/FlagConsole.tsx` — rollback button calls `useRollbackMutation()`.
2. `src/hooks/useFeatureFlags.ts` — `useRollbackMutation()` fires `POST /api/flags/[flagId]/rollback`.
3. `src/app/api/flags/[flagId]/rollback/route.ts` — `POST()` requires `flags:publish`.
4. `src/services/featureFlagService.ts` — `rollbackFeatureFlag()` parses `rollbackSchema`, loads the flag, and verifies the target version.
5. `src/repositories/featureFlagRepository.ts` — `getFeatureFlagById()` provides version history for the check.
6. `src/services/featureFlagService.ts` — throws `ConflictError` when `targetVersion.isPublished` is false.
7. `src/lib/http/responses.ts` — `fail()` returns `409`.
8. Returns `409` with an error body.
