# 0021: Offline sign-in checks a sealed verifier, and five wrong tries lock

**Status:** accepted, 2026-12-30. Built with the terminal's offline sign-in.

## Decision

- **The server is asked first.** Only with no connection does the terminal check a staff PIN itself, against the verifier in the terminal copy.
- **The device never stores a verifier as the server sent it.** Before the terminal copy is saved, each verifier's hash is replaced by its HMAC under a key the terminal makes once per pairing, non-extractable, kept in IndexedDB. A check derives the hash from the PIN typed and verifies the HMAC.
- **Five wrong staff PIN tries in a row lock that staff member on that terminal,** counted online and offline. A right PIN starts the count again. The count is kept on the device and survives a restart.
- **A manager unlocks while the terminal is online.** The manager has `staff.manage` in the terminal copy, is not the locked staff member, and the server checks the manager's staff PIN. The manager's own wrong tries count too.
- **Invariant:** a locked staff member signs in on that terminal by no route until unlocked.

The staff role belongs to the platform core, so every module needs these.

## Why

- **An HMAC is one-way:** stored data read without the key tests no guess, where an encrypted verifier could be decrypted by the app and cracked elsewhere.
- **The server already checks the manager's PIN,** so unlocking needs no new route.

## Costs

- The lock and the sealed verifiers slow guessing in the app only. Whoever controls the device can edit the count, or call the key outside the app and try every PIN of 4 to 6 digits. The defences are the forced PIN reset on revoke (ADR 0012) and refusing actions signed after a staff role ended (ADR 0019).
- The server counts no wrong tries (ADR 0012), so the API itself stays unlimited.
- Unpairing or clearing the site's data removes every lock.
- A terminal whose only manager is locked stays locked for them until it is paired again.
- A manager ended or losing `staff.manage` can be offered for unlocking until the next sync. The server still refuses an ended one.
- A revoked terminal keeps its sealed verifiers until it is paired again.

## Options not taken

- **Encrypting the verifier.** The app, or a script in it, could take the verifier back out.
- **Unlocking on the server.** The lock is one terminal's and the server does not know it.
