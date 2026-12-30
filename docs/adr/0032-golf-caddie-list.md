# 0032: Golf caddie list

**Status:** accepted, 2026-12-31.

## Decision

The caddie role of ADR 0007 is `golf_caddies`: a person party with a number and a status, `active` or `ended`. A round may name one (`golf_rounds.caddie_id`).

- **Invariants:**
  - A number is unique among the active caddies of a tenant.
  - Only an active caddie can be chosen for a round.
  - A finished, partial or cancelled round keeps its caddie.
  - Changing the list needs the `caddie.manage` permission, and each change is in the audit log.
- **Offline:** a passport that names a caddie who was ended since the terminal's last copy is still opened, without the caddie, and flagged `CADDIE_NOT_ACTIVE`. Choosing that caddie by its own action is refused.

## Why

- **Ending, not deleting,** keeps the caddie of past rounds.
- **The passport survives** because the lines and payment queued after it need it. A caddie is only required before the round starts (ADR 0025).

## Costs

- The terminal's copy holds ended caddies too, to name the one a round already has.
- A Manager role made before this has no `caddie.manage`, and no one can grant what they do not hold (ADR 0022). Golf is not live, so no role is changed by the migration.

## Options not taken

- **Whether the caddie fee passes to the caddie** (ADR 0007). Caddie payout is not in this release.
