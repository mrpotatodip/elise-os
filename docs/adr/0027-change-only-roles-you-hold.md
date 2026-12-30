# 0027: A staff manager changes no permission role that outranks their own

**Status:** accepted, 2026-12-31.

## Decision

Extends ADR 0022 to `PATCH /permission-roles/:roleId`, which renames a permission role or replaces its permissions.

- **Invariant:** with `staff.manage`, nobody changes a permission role that holds a permission they do not hold, not even its name.
- **Invariant:** they add to a permission role no permission they do not hold.
- A refusal answers `PERMISSION_NOT_HELD`.
- A change applies from the next request of everyone with that role, because permissions are read with each request.

## Why

- A role is shared by staff. Without the first rule, a manager could strip an owner's role of permissions.
- Without the second, `staff.manage` is every permission.

## Costs

- A role with a permission that nobody holds can be changed by nobody.
- A manager can remove a permission from their own role and cannot add it back.

## Options not taken

- **Only check added permissions.** A manager could then remove permissions from the roles of people above them.
