# 0022: A staff manager grants no more than they hold

**Status:** accepted, 2026-12-30.

## Decision

- **Permission roles are made and listed at `/permission-roles`,** by staff with `staff.manage`. A role is tenant-wide.
- **Invariant:** with `staff.manage`, nobody makes a permission role, or gives one to a staff member, that holds a permission they do not hold.
- **Invariant:** they set the staff PIN of, or invite, no staff member who holds a permission they do not hold.
- A refusal answers `PERMISSION_NOT_HELD`.

Permission roles and staff belong to the platform core, so every module needs these.

## Why

- Without them `staff.manage` is every permission: make a role with all of them, or set an owner's PIN and sign in as the owner.

## Costs

- A new permission must be added to the roles of the people who hand it out, or nobody can grant it.
- Ending a staff role takes `staff.manage` only, whatever the target holds.

## Options not taken

- **A separate `role.manage` permission.** Every existing manager role would need it added, and it would not stop the takeover by PIN or invite.
