# Domain Model

```mermaid
erDiagram
  User ||--o{ Session : owns
  User ||--o{ FeatureFlag : creates
  User ||--o{ FlagVersion : publishes
  FeatureFlag ||--o{ FlagVersion : versions
  FeatureFlag ||--o{ ExposureMetric : aggregates
  FlagVersion ||--o{ RolloutRule : contains
  FlagVersion ||--o{ FlagDependency : requires
  FlagVersion ||--o{ ExposureMetric : aggregates
  Segment ||--o{ RolloutRule : targets
  FeatureFlag ||--o{ FlagDependency : required_by
  ServiceAccount ||--o{ ExposureMetric : attributed_to
```

Entities:

- `User`
  Schema/model: `prisma/schema.prisma`
  Primary service: `src/services/authService.ts`
  Purpose: human admins/operators/viewers who access the control plane.

- `Session`
  Schema/model: `prisma/schema.prisma`
  Primary service: `src/services/authService.ts`
  Purpose: server-controlled login state resolved by `src/lib/auth/session.ts`.

- `ServiceAccount`
  Schema/model: `prisma/schema.prisma`
  Primary service: `src/services/serviceAccountService.ts`
  Purpose: machine identity for SDK callers, scoped by allowed environments.

- `Segment`
  Schema/model: `prisma/schema.prisma`
  Primary service: `src/services/segmentService.ts`
  Purpose: reusable audience definitions matched by `src/lib/flags/segments.ts`.

- `FeatureFlag`
  Schema/model: `prisma/schema.prisma`
  Primary service: `src/services/featureFlagService.ts`
  Purpose: top-level operator-managed flag with lifecycle state and kill switch.

- `FlagVersion`
  Schema/model: `prisma/schema.prisma`
  Primary service: `src/services/featureFlagService.ts`
  Purpose: immutable rollout configuration snapshots used for publish and rollback.

- `RolloutRule`
  Schema/model: `prisma/schema.prisma`
  Primary service: `src/services/featureFlagService.ts`
  Purpose: environment + segment + percentage targeting entries evaluated in `src/services/evaluationService.ts`.

- `FlagDependency`
  Schema/model: `prisma/schema.prisma`
  Primary service: `src/services/featureFlagService.ts`
  Purpose: version-level requirement edges checked recursively in `src/services/evaluationService.ts`.

- `ExposureMetric`
  Schema/model: `prisma/schema.prisma`
  Primary service: `src/services/exposureMetricService.ts`
  Purpose: aggregated exposure counts for operator dashboards.

## Invariants and where they live

| Invariant | Enforced by |
|---|---|
| One version number per flag | `@@unique([featureFlagId, versionNumber])`, `prisma/schema.prisma:111`; number assigned as max+1 in `featureFlagRepository.ts:276-287` |
| One counter row per flag, version, account, environment, variant and UTC day | `@@unique(...)` at `schema.prisma:151`, upserted in `exposureMetricRepository.ts:28-40` |
| Rollback target is a published version of the same flag | `featureFlagService.ts:118-124` |
| Rule priority unique per environment | `assertUniqueRulePriority`, `featureFlagService.ts:149-160` (service only, no DB constraint) |
| No dependency cycles | evaluation time only, `evaluationService.ts:117-119` |

## State writes on `FeatureFlag`

- Publish sets `activeVersionId` and `status: "ACTIVE"` (`featureFlagRepository.ts:313-319`).
- Rollback sets `activeVersionId`, `status: "ACTIVE"` and clears `isKillSwitched` (`:334-343`).
- Kill switch sets `isKillSwitched` **and** `status: "ACTIVE"` (`:324-333`) — so toggling it on a `DRAFT` flag
  activates the flag.

**Exercise — Goal:** find the surprising write. **Check:** list every repository function that writes
`status: "ACTIVE"` and say which one a reviewer would not expect (`setKillSwitch`).
