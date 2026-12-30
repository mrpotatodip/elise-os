# 0011: A staff invite is a one-time token, and a staff PIN is kept as a PBKDF2 verifier

**Status:** accepted, 2026-12-30.

## Decision

- **A manager manages only what their own stores cover.** Adding a staff role, setting its PIN, ending it and inviting it all need `staff.manage`, and the manager's store list must hold every store of that staff role. A staff role with no store list reaches every store, so only a manager with no store list manages it. Anything else answers "not found".
- **A staff PIN is kept as `pbkdf2-sha256$<iterations>$<salt>$<hash>`,** salt and hash in base64, at 100,000 iterations. A terminal checks a PIN against it offline with WebCrypto (ADR 0005). The offline PIN has its own column, which nothing fills yet.
- **The audit log takes no verifier.** The trigger leaves both columns out of `before` and `after`. The row still says who changed which staff role, and when.
- **Ending a staff role** takes an end time, now if none is given, and clears both verifiers. An ended role is not changed again.
- **An invite** (`party_invites`) is a random token of 32 bytes, kept only as its SHA-256, for one staff member with no login, to an email or a phone. It lasts seven days, works once, and a newer invite to the same person replaces it. Nothing sends it yet: the answer to the manager holds the token.
- **The token is the credential.** `elise_auth` reads the one invite whose hash the transaction names, and the tenant and person come from that row.
- **Accepting** takes either a password, which makes a new login, or a signed-in session, whose login is linked. A new login takes the invite's email, or one the person gives when the invite went to a phone. An email that already has a login is refused: its owner signs in and accepts. `elise_auth` inserts the login and its account; better-auth's sign-up stays off.

The staff role belongs to the platform core, so every module needs these.

## Why

- **Without the store rule a manager of one store could take over another's staff role,** by inviting it to their own email or setting its PIN.
- **A verifier in the audit log would outlive its revocation,** and a PIN of 4 to 6 digits is quick to guess from one.
- **PBKDF2 is what a browser can compute** under a non-extractable key. A Worker's WebCrypto takes no more than 100,000 iterations.
- **A password is never set on an existing login by an invite,** or anyone who can invite an email could take its account.

## Costs

- A new login is made on `elise_auth` before the link is made on `elise_app`. A failure between the two leaves a login that reaches nothing; its owner signs in and accepts.
- An invite sent to the wrong address works until it is replaced, the staff role ends or seven days pass.

## Options not taken

- **A keyed hash with a server secret for the PIN.** A terminal could not check it offline.
- **Linking the login on `elise_platform`.** One transaction for everything, but it passes row-level security by for a request anyone can send.
