# Testing Rationale

## `tests/auth/service-account-route.auth.test.ts` — viewer cannot provision a service account
This behavior matters because service credentials in `src/app/api/services/route.ts` are high-blast-radius secrets. If a viewer could call the route successfully, they could create machine identities that bypass normal UI constraints and evaluate flags across services.

A stronger production test suite would also cover:
- admin success for the same route
- operator rejection for `services:write`
- session expiry and missing-session cases through `src/lib/auth/session.ts`

## `tests/validation/segment-schema.test.ts` — segment schema rejects empty rules
This matters because `src/services/evaluationService.ts` treats stored segment rules as trusted input after validation in `src/services/segmentService.ts`. If empty segments were accepted casually, later engineers might interpret them as “match all,” which would silently widen rollouts.

A stronger production test suite would also cover:
- each supported operator in `src/lib/validation/segmentSchemas.ts`
- bad attribute value types
- end-to-end creation through `src/app/api/segments/route.ts`

## `tests/state/rollback-transition.test.ts` — rollback rejects unpublished versions
This matters because rollback in `src/services/featureFlagService.ts` is an operational recovery feature. If unpublished versions were eligible, an emergency rollback could accidentally activate unreviewed config and turn a bad incident into a worse one.

A stronger production test suite would also cover:
- rollback to a valid older published version
- rollback attempts across different flag IDs
- kill-switch clearing behavior after a successful rollback

## `tests/isolation/sdk-environment-scope.test.ts` — service account cannot evaluate a disallowed environment
This matters because environment scope in `src/app/api/sdk/evaluate/route.ts` is the project’s main machine-caller isolation boundary. Missing this check would let staging credentials inspect or influence production rollout behavior.

A stronger production test suite would also cover:
- valid staging evaluation
- inactive service account rejection via `src/lib/auth/session.ts`
- exposure metric writes only after authorization succeeds

## `tests/runtime-cache-capacity.test.mjs` — six cache-capacity cases
Added with the `astraupskill/` course, run with `node --experimental-vm-modules --test` (not Vitest). It loads the
real `InMemoryCache` with a fixed clock and pins zero capacity, FIFO eviction, selective invalidation, replacement
without eviction (including the `''` key), invalid-capacity rejection, and the default bound.

## Missing tests with the defect each would catch

| Test | Defect | Location |
|---|---|---|
| Segment `notEquals` with the attribute absent | Rule matches (fails open) | `src/lib/flags/segments.ts:19-20` |
| Evaluate flag with a dependency, count exposure rows | Dependency exposures recorded too | `src/services/evaluationService.ts:125-131` |
| Publish a self-dependency, then evaluate | Cycle accepted at publish, 409 at evaluation | `featureFlagService.ts:79-104`, `evaluationService.ts:117-119` |
| Kill-switch a `DRAFT` flag | Flag becomes `ACTIVE` | `featureFlagRepository.ts:324-333` |
| Two concurrent publishes | Unique-constraint failure on version number | `featureFlagRepository.ts:276-287` |
| Rollback, then evaluate within 15 s on a second process | Stale snapshot | `evaluationService.ts:219-230` |

**Exercise — Goal:** write the cheapest one. **Check:** the segment test needs no database — call
`matchesSegment([{ attribute: "country", operator: "notEquals", value: "DE" }], {})` and assert the result you
believe is correct; today it returns `true`.
