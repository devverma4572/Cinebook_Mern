# Migration inventory
Paths relative to client/src at baseline. Findings come from source calls. Database policies, triggers, constraints and complete role sets remain unverified because no SQL migrations were found.

|Priority and files|Verified dependency|Replacement and risk|
|---|---|---|
|1 lib/supabaseClient.ts, contexts/AuthContext.tsx|SDK createClient, getSession, onAuthStateChange, signUp, signInWithPassword, signOut, is_platform_admin RPC|REST cookie session, reload and expiry. Keep legacy client isolated from persisted identities.|
|1 features/auth/Login.tsx and Register.tsx, components/auth/ProtectedRoute.tsx, App.tsx|Indirect context and navigation, email confirmation copy|Use server identity and role. Avoid stale state on login.|
|1 features/admin/SuperAdminLogin.tsx and SuperAdminPanel.tsx|Direct login, getUser, platform_admins lookup, logout|Shared login and platform guard. Original separate login has no rendered form.|
|1/2 components/auth/UserProfile.tsx and components/layout/Sidebar.tsx|profiles read/update, theatre_members and auth metadata|Use User for identity, defer profile writes and membership data. UUIDs differ.|
|2 contexts/TheatreContext.tsx, features/theatre/hub/hooks/useOwnerTheatres.ts|Active theatre_members joined with approved theatres, profiles, created_by filter and owner realtime channel|Membership API, scoped owner queries and later refresh/invalidation. Clear selection across accounts.|
|2 features/auth/TheatreRegistration.tsx, features/admin/SuperAdminPanel.tsx|submit_theatre_registration, approve_theatre_registration, reject_theatre_registration RPCs and theatres list|Authorized onboarding and review services. Preserve atomic owner creation and approval checks.|
|2 features/theatre/profile/TheatreProfile.tsx|theatre_members role filter and theatres updates|Scope writes to authorized membership.|
|Later features/theatre/screens/ScreensSeatLayout.tsx|Indirect auditorium and map composition|Keep editor state stable across persistence changes.|
|Later features/theatre/screens/cinema-lounge/useAuditorium.ts|screens read/create and delete_auditorium_safely RPC|Check theatre and show dependencies before deletion.|
|Later features/theatre/screens/ScreensSeatMap.tsx|screen_seat_layouts, seat_layout_templates and getUser|Validate layout versions and template ownership server-side.|
|Later features/theatre/movies/Moviemanagement.tsx, lib/testSupabase.ts|movies catalogue and probe, theatre_movies links, getSession/getUser|Deduplicate catalogue and authorize links using server identity.|
|Later services/tmdbService.ts, supabase/functions/tmdb-search/index.ts|functions.invoke and TMDB_ACCESS_TOKEN|Server search proxy. Keep token off client.|
|Later features/theatre/shows/ShowsScheduling.tsx|screens, theatre_movies, screen_seat_layouts, shows and show_seat_prices|Validate overlap and commit shows and prices atomically to prevent partial writes.|

No direct Supabase Storage calls found. VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY configure the retained SDK. Keep supabase/ until all consumers migrate. Map historical UUIDs explicitly before importing any data. Booking, QR and reports need separate persistence verification.


## Batch 2 outcome
The table above is the original dependency inventory. TheatreContext and useOwnerTheatres now share the authenticated REST result. Selection is keyed by account, restricted to approved active records and rechecked on refresh. Mutations and window focus replace the Supabase realtime listener. Profile reads follow the selected theatre. UserProfile lists active memberships. Theatre registration and platform review use Express.

The lounge hook uses auditoriumService. ScreensSeatLayout still owns navigation. ScreensSeatMap uses seatLayoutService for layouts and templates. No Supabase identity or PostgreSQL RPC is needed in these workflows.

Legacy files retained under client/src include lib/supabaseClient.ts, lib/testSupabase.ts, services/tmdbService.ts, features/theatre/movies/Moviemanagement.tsx and features/theatre/shows/ShowsScheduling.tsx. The legacy route scope withholds MongoDB selections from Supabase queries. Keep supabase/functions/tmdb-search and its configuration until the movie migration. No historical data was converted. Next work requires separate authorization.
