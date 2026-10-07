# Testing and debugging

## Harnesses

| Harness | Files | Command |
|---|---|---|
| Vitest | `tests/auth/service-account-route.auth.test.ts`, `tests/isolation/sdk-environment-scope.test.ts`, `tests/state/rollback-transition.test.ts`, `tests/validation/segment-schema.test.ts` | `npm test` (`vitest run`) |
| `node:test` VM lab | `tests/runtime-cache-capacity.test.mjs` | `node --experimental-vm-modules --test tests/runtime-cache-capacity.test.mjs` |

The lab fixes `Date.now()` at 1000 (line 7) so no entry expires during a capacity test; capacity behaviour
is deterministic and needs no sleeping.

## Debugging ladder

1. **Capacity zero returns a value.** Inspect the early return at lines 37-39 and the constructor field.
2. **Capacity one keeps the first key.** Log `[...store.keys()]` before and after the second distinct
   insert. Expected: `['first']` then `['second']`.
3. **Replacement evicts an unrelated key.** The `has(key)` guard at line 42 is missing.
4. **Empty-string key never evicted.** Line 44 was changed to a truthiness check.
5. **Construction with `NaN` succeeds.** The `isSafeInteger` check at line 16 was removed.

## What the lab does not cover

Memory use, the evaluator, route invalidation, multiple processes, and TTL expiry (the clock never moves).

## Evaluator-level follow-ups

- Evaluate a flag, publish a new version through `POST /api/flags/[flagId]/publish`, evaluate again.
  **Check:** the second result has the new `versionNumber` and `fromCache: false`, because the route
  invalidated `flagKey:` keys and the decision key includes `versionId`.
- Call `publishFlagVersion` directly (not through the route) and evaluate. **Check:** the old snapshot is
  served until its 15 s TTL ends, because the service never calls `invalidateFlagCaches`.
- Evaluate a flag with a dependency. **Check:** exposure rows are written for both the dependency and the
  parent (the recursive `evaluateFlag` call records its own exposure).
