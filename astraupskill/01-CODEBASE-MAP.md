# Codebase map

[EvaluationService](../src/services/evaluationService.ts) owns two `InMemoryCache` instances: one for flag snapshots and one for subject decisions. It reads cached values during evaluation and exports `invalidateFlagCaches` for publish, rollback, kill-switch, and flag routes. The cache implementation [inMemoryCache.ts](../src/lib/cache/inMemoryCache.ts) owns `get`, `set`, and prefix or full invalidation.

The corrected class now has a constructor parameter, `maxEntries`, defaulting to 100. `set` returns immediately when capacity is nonpositive. For a full usable map, it deletes the first key unless the write replaces an existing key, then stores the new entry with its TTL. JavaScript Map iteration provides insertion order for this bounded policy.

The test [runtime-cache-capacity.test.mjs](../tests/runtime-cache-capacity.test.mjs) loads actual source and supplies only a fixed clock; the class has no imported behavior dependencies. Its six cases observe the public API. Trace table:

| call | state consequence |
|---|---|
| set at zero | no entry |
| second set at capacity one | oldest key removed |
| invalidate prefix | matching keys removed only |

The test does not run flag evaluation or route invalidation. That separation keeps its claims precise while still exercising the production cache logic.
