# Known limitations
Baseline TS6133 affected UserProfile, SuperAdminLogin, TheatreRegistration, Reports, ScreensSeatMap, CinemaLounge and QRVerification. A duplicate Props declaration required an unused onBack in ScreensSeatMap, producing TS2741 in ScreensSeatLayout. Existing lint findings and large bundles require separate follow-up.

Settings is a placeholder. Bookings includes static rows. QR, reports and overview UI do not prove live operations. No SQL policy definitions or live service results were verified. MERN identities cannot authorize Supabase queries or replace PostgreSQL UUIDs. Theatre onboarding, review, realtime updates, profile editing, screens, movies and shows depend on later migrations. No existing accounts or data are imported.

## Historical Batch 1 outcome
The baseline compilation errors are resolved. Client lint still emits 17 warnings including an admin effect warning. Vite flags the large main chunk. No live Atlas, Supabase or TMDB connectivity is claimed. A real server/.env is intentionally absent. No email verification, password reset, privileged account provisioning or historical account conversion is included. Public accounts are ordinary users.

Logout removes the browser cookie. Previously copied JWTs can remain valid until expiry unless the account is disabled. No refresh or revocation store exists. Request limits use process memory and client IP. Multiple instances need a shared store and carefully configured proxy trust. Production deployment and load behavior remain unverified.

At the end of Batch 1 the theatre notice was expected for MongoDB users. Supabase data, approval actions and profile edits cannot run as a MERN identity. Some legacy movie and template writes still obtain attribution from Supabase Auth. Do not enable them for MongoDB users without migrating authorization. The administration middleware is tested on test-only routes. Production theatre operations are pending Batch 2.


## Current status after Batch 2
The migration notice for theatre registration, approval, lounge and seats is removed. MongoDB transactions require a replica set or sharded cluster. No live Atlas writes, existing Atlas index audit or PostgreSQL data import was performed. The sparse index tolerates missing theatre codes but duplicate existing codes must be resolved before index creation. Existing records need real active memberships.

The hub refreshes on focus and after changes. It has no push subscription. Submitted registrations have one review decision. A rejected application does not automatically resubmit. Auditorium updates and reactivation are available via API. The lounge hides inactive auditoriums. Applying a template replaces unsaved editor changes after confirmation. Only explicit save persists it. Saved revisions detect conflicts but there is no version history or automatic merge.

Personal account name editing, email verification, movie and show data, booking persistence and show snapshots remain outside this batch. The original Supabase integrations for later batches remain in place. The browser test used temporary records, a local replica set and Chrome with network calls restricted to loopback. The production deployment, concurrent Atlas workload and mobile browsers have not been verified. Client lint reports 16 warnings and Vite warns about the main chunk.
