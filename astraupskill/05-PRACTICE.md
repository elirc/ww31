# Practice

## 1 — disabled cache
**Goal:** Apply the zero guard. `new InMemoryCache(0)`, `set('x', 1, 5000)`, `get('x')`.
**Check:** You predict `null` and cite `inMemoryCache.ts:37-39`.

## 2 — FIFO order
**Goal:** Predict eviction. Capacity 2: set A, set B, `get(A)`, set C.
**Check:** You name the evicted key (A) and explain why the read did not protect it.

## 3 — replacement
**Goal:** Protect unrelated entries. Capacity 2: set A, set B, set A again.
**Check:** B survives; you cite the `has(key)` guard on line 42.

## 4 — prefix invalidation
**Goal:** Read `invalidate`. Store `flag:a` and `other`, call `invalidate('flag:')`.
**Check:** Only `other` remains (lines 61-65).

## 5 — limits
**Goal:** Separate concerns. Does `maxEntries` prevent stale decisions? Tenant leakage?
**Check:** You answer "no" to both and name what does control freshness (TTL and route-level invalidation).

## 6 — invalidation reach
**Goal:** Find the gap in where invalidation is called.
**Check:** Grep `invalidateFlagCaches` and list every caller. You should find only route files under
`src/app/api/flags/`, and conclude that a service-level caller (a script, a test, a future job) would not
invalidate.

## 7 — fail-open segment rule
**Goal:** Test the "fail closed" claim. A segment rule `{ attribute: "country", operator: "notEquals", value: "DE" }`
is evaluated for a subject with no `country` attribute.
**Check:** You state whether `matchesSegment` returns true or false, citing `src/lib/flags/segments.ts:19-20`,
and compare with the comment at line 15.

## 8 — kill switch on a draft
**Goal:** Read a state write. Call `setFlagKillSwitch` on a `DRAFT` flag.
**Check:** You state the flag's `status` afterwards, citing `featureFlagRepository.ts` `setKillSwitch`.
