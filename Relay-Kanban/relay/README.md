# Relay

A Next.js Kanban workspace built for an engineering take-home. Each new browser session with its own anonymous identity gets a private workspace. The first board contains seven tasks across To Do, In Progress, and Done. Returning in the same browser retains your boards and selected board. Clearing site data removes access to that anonymous identity.

## 1. Set up Supabase Free

1. Create a Free project at [Supabase](https://supabase.com/dashboard). Save its database password separately. The application uses the Data API.
2. In Authentication settings enable **Allow anonymous sign-ins**. Leave user sign-ups enabled. The browser establishes a session silently.
3. In SQL Editor run the entire **supabase/setup.sql** once against a fresh database. The transaction creates three app tables, indexes, ownership policies, atomic write functions, a private AI quota table, and a seed function. A failed setup rolls back in full.
4. In the project's Connect dialog or API settings, copy the project URL and its publishable key. Keep the Data API enabled with the public schema exposed. Use only the publishable key in the browser.

## 2. Configure Gemini

1. Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/api-keys) for a free-tier project in a supported region. Leave Cloud Billing disabled for a zero-spend deployment.
2. The default is the requested gemini-2.5-flash and the SDK is @google/generative-ai. Google restricts access to 2.5 Flash for new users and has announced automatic routing to gemini-3.5-flash-lite starting December 1, 2026. If the default is unavailable, set GEMINI_MODEL to a text model that supports generateContent and has free quota for your project. Confirm availability and pricing in AI Studio before selecting a replacement. A working board is usable independently of Gemini.
3. Only the server reads GEMINI_API_KEY. Clicking AI Board Summary sends the selected board's task content to Google. Use sample or non-confidential task data for the take-home.

Provider references: [Gemini model lifecycle](https://ai.google.dev/gemini-api/docs/deprecations), [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing), [anonymous sessions](https://supabase.com/docs/guides/auth/auth-anonymous), [Supabase Free](https://supabase.com/pricing).

## 3. Run locally

Install Node.js 22.12+ (Node 24 LTS recommended) and npm. Open a terminal in the directory containing package.json.

```sh
npm ci
cp .env.example .env.local
```

In Windows PowerShell use `Copy-Item .env.example .env.local`. Enter the Supabase URL and publishable key and the Gemini key in .env.local. The first two values are public build-time configuration. Restart the dev server after editing them.

```sh
npm test
npm run dev
```

Open http://localhost:3000. To verify the production bundle, stop the dev server and run:

```sh
npm run build
npm run typecheck
npm start
```

The database regression test runs the actual setup script in embedded PostgreSQL (PGlite) with a small auth schema fixture. It needs no provider accounts. The app itself reads and writes Supabase.

## 4. Deploy to Vercel Hobby

1. Push the extracted project to a personal Git repository. Include package-lock.json, .env.example, and the SQL script. Keep .env.local private.
2. In a personal Vercel Hobby workspace, choose **Add New → Project**, import the repository, and select **Next.js**. Set the root directory to the folder with package.json. Use Node 24.x, the standard Next.js build command, and the default output directory.
3. In project environment variables add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, GEMINI_API_KEY, and optionally GEMINI_MODEL. Apply these to Production and to Preview if reviewers will use preview deployments. Mark the Gemini key sensitive where supported.
4. Deploy. After changing environment variables, redeploy so the public values are compiled into the browser bundle.
5. Open the HTTPS deployment URL in a fresh browser profile and perform the acceptance checks below. Share the deployment URL and the repository with the reviewer. Vercel Hobby is intended for personal, non-commercial use. Stay on free plans and within their quotas. [Vercel Hobby](https://vercel.com/docs/plans/hobby)

## 5. Reviewer acceptance checks

1. Open the app. Expect **AI Feature Launch Roadmap**, three lists, seven cards, and 29% complete (two of seven). Refresh and verify that seeding did not duplicate the board.
2. Create a second board, rename it, add a list and rename the list inline. Add a card with a description, priority, and due date. Switch boards and return. Open the card, edit the fields, clear its date, save, and refresh.
3. Drag a card by its grip between two lists, then reorder it within its new list. Try dropping into an empty list. Refresh after each drop and compare its location and order. Keyboard users can focus the grip, press Space, use the arrow keys, and press Space to drop. Escape cancels.
4. Use two tabs of the same browser. Make an edit in one, then submit an older edit in the other. The older operation should show a conflict and reload current data.
5. Generate a summary on the seeded board. Check its counts and completion rate, the overdue retrieval task, three recommended actions, and Copy Summary. Wait at least 15 seconds before regenerating. For a failure check, remove the Gemini key locally and restart. The drawer should show a friendly availability message with Try again and the board should remain usable.
6. Delete a card, delete a populated list, then delete the extra board. Verify the remaining board after refresh. In a separate browser profile, confirm that the original profile's edits are private.
7. Delete the final board only in a disposable reviewer workspace. It stays empty until the next initial page load, which seeds a new demo.

## Implementation notes

- Board writes check the signed-in anonymous owner and lock the board row. The client passes the board revision it edited. A stale revision rejects the complete transaction and triggers a reload. Direct table mutations are disabled for client roles.
- Card moves update both affected lists in one PostgreSQL transaction. Deferred ordering constraints preserve unique integer positions. A failed optimistic move reconciles from the database. If reconciliation is unavailable, the UI prompts for a reload.
- Completion uses case-insensitive list names Done, Complete, Completed, or Shipped. In Progress, Doing, Active, and In Review indicate active work. Other names count as open work. The percentage for an empty board is zero. Due-date comparisons in summaries use the UTC calendar day.
- The summary handler validates a bounded JSON body and the caller's access token, re-reads the board under RLS, checks its revision, and computes counts before calling Gemini. Generated Markdown renders with raw HTML and external media disabled. Missing keys, expired sessions, stale boards, rate limits, and upstream failures have distinct responses.
- AI generation has a 15-second session cooldown and a shared 50-request hourly budget persisted in PostgreSQL. Provider free-tier quotas can be lower. A failed upstream request still consumes a reservation.


## Interface and sync

The dark theme is defined in `app/theme.css`, with layout, motion, and responsive styles in `app/globals.css`. Red Hat Display is served locally from `public/fonts`. The package dependencies and database schema are the same as the original project.

- `components/TopBar.tsx` and `Sidebar.tsx` provide navigation, board switching, sync status, and retry. Activity shows recently updated cards. Insights shows card counts by list.
- `components/BoardHero.tsx` contains the animated metrics and segmented gauge. `OrbScene.tsx` loads `lib/orb-renderer.ts` on demand. The native WebGL renderer caps pixel density at 2 and suspends drawing offscreen or in hidden tabs. Reduced-motion and unsupported devices use gradient artwork.
- `components/BoardList.tsx`, `LaneTitle.tsx`, `TaskCard.tsx`, and `MoveDialog.tsx` implement the board. The two-arrow button on a card opens destination and position controls. Due soon means within three UTC calendar days, including today. Completed cards omit deadline warnings.
- `components/Workspace.tsx` polls the board index every eight seconds while the page is visible and idle. It fetches nested lists and cards when the selection or revision changes. Editing, dragging, and the summary drawer pause polling to preserve the current snapshot.
- `lib/optimistic.ts` previews local edits. Writes retain the revision the user saw. A confirmed rollback from a deadlock or serialization failure is retried once. An uncertain write triggers a fresh read so a lost response cannot duplicate a task.
- `components/Dialog.tsx`, `EditorForm.tsx`, `Summary.tsx`, and `Toast.tsx` handle dialogs and feedback. The summary displays progressively after server validation. Reduced motion shows it immediately.
