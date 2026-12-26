# CineBook requirements
Local operators register, sign in, submit theatres for review and select an approved theatre. Platform administrators approve or reject submissions. An active membership must authorize each private theatre operation. Theatre administration and platform administration are separate permissions.

The target product supports auditorium and seat configuration, movie discovery, show pricing, booking, entry verification and reporting. Screens alone do not establish working persistence. Preserve the existing React design, animations and workflows during incremental migration.

Batch 1 covers registration, login, logout, reload, expiry, route protection, database readiness and reusable server authorization. Reject caller-specified privileges, duplicate normalized emails, invalid input and cross-theatre access. Keep secrets and password hashes out of client data and logs.


## Batch 2 acceptance
A new account can register a theatre and see its pending state. A separate platform reviewer can approve or reject. Only an active member of an approved active theatre may manage its auditoriums, layouts and templates. Inactive auditoriums retain their data. Saved layouts must preserve prices and stable seat IDs across reloads. Over-capacity, stale and out-of-scope writes must fail. A template can be applied to another compatible auditorium of the same theatre. Show and booking snapshots belong to later batches.
