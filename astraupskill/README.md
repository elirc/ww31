# In-memory cache capacity course

This course follows [src/lib/cache/inMemoryCache.ts](../src/lib/cache/inMemoryCache.ts) in Flagship, a
feature-flag control plane (Next.js, Prisma/PostgreSQL, Zod, React Query). The cache backs the runtime
evaluator: [src/services/evaluationService.ts](../src/services/evaluationService.ts) creates two instances
at module load — `snapshotCache` for flag graphs (line 48, entries live 15 s, line 228) and `decisionCache`
for per-subject decisions (line 49, entries live 5 s, lines 155 and 196). Both use the default capacity.

## The change

The original class ([snapshots/src-lib-cache-inMemoryCache.ts.before](snapshots/src-lib-cache-inMemoryCache.ts.before))
had TTL reads, writes and prefix invalidation, but no capacity: the map could grow without limit. The
current class:

- takes `maxEntries` with default 100 and rejects anything that is not a safe integer with `RangeError`
  (lines 15-19);
- ignores writes when `maxEntries <= 0` (lines 37-39);
- when full and the key is new, deletes the oldest key in insertion order (lines 42-47) — note the
  `oldestKey !== undefined` check, which correctly handles an empty-string key;
- otherwise stores `{ value, expiresAt: now + ttl }` (lines 49-52).

Reads (`get`, lines 21-34) treat `expiresAt <= now` as expired and delete lazily.

## The runtime check

[tests/runtime-cache-capacity.test.mjs](../tests/runtime-cache-capacity.test.mjs) loads the real class
through [tests/helpers/load-typescript.mjs](../tests/helpers/load-typescript.mjs) with `Date.now()` fixed at
1000 (line 7), and defines six tests: zero capacity stores nothing; capacity one evicts the first key;
prefix invalidation is selective; replacing a key at capacity keeps unrelated keys and insertion order
(including the `''` key); invalid capacities throw and negative disables; and the default bound plus full
invalidation.

## Course map

| File | Topic |
|---|---|
| [01-CODEBASE-MAP.md](01-CODEBASE-MAP.md) | The evaluator path and where each cache sits |
| [02-CONCEPTS.md](02-CONCEPTS.md) | Size vs freshness vs authorization; FIFO vs LRU |
| [03-WORKED-CHANGE.md](03-WORKED-CHANGE.md) | The diff, line by line |
| [04-TESTING-AND-DEBUGGING.md](04-TESTING-AND-DEBUGGING.md) | Harnesses and debugging ladder |
| [05-PRACTICE.md](05-PRACTICE.md) | Exercises with Goal and Check |
| [06-SOLUTIONS-AND-REVIEW.md](06-SOLUTIONS-AND-REVIEW.md) | Answers and senior-review findings |
| [07-TRACE-LAB.md](07-TRACE-LAB.md) | Trace tables |
| [VERIFICATION.md](VERIFICATION.md) | What the evidence supports |

## Limits

The cache is process-local. Invalidation is triggered by the flag routes, not the service
(`src/app/api/flags/route.ts:26`, `[flagId]/publish/route.ts:21`, `[flagId]/rollback/route.ts:22`,
`[flagId]/route.ts:32`), so it only clears the cache in the process that handled the write. Capacity counts
entries, not bytes, and does nothing for freshness or authorization.
