# Concepts: bounded state and insertion order

## Size and lifetime are independent

TTL answers "when is a value stale"; capacity answers "how many values may occupy memory". The original
class had TTL but no capacity. Because the decision key includes the subject key and every attribute
(`evaluationService.ts:232-244`), every distinct user produces a distinct key. Expired entries are deleted
only when read again (`inMemoryCache.ts:28-31`), so a long-running evaluator serving many users would
accumulate entries that are never read again — the map grows with the number of distinct subjects.

## The bounded contract

| Configuration | Write behaviour |
|---|---|
| not a safe integer (`NaN`, `Infinity`, `1.5`) | constructor throws `RangeError` |
| `<= 0` | write ignored |
| `n`, map below `n` | insert |
| `n`, full, new key | delete oldest inserted key, then insert |
| `n`, full, existing key | replace in place; no eviction |

Replacing an existing key keeps its original insertion position (JavaScript `Map.set` on an existing key does
not move it), so a frequently refreshed key can still be the next one evicted. Reads never reorder. This is
FIFO, not LRU.

## What capacity does not do

- **Freshness.** A cached decision can be up to 5 s old, a snapshot up to 15 s, in any process that did not
  handle the write. Route-level invalidation only reaches the current process.
- **Dependency freshness.** Flag A's decision embeds the result of dependency B, but invalidating B only
  deletes keys prefixed `B:`. A's cached decision can reflect B's old state for up to 5 s.
- **Authorization.** Decisions are not secret across service accounts in this model, and the key does not
  include the account; that is consistent with the data, but capacity is not a security control.
- **Memory in bytes.** One large snapshot counts the same as one boolean.

## Thrashing

With 100 entries and FIFO, a workload with more than 100 distinct (flag, subject, attributes) combinations
per 5 seconds evicts entries before they can be reused, so the decision cache's hit rate drops toward zero.
The snapshot cache shares the same 100-entry default but only holds one entry per flag key, so it is far
less likely to thrash.

## Exercise

**Goal:** Reason about the default.
**Check:** With 3 flags and 50 distinct subjects evaluating each flag within 5 seconds, how many decision
entries are attempted (150) and how many survive at the end (100, the most recent insertions)?
