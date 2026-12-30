# 0026: Sign-in tries are counted per email in the database

**Status:** accepted, 2026-12-31.

## Decision

- **Five tries for one email in 15 minutes.** `platform_sign_in_tries` counts them. Later tries answer 429 `TOO_MANY_TRIES`, with the right password too, until 15 minutes after the first. A sign-in that works starts the count again.
- **Invariant:** a try is counted and committed before its password is checked, so tries sent at once cannot share a count.
- **An email with no login is counted the same way,** so the answer does not say which emails have one.
- **better-auth's own limiter is off.** It counts in one isolate's memory, and with no client IP it puts every caller in one bucket.
- **A forgotten password is reset by a command** (`reset-password`), on `elise_platform`. It sets the password, ends the login's sessions and clears its count.

Logins belong to the platform core, so every module needs these.

## Why

- A Worker runs in many isolates, so only a shared store holds a limit. The database is already on the sign-in path.
- The API sits behind the web app's service binding, so an IP it reads is not one it can trust. The email is what a guess is aimed at.

## Costs

- Whoever knows an email can keep its owner from signing in, for as long as they keep trying. The command clears the count.
- One password tried across many emails is not limited.
- Every sign-in writes to the database twice more, and drops counts older than 15 minutes.

## Options not taken

- **A count per client IP.** It needs the web app to pass the address on, and it does not stop guesses spread over many addresses.
- **better-auth's database storage.** It keys by IP and path only, and reads the clock itself.
- **A Workers rate limiting binding.** Its count is per location, and its windows are at most a minute.
