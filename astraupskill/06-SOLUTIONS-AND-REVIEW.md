# Solutions and review

## Solutions

1. `null` — the write returns before touching the map.
2. A is evicted. `get` does not reorder keys, so A is still the oldest insertion.
3. B survives; the map does not grow when A is replaced.
4. Only `other` remains.
5. No and no. Capacity bounds memory; TTL (5 s decisions, 15 s snapshots) and route-level
   `invalidateFlagCaches` govern freshness; the key design governs who shares entries.
6. Callers: `src/app/api/flags/route.ts:26`, `[flagId]/publish/route.ts:21`, `[flagId]/rollback/route.ts:22`,
   `[flagId]/route.ts:32`. None in `featureFlagService.ts`.
7. `true`. `actual` is `undefined`, and `undefined !== "DE"`. A missing attribute satisfies `notEquals`, which
   widens exposure — the opposite of the "fail closed" note at line 15.
8. `ACTIVE`. `setKillSwitch` writes `status: "ACTIVE"` along with the flag (`featureFlagRepository.ts:324-333`),
   so toggling the kill switch on a draft promotes it.

## Review rubric for the capacity patch

One point each: defined default; zero-capacity behaviour; oldest-key eviction; replacement without
accidental eviction; prefix invalidation preserved. Compare the snapshot and the six-case evidence. A weak
implementation evicts even on replacement, sets a default but never uses it, or makes zero mean "store then
evict".

## Senior-review findings

1. **Invalidation lives in routes, not the service** — `featureFlagService.ts` never calls
   `invalidateFlagCaches`; any non-route caller leaves stale snapshots for up to 15 s.
2. **Dependent decisions are not invalidated** — invalidating flag B (`evaluationService.ts:215-216`) leaves
   cached decisions for flags that depend on B for up to 5 s.
3. **Dependencies record their own exposures** — the recursive `evaluateFlag` at
   `evaluationService.ts:125-131` writes an exposure metric for the dependency, so dashboards count
   exposures that no client asked for.
4. **`notEquals` fails open on missing attributes** — `src/lib/flags/segments.ts:19-20`.
5. **Cycles are detected only at evaluation time** — `publishFlagVersion` (`featureFlagService.ts:79-104`)
   accepts dependencies without checking for cycles (a flag may even depend on itself); the SDK then gets a
   409 `ConflictError` from `evaluationService.ts:117-119`.
6. **Version number race** — `createPublishedVersion` reads the max version then inserts max+1
   (`featureFlagRepository.ts:277-287`); concurrent publishes collide on
   `@@unique([featureFlagId, versionNumber])` (`schema.prisma:111`) and one fails.
7. **Kill switch promotes drafts** — see solution 8.
8. **Misnamed scrypt parameter** — `SCRYPT_COST = 64` in `src/lib/auth/password.ts:9` is passed as the key
   length, not the cost; `verifyPassword` calls `timingSafeEqual` without a length check (line 28), so a
   malformed stored hash throws instead of returning false.
9. **Early returns skip exposure** — kill-switched and missing flags return without recording exposure
   (`evaluationService.ts:54-91`), so the dashboard undercounts kill-switch impact.
10. **Test blind spots** — no tests for evaluation, invalidation, segment operators, or publish races.
