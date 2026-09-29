# Solutions and review

Exercise one returns null because the disabled-capacity guard prevents a write. Exercise two evicts A, the oldest key, leaving B and C. Exercise three retains B while replacing A because size is unchanged. Exercise four removes only the `flag:` key. Exercise five separates size from freshness and security: capacity controls memory, TTL controls age, and key/authorization design controls visibility.

Review [inMemoryCache.ts](../src/lib/cache/inMemoryCache.ts) with five points: one for a defined default capacity, one for zero-capacity behavior, one for oldest-key eviction, one for replacement without accidental eviction, and one for preserving prefix invalidation. Compare the exact [snapshot](snapshots/src-lib-cache-inMemoryCache.ts.before) and the six-case TAP evidence.

A weak implementation deletes the oldest key even when replacing an existing key, causing unnecessary churn. Another sets a default but never uses it. Another makes zero capacity mean “evict after storing,” which still performs an observable write. The chosen contract is simpler: disabled means no storage. This review concerns a local cache primitive only; it should not be expanded into claims about distributed consistency or feature-flag lifecycle correctness.
