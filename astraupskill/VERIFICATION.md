# Verification

## Artifacts in this repository

- Changed source: [src/lib/cache/inMemoryCache.ts](../src/lib/cache/inMemoryCache.ts) (lines 15-19, 37-39, 42-47).
- Exact original bytes: [snapshots/src-lib-cache-inMemoryCache.ts.before](snapshots/src-lib-cache-inMemoryCache.ts.before).
- Runtime test: [tests/runtime-cache-capacity.test.mjs](../tests/runtime-cache-capacity.test.mjs) via [tests/helpers/load-typescript.mjs](../tests/helpers/load-typescript.mjs).
- Recorded summary: [evidence/results.json](evidence/results.json).

Earlier versions linked a TAP capture (`crud-b06-astra-runtime.log`); that file is not present in this
repository's `evidence/` folder.

## Recorded command and result (historical)

```text
node --experimental-vm-modules --test tests/runtime-cache-capacity.test.mjs
```

Recorded: 6 tests passed, 0 failed — zero capacity ignores writes; capacity one evicts the oldest distinct
key; prefix invalidation is selective; replacement retains unrelated keys and FIFO order (including `''`);
invalid capacities throw and negative capacity disables; default bound of 100 and full invalidation. Re-run
before relying on it.

## Limits

No evaluator, route, database, multiple processes, memory profiler, or concurrency ran. The bound is
per-instance and per-process, counts entries rather than bytes, and says nothing about freshness. Pair this
evidence with evaluator-level tests before changing cache construction or the flag lifecycle.

## Related findings (not addressed)

Route-only invalidation, dependent-decision staleness, dependency exposures, and the `notEquals` fail-open
segment rule — see [06-SOLUTIONS-AND-REVIEW.md](06-SOLUTIONS-AND-REVIEW.md).
