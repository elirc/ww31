# Worked change

The exact original is [inMemoryCache.ts.before](snapshots/src-lib-cache-inMemoryCache.ts.before). It declared only a Map and methods for TTL reads, writes, and invalidation. The corrected [inMemoryCache.ts](../src/lib/cache/inMemoryCache.ts) adds:

```ts
constructor(private readonly maxEntries = 100) {
  if (!Number.isSafeInteger(maxEntries)) throw new RangeError("maxEntries must be a finite safe integer");
}

set(key, value, ttlMs) {
  if (this.maxEntries <= 0) return;
  if (this.store.size >= this.maxEntries && !this.store.has(key)) {
    const oldestKey = this.store.keys().next().value;
    if (oldestKey !== undefined) this.store.delete(oldestKey);
  }
  this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
}
```

The `!this.store.has(key)` check matters. Replacing a key should refresh its value and expiry without throwing out an unrelated entry. The zero guard matters because an empty Map has no oldest key; without it, a nominally disabled cache would still store values.

The runtime test calls this real class. Capacity zero reads null after a write. Capacity one retains the first value until the second distinct key arrives, then the first read is null and the second succeeds. A third test confirms the existing prefix invalidation behavior remains intact. No evaluator source is altered, so the diff stays at the reusable state primitive.
