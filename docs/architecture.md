# Architecture
The original Vite SPA uses React Router, TypeScript, Tailwind, Three.js and Supabase JS. AuthContext supplied identity to TheatreContext and route guards. PostgreSQL queries, RPC calls and realtime listeners ran directly from the browser. TMDB search runs through a Deno Edge Function.

Batch 1 introduces a same-origin /api/v1 proxy to a TypeScript Express application. Routes validate requests and invoke controllers. Services handle bcrypt and JWT sessions. Mongoose owns persistence. Startup waits for MongoDB and unique indexes. Tests import the app without starting the production listener.

Embed a single platform role and account status on User. Theatre references its owner and tracks approval separately from operational status. TheatreMember references both entities with a unique user/theatre pair because roles and status vary per theatre. Ownership alone never grants membership. Future onboarding must create both records consistently. Only owner, admin and manager were observed in the profile role filter. The full database enum is unknown.

## Session and authorization contract
All paths below are under /api/v1. Success uses a data envelope. Failures return an error string. Browser POST requests require JSON and an exact Origin match, including login and logout. No cross-origin API access is enabled.

|Method|Path|Input and result|
|---|---|---|
|GET|/health|Public. Reports database readiness, 503 on disconnect.|
|POST|/auth/register|Public. name, email, password. Returns 201 and public user. No automatic login.|
|POST|/auth/login|Public. email and password. Returns user and expiresAt in milliseconds. Sets HttpOnly SameSite=Lax cookie scoped to /api/v1, Secure in production.|
|GET|/auth/me|Requires valid cookie and active account. Returns user and expiry.|
|POST|/auth/logout|Accepts an empty JSON object. Clears the cookie even after expiry.|

Zod rejects extra fields and passwords below eight characters or above 72 UTF-8 bytes. bcrypt uses cost 12. A unique email index enforces normalized uniqueness under concurrency. Only publicUser selects response fields. JWT verification checks issuer, algorithm, expiry and subject before reading current database permissions. No roles are accepted from registration or trusted from the browser.

Mount requireAuth before requirePlatformAdmin or requireTheatreMember / requireTheatreRole. The latter use :theatreId and current user, require active membership and an approved active theatre, then expose the verified membership to handlers. Future queries must scope resources to that theatre. Batch 2 adds the theatre routes described below.

AuthContext restores /me on mount, ignores stale restore responses, clears expired sessions and signals changes across tabs. Other tabs clear stale UI and can reload to restore the current cookie. The retained SDK disables session persistence, URL detection and automatic renewal. UUID shape checks only suppress incompatible legacy calls. They grant no authorization.


## Batch 2 - theatre operations

All routes below start at /api/v1. In the table T means /theatres/:theatreId and A means T/auditoriums/:auditoriumId. Every request requires an active account. Send a JSON object and trusted Origin for writes, including {} for DELETE.

|Methods|Resource|Scope|
|---|---|---|
|POST|/theatres|Create a pending theatre and active owner membership in one transaction.|
|GET|/theatres/my and /theatres/memberships|Same active membership view with role, membership ID, membership status and theatre fields. Includes pending, rejected and inactive theatres.|
|GET, PATCH|T|Members can inspect their registration. Only approved active theatres accept profile updates.|
|GET|/admin/theatres|Platform review queue. The UI filters by status.|
|PATCH|T/approval|Platform administrator other than owner. Set approvalStatus to approved or rejected. Rejection requires rejectionReason.|
|PATCH|T/status|Active owner membership and matching owner, or platform administrator. Set status to active or inactive on approved theatres.|
|GET, POST|T/auditoriums|List all or create. The lounge displays active records.|
|GET, PATCH|A|Read or update metadata. Dimensions are locked after the first layout save.|
|PATCH|A/status|Deactivate or reactivate without deleting history.|
|GET, PUT|A/layout|Retrieve current revision or null. Save with revision 0 for new layouts or the last returned revision.|
|POST|A/apply-template|Send templateId. Returns a validated draft for explicit save.|
|GET, POST|T/layout-templates|List or save a named independent configuration.|
|PATCH, DELETE|T/layout-templates/:templateId|Rename or delete a template without altering saved layouts.|

Theatre registration uses a normalized unique sparse theatreCode to tolerate older records without a code. Theatres reference users through owner and reviewedBy. Theatremembers retain the unique user and theatre index. The middleware checks active membership plus approved and active theatre for all auditorium and template operations. Platform review privileges alone do not grant access to private seating. Child queries include their parent theatre ID.

Auditoriums hold technical specifications and capacity. The initial capacity equals rows times seats per row with a maximum 50 by 40. The editor allows variable row lengths up to 40 seats within a 50-row and total capacity ceiling. Blocked seats count toward physical capacity.

Seatlayouts reference a single auditorium and theatre. Seatlayouttemplates belong to one theatre. Both embed a version 1 object validated by strict nested Zod schemas at the API and a Mongoose validator. Only layout and template writes accept up to 2 MB. Sections, categories, rows and seats have stable IDs within the layout. Aisles sit between seats. Prices use integer paise on the wire and in MongoDB. The client converts to rupees. Template copies can reuse local IDs across auditoriums.

A transaction increments the active auditorium revision and updates the matching layout atomically. A stale save returns 409. Reload and reconcile edits before retrying. Batch 3 should copy configuration, revision and show-specific prices into an immutable snapshot when publishing. Current layouts alone are not historical snapshots.
