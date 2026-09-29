# Testing and debugging

Run `node --experimental-vm-modules --test tests/runtime-cache-capacity.test.mjs`. The helper [load-typescript.mjs](../tests/helpers/load-typescript.mjs) loads actual [inMemoryCache.ts](../src/lib/cache/inMemoryCache.ts); there are no copied cache functions in the test. The TAP output is [ed24cac9b9f3-runtime-cache-capacity.tap.txt](evidence/crud-b06-astra-runtime.log).

Start debugging with capacity zero. If `get` returns a value, inspect the constructor field and the early return in `set`. For capacity one, log Map keys before and after the second distinct insertion. The expected sequence is first, then second. If the first remains, eviction either did not run or used a different ordering assumption. If replacing an existing key evicts another entry, the `has` guard is missing.

The third test protects prefix invalidation. It stores `flag:a` and `other`, invalidates `flag:`, then expects only the first to disappear. This catches an overbroad fix that clears the whole cache whenever capacity changes.

The harness does not measure memory, invoke evaluation, or simulate multiple processes. A production follow-up should construct evaluator caches with an explicit capacity and run publish/rollback invalidation through the real application. Avoid sleep-based TTL checks here; capacity behavior is deterministic and does not need time.
