# Codebase map

## Layers

| Layer | Files |
|---|---|
| Routes | `src/app/api/**/route.ts`, wrapped by `withUserRoute`, `withServiceRoute` or `withPublicRoute` (`src/lib/http/route-context.ts:23-55`) |
| Identity | `src/lib/auth/session.ts` — cookie session (`requireUserSession`, lines 27-49) and bearer service token (`requireServiceAccount`, lines 51-79); both look up an HMAC of the token (`src/lib/auth/token.ts:15-18`) |
| RBAC | `src/lib/auth/permissions.ts` — permission -> roles matrix (lines 21-30) |
| Validation | `src/lib/validation/*.ts` (Zod) |
| Services | `featureFlagService.ts` (create, publish, rollback, kill switch), `evaluationService.ts` (runtime decisions), `exposureMetricService.ts` |
| Repositories | `featureFlagRepository.ts`, `exposureMetricRepository.ts`, and others |
| Flag logic | `src/lib/flags/bucketing.ts` (SHA-256 bucket 0-99), `src/lib/flags/segments.ts` (rule matching) |
| Cache | `src/lib/cache/inMemoryCache.ts` |

## Walkthrough: `POST /api/sdk/evaluate`

1. `withServiceRoute` (`route-context.ts:39-47`) authenticates the bearer token **first**; an inactive or
   unknown account is 401 (`session.ts:64-66`).
2. The handler parses the body with `evaluationRequestSchema` (`src/app/api/sdk/evaluate/route.ts:17`) and
   rejects environments outside `allowedEnvironments` with 403 (lines 20-22).
3. `evaluateFlag` (`evaluationService.ts:51-206`):
   - `loadFlagSnapshot` (219-230) checks `snapshotCache` under key `` `${flagKey}:snapshot` ``, else loads
     from the repository and caches for 15 s;
   - missing flag, no active version, or kill switch return early **without** caching or recording exposure
     (54-91);
   - the decision key is `flagKey:versionId:environment:subjectKey:sortedAttributesJSON` (232-244);
   - a cached decision records an exposure and returns `fromCache: true` (101-115);
   - cycle detection (117-121), then each dependency is evaluated recursively (124-166) — a failed
     dependency yields `DEPENDENCY_BLOCKED`, which is cached and recorded;
   - the bucket is computed (168), the first enabled rule for the environment whose segment matches and whose
     `percentage` exceeds the bucket wins (170-183);
   - the result is cached for 5 s (196) and an exposure is recorded (197-203).

## Where invalidation happens

`invalidateFlagCaches(flagKey)` (208-217) deletes keys starting with `` `${flagKey}:` `` from both caches.
It is called by the routes after create, publish, rollback and kill-switch/update — never by
`featureFlagService` itself. Flag keys match `/^[a-z0-9._-]+$/` (`featureFlagSchemas.ts:33`), so they cannot
contain `:` and the prefix cannot accidentally match another flag.

## Exercise

**Goal:** Count cache entries for one request.
**Check:** For an evaluation of flag A that depends on flag B, both cache-cold, list the keys written:
`A:snapshot`, `B:snapshot`, B's decision key, A's decision key — four entries out of the 100-entry default
per cache instance (two in each cache).
