# 0045: The first golf membership is a holder, a number and a status

**Status:** accepted and built, 2027-01-02. It is the first part of the golf membership of ADR 0007.

## Decision

- **Entity:** `golf_memberships` holds a holder party, a member number and a status, active or ended.
- **Holder:** a customer who is a person.
- **Invariant:** a member number is unique in the tenant whatever its case, ended memberships included.
- **Invariant:** a person holds one active membership at most.
- **Invariant:** a membership is never deleted, and only its status changes. A new one takes a new number.
- **Permission:** `membership.manage`, for the list and for changes. A migration gives it to the roles that hold `caddie.manage` where golf is on.

## Why

- **The front desk needs the number first,** to tell two players with one name apart.
- **A number that is never used again** keeps old slips and passports pointing at one person.

## Left for later

- Categories, and the customer group a membership decides.
- Start and expiry dates, and dues.
- People covered by another person's membership.
- Memberships held by an organisation.
- Importing members from a file.
- Merging two parties for the same person.
