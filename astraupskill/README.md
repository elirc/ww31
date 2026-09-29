# In-memory cache capacity course

This course follows [inMemoryCache.ts](../src/lib/cache/inMemoryCache.ts), used by [evaluationService.ts](../src/services/evaluationService.ts) for flag snapshots and decisions. The original class had a TTL and an `invalidate` method, but no constructor capacity and no eviction policy. The new implementation gives `maxEntries` a default of 100, treats zero or negative capacity as disabled, and removes the oldest insertion-order key before adding a new key when full.

The runtime [runtime-cache-capacity.test.mjs](../tests/runtime-cache-capacity.test.mjs) executes the actual TypeScript class through [load-typescript.mjs](../tests/helpers/load-typescript.mjs). It checks that capacity zero stores nothing, capacity one evicts the first key when a second arrives, and prefix invalidation removes only matching keys. Evidence is [the TAP log](evidence/crud-b06-astra-runtime.log).

This is an in-memory process-local bound. It does not make caches distributed, transactional, or authorization-aware. The evaluator still controls TTL and invalidates after flag mutations through its route integration. The chapters map the state machine, explain insertion order, show the exact diff, and give exercises about disabled caches, replacement, and operational limits. The original bytes are in [the snapshot](snapshots/src-lib-cache-inMemoryCache.ts.before).

Invalid numeric capacities now throw RangeError at construction rather than weakening the bound. Six deterministic tests also cover replacement, empty keys, default capacity and full invalidation.
