# Verification

The changed baseline is [src/lib/cache/inMemoryCache.ts](../src/lib/cache/inMemoryCache.ts), with exact original bytes at [src-lib-cache-inMemoryCache.ts.before](snapshots/src-lib-cache-inMemoryCache.ts.before). Runtime coverage is [runtime-cache-capacity.test.mjs](../tests/runtime-cache-capacity.test.mjs), using [load-typescript.mjs](../tests/helpers/load-typescript.mjs), and captured at [ed24cac9b9f3-runtime-cache-capacity.tap.txt](evidence/crud-b06-astra-runtime.log).

Executed command:

```text
node --experimental-vm-modules --test tests/runtime-cache-capacity.test.mjs
```

Result: 6 tests passed, 0 failed. The first proves zero-capacity writes are ignored. The second proves a positive cache evicts the oldest distinct key at capacity while retaining the new key. The third proves prefix invalidation remains selective. These tests execute the production class directly; the helper is only the TypeScript VM bridge.

No feature-flag evaluator, route, database, distributed process, memory profiler, or concurrency test ran. The fix defines an in-memory capacity policy and does not guarantee global cache bounds across workers. TTL freshness and mutation invalidation remain separate behaviors. Reviewers should pair this evidence with evaluator-level tests if changing cache construction or flag lifecycle code.

The snapshot check confirms only capacity behavior changed; existing expiration and invalidation logic remain visible for reviewer inspection.

Three added cases verify replacement retains unrelated keys and FIFO ordering (including the empty-string key), invalid numeric capacity rejection plus negative disabled behavior, and the default100 bound plus full invalidation. A fixed VM clock prevents incidental TTL expiry from making capacity tests flaky. Capacity counts entries, not bytes: a single large value can still consume substantial memory.

## Astra execution evidence

The captured focused production-source suite executed 6 tests: all passed, zero failed and zero skipped. Read the [captured output](evidence/crud-b06-astra-runtime.log) and [exact command and limits](evidence/results.json). Earlier check records remain preserved in the workspace.
