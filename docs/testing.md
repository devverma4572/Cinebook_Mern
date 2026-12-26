# Verification
Baseline on Node 20.19.6 and npm 11.1.0 before restructuring and after client/npm ci (174 packages with audit and funding disabled). npm run build stopped at tsc -b with 17 diagnostics both times. npm run lint reported warnings including unused variables, effect dependencies, purity and Fast Refresh. npm test --if-present had no test script. Standalone vite build in client succeeded with a chunk size warning. No live Supabase, realtime or TMDB verification performed.

## Historical Batch 1 verification on 2026-12-26
|Directory|Command|Result|
|---|---|---|
|client|npm.cmd ci --no-audit --no-fund --fetch-retries=1|174 packages installed. Lockfile hash preserved.|
|client|npm.cmd run build|Passed tsc -b and Vite. Main JS about 2.14 MB before compression.|
|client|npm.cmd run lint|Exit 0, 17 warnings, including React effect, dependency, purity and Fast Refresh findings.|
|server|npm.cmd run typecheck, npm.cmd run build, npm.cmd run lint|All passed.|
|server|npm.cmd test -- --silent|16 passed, 0 failed in Vitest and Supertest with isolated MongoDB 7.0.24.|
|server|npm.cmd run test:browser|Passed using headless installed Chrome, built SPA and Express on a temporary loopback port.|
|server|node dist/server.js without configuration|Exited before listening and listed missing fields without values.|

Initial sandbox restrictions blocked child processes and default binary caching. The approved rerun used the project cache and isolated processes. First full API run passed 14/15. The shell had replaced the multibyte password fixture with ASCII question marks. A Unicode escape restored the intended byte count. Added production cookie and readiness checks and reran the suite.

API tests cover registration, normalization, duplicates, password hashing, invalid fields, escalation, wrong credentials, session restoration, missing/invalid/expired tokens, logout, CSRF, rate limits, secure cookies, sanitized database errors, admin and disabled accounts, membership uniqueness, inactive membership, theatre roles, pending approval and cross-theatre denial. A spy simulates a lookup failure only in the error-path test. Setup checks 503 before connection. Tests generate secrets at runtime and start fresh local MongoDB processes. No application URI or production data is used.

## Reproduce
Install both packages with npm ci and build client first. From server run npm test and npm run test:browser. First run requires a MongoDB binary download (about 600 MB here). Browser verification needs Chrome installed. The browser harness blocks external page traffic and uses a same-origin static host. The development proxy, live Supabase, Atlas, production TLS and deployment shutdown were not exercised.

## Historical Batch 1 manual checks
1. Follow README setup. Open http://localhost:5173/api/v1/health and check for ok and connected.
2. Open /account signed out and expect /login. Register at /register with a disposable development address, a name and matching passwords. Try the same email with changed capitalization and expect a duplicate error.
3. Sign in with a wrong password and then the correct one. Expect /theatres with a migration notice. Refresh and confirm that the profile menu remains available.
4. In browser developer tools inspect the cookie flags and /auth/me response without copying the token. Expect HttpOnly, SameSite=Lax and no password or JWT in the response body.
5. Visit /admin as a normal account. Expect /theatres. Open the profile menu, log out and visit /account. Expect /login.
6. To check expiry locally, temporarily set JWT_EXPIRES_IN=30s, restart the API and log in again. A protected page should redirect after expiry. Restore the original setting afterward.


## Batch 2 verification on 2026-12-26

|Directory|Command|Result|
|---|---|---|
|client|npm.cmd run build|Passed TypeScript and Vite. Main bundle 2,009.40 kB with chunk warning.|
|client|npm.cmd run lint|Exit 0 with 16 warnings.|
|server|npm.cmd run typecheck|Passed including tests.|
|server|npm.cmd run build|Passed.|
|server|npm.cmd run lint|Passed without diagnostics.|
|server|npm.cmd test -- --silent|27 passed, 0 failed across auth.test.ts and theatres.test.ts.|
|server|npm.cmd run test:browser|Passed in headless Chrome with the built client and no page errors.|

The original 16 tests remain. Eleven new API cases cover atomic registration, forced membership failure rollback, administrator review, pending and inactive restrictions, profile and status updates, cross-theatre isolation, validation, auditorium lifecycle, layout revisions, integer paise, incompatible templates and template management. All use disposable databases. The theatre and browser suites start single-node MongoDB replica sets. Tests never load the development URI. The initial Chrome run reported DOM and font errors. Both were addressed and the full workflow passed on rerun.

### Manual reproduction
1. Follow README setup with separate applicant and reviewer accounts. Provision only a verified reviewer. Start both packages. Use separate browser profiles.
2. Register, sign in and open /theatres. Select Register Your First Theatre. Enter a unique code, name, address, city and operating hours. Submit and return to the hub. Confirm the pending status and disabled dashboard button.
3. Log in as the reviewer at /login. In /admin approve the pending theatre. Return to the applicant window and refresh. Select the theatre and Dashboard.
4. Open Screens & Seat Layout. Choose Add Audi, name the auditorium and keep the default 180 seats, 12 rows and 15 seats per row. Open View Radial Seat Map.
5. Select A1, set INR 260.55 and Blocked, apply and save. Reload /screens, select the auditorium and open its map again. Verify the blocked status and price in the seat tooltip. This flow was automated in Chrome.
6. For additional manual coverage save a template, create a compatible second room and apply the template. Save explicitly, reload and check both rooms. Deactivate the second room and confirm it disappears from the active lounge. These operations were covered at the API level.
