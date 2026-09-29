# Practice

Exercise one: construct `new InMemoryCache(0)`, call `set('x', 1, 5000)`, and predict `get('x')`. Answer: null, because disabled capacity returns before insertion.

Exercise two: with capacity two, insert A then B, then C. Which key disappears? A, because Map iteration preserves insertion order and C is a new key. Explain why this is FIFO-like rather than LRU: reading A does not move it.

Exercise three: with capacity two, insert A and B, then replace A. Should B disappear? No. The existing-key check prevents eviction when map size does not increase. Add a regression if a future refactor changes this behavior.

Exercise four: call `invalidate('flag:')` after storing `flag:a` and `other`. Which values remain? Only `other`. This is a prefix contract, distinct from full invalidation with no argument.

Exercise five: ask whether maxEntries prevents stale flag decisions. It does not. TTL and mutation-route invalidation govern freshness. Ask whether it prevents tenant leakage. It does not. Key design and authorization govern that boundary. State these limits before recommending the cache as a security control.
