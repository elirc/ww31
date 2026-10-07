# Trace lab

## Table A — `new InMemoryCache(1)`, clock fixed at 1000

| Operation | Keys before | Branch | Keys after |
|---|---|---|---|
| `set('first','a',1000)` | — | size 0 < 1: insert | first |
| `get('first')` | first | expiresAt 2000 > 1000: hit | first |
| `set('second','b',1000)` | first | full, new key: evict `first` | second |
| `set('second','c',1000)` | second | full, existing key: replace | second |
| `invalidate('sec')` | second | prefix match | — |

## Table B — capacity 2 with an empty-string key (lab test 4)

| Operation | Keys after | Note |
|---|---|---|
| `set('',1)` | `''` | |
| `set('b',2)` | `''`, `b` | |
| `set('',3)` | `''`, `b` | replace; `''` keeps first position |
| `set('c',4)` | `b`, `c` | `''` is the oldest and is evicted (needs `!== undefined`, line 44) |

## Table C — evaluator cache traffic (derived from `evaluationService.ts`)

| Request | snapshotCache | decisionCache | Exposure rows |
|---|---|---|---|
| A (no deps), cold | set `A:snapshot` | set A decision | 1 for A |
| A again within 5 s | hit | hit (`fromCache: true`) | 1 for A |
| A kill-switched | hit or set | none | 0 |
| A depends on B, cold | set both snapshots | set B and A decisions | 1 for B, 1 for A |

A debugger breakpoint on `store.set` in a capacity-zero cache should never fire. The lab does not exercise
Table C; it is derived by reading the evaluator.

## Exercise

**Goal:** Trace an invalidation.
**Check:** After `POST /api/flags/<id>/publish` for flag `checkout`, list which keys `invalidateFlagCaches("checkout")`
removes (every key starting with `checkout:` in both caches) and which survive (keys for other flags,
including flags that depend on `checkout`).
