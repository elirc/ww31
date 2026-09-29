# Concepts: bounded state and insertion order

A cache has two independent controls: lifetime and size. TTL answers when a value is stale; capacity answers how many live values may occupy memory. The baseline implemented lifetime but left size unbounded because the class had no max-entry field. A long-running evaluator could accumulate keys until process memory became the practical limit.

The patch defines a bounded map. `maxEntries <= 0` means disabled, which is useful for testing or emergency configuration. For positive capacity, a new key at a full map evicts the first insertion-order key. Rewriting an existing key does not evict another entry because the map size will not grow. This is a simple FIFO-like policy; it is not a true LRU policy because reads do not move keys.

| configuration | write behavior |
|---|---|
| zero | ignore write |
| one, empty | store key |
| one, full, new key | delete oldest then store |
| full, existing key | replace in place |

The contract remains process-local. Multiple server instances have separate maps, and `invalidate` must still be called by mutation routes. A capacity bound also does not filter data by user or tenant. Students should distinguish memory safety, freshness, and authorization rather than claiming one solves the others.

Configuration also needs a numeric contract. NaN or Infinity can make a comparison silently fail to bound the map, while fractions create ambiguous capacities. The constructor rejects values that are not safe integers. Finite zero and negative integers disable storage.
