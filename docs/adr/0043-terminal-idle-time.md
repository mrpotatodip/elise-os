# 0043: An idle terminal asks for the staff PIN again

**Status:** accepted and built, 2027-01-01 (issues 122 and 123).

## Decision

- **After 5 minutes with no touch or key press,** a signed-in terminal shows the staff PIN keypad in place of the screen. This is the idle time. It is fixed, not a setting.
- **The screen is hidden, not removed,** with its dialogs and menus. The right staff PIN shows it again as it was, half-filled forms included.
- **The PIN is checked as at sign-in:** by the server, or on the device with no connection, and wrong tries count toward the five-try lock (ADR 0021, 0023).
- **Anyone else signs the first person out** from the keypad and signs in from the staff list.
- **A tablet that slept** asks as soon as it wakes, and the touch that wakes it does not start the idle time again.
- **Invariant:** nothing on an idle terminal's signed-in screen is seen, pressed or read by a screen reader.
- **A page loaded again keeps the staff member signed in** within the idle time, with or without a connection. The device stores only their staff ID, the sign-in time and the last activity time: never the staff PIN or the staff session token.
- **The staff PIN is asked after a load** when the idle time has passed, 12 hours have passed since sign-in (ADR 0012), they signed out, their PIN is locked on the terminal, they are not in the terminal copy, or the terminal is revoked or unpaired. A stored session that is refused, or whose staff member a new terminal copy drops, is deleted.
- **A staff PIN entered on an idle terminal** starts the 12 hours again, as a sign-in does.

The staff session belongs to the platform core, so every module needs these.

## Why

- **An unattended terminal stayed signed in** until someone signed out or reloaded, and what the next person did was recorded under the first name.

## Costs

- A cashier who waits on a customer for 5 minutes enters their PIN again.
- These are checks in the app, like the offline PIN lock (ADR 0021). Whoever controls the device can get around them.
- A restored session asks the server nothing, so one ended there stays on the terminal until the next sync.
- The 12 hours end a session only at a page load. A terminal kept busy stays signed in past them, as before.
- The sync goes on under the keypad, as it does with nobody signed in.

## Options not taken

- **Signing out after the idle time.** A half-filled form would be lost.
- **A setting for the idle time.** No store has asked for one.
