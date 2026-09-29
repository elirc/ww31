# Trace lab

Trace `new InMemoryCache(1)`. Construction creates an empty Map and stores maxEntries 1. `set('first','a',1000)` sees size 0, skips eviction, and inserts first. `get('first')` finds a live entry. `set('second','b',1000)` sees size 1 and no existing second key, obtains the first Map key, deletes first, and inserts second. The next get for first is null; second returns b.

| operation | keys before | branch | keys after |
|---|---|---|---|
| set first | empty | insert | first |
| set second | first | evict first | second |
| invalidate second | second | prefix/full rule | empty |

Trace a replacement with capacity one: set first again. `store.has('first')` is true, so eviction is skipped and the value/expiry are overwritten. This is why the guard includes both size and key presence.

Trace zero capacity: `set` returns before Map inspection, so no key exists. A debugger breakpoint on `store.set` should never trigger. The test does not trace the evaluator’s separate snapshot and decision caches; those are consumers of this primitive. Keeping the layer boundary explicit prevents a cache-unit test from being misreported as a flag-evaluation integration test.
