# Development log
## 2026-12-26 • Stage 0
Checked main at 7f6e6c4, local Git directory, single worktree and Cinebook_Mern remote. Moved frontend including ignored environment file to client. Verified SHA-256 matches for the modified lockfile and SeatLegend.tsx. Kept supabase/ intact. Scanned tracked files for common key, JWT, private key and Mongo credential patterns without printing values. No matches found. This was a working-tree check, not a historical secret audit. Compared baseline checks and recorded legacy dependencies.

## 2026-12-26 - Stage 0 gate and Batch 1
Matched all tracked source and public paths after relocation. Verified ignored client and server environment paths. Baseline build failures reproduced after the move. Removed unused imports and the duplicate unused onBack prop. Five diagnostics remained in the unused admin login until the shared login replaced it in Batch 1.

Implemented database startup, account models, cookie authentication, guards and the client session flow. Kept legacy data functions behind a client accessor so missing Supabase settings do not prevent login. Prevented restoration of an unrelated historical Supabase account. Added migration notices and preserved access to logout.

Verified API and browser workflows with disposable databases. Rechecked both user-edited hashes and confirmed no changes under supabase/. See testing.md for commands and results. No Git commit, push, remote change or Batch 2 implementation.


## 2026-12-26 - Batch 2
Rechecked the Batch 1 client build and 16 API tests. Reused the existing identity and theatre models. Added transactional owner registration, administrator review, theatre status, scoped auditorium APIs, revisioned seating and templates. Updated the hub, account, admin, profile, lounge and editor data flows. Added an explicit administrator CLI without running it on the development database.

An initial browser run persisted the edited price but reported DOM cleanup and remote font failures. Moved hub labels into React DOM with camera projection and rendered auditorium labels using canvas textures with local fonts. Kept the existing Three.js scenes. Added a keyboard-accessible auditorium selector. Verified rollback, stale revisions, inactive membership, unauthorized references and template compatibility in the isolated replica set. No Batch 3 features or Code0 evidence added.
