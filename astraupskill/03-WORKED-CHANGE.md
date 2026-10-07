# Worked change

The before-state is [snapshots/src-lib-cache-inMemoryCache.ts.before](snapshots/src-lib-cache-inMemoryCache.ts.before).
Three hunks were added (compare with `diff --strip-trailing-cr`):

```ts
// lines 15-19
constructor(private readonly maxEntries = 100) {
  if (!Number.isSafeInteger(maxEntries)) {
    throw new RangeError("maxEntries must be a finite safe integer");
  }
}

// lines 37-39, inside set()
if (this.maxEntries <= 0) {
  return;
}

// lines 42-47, inside set()
if (this.store.size >= this.maxEntries && !this.store.has(key)) {
  const oldestKey = this.store.keys().next().value;
  if (oldestKey !== undefined) {
    this.store.delete(oldestKey);
  }
}
```

`get` and `invalidate` are unchanged.

## Why each guard exists

- **`Number.isSafeInteger`.** `size >= NaN` is always false, so a `NaN` capacity would silently disable
  eviction; `Infinity` would do the same honestly. Fractions make the bound ambiguous.
- **`maxEntries <= 0` early return.** Without it, an empty map has no oldest key to delete, so a "disabled"
  cache would still store the first value.
- **`!this.store.has(key)`.** Replacing a key does not grow the map, so evicting another entry would be
  pure churn.
- **`oldestKey !== undefined`.** A truthiness check (`if (oldestKey)`) would skip eviction when the oldest
  key is `''`; the lab's fourth test uses `''` precisely to pin this.

## What did not change

The evaluator still constructs both caches with the default (`evaluationService.ts:48-49`). No call site
passes a capacity, so the effective bound is 100 entries per cache per process.

## Exercise

**Goal:** Predict a regression.
**Check:** If line 44 were changed to `if (oldestKey)`, which lab test fails? Expected: test 4
(replacement at capacity), because the oldest key is `''` and would never be evicted, so after
`set('c', 4, 1000)` the map would exceed capacity and `get('')` would return 3 instead of `null`.
