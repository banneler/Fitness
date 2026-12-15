# BA Fitness

Progressive overload PWA — Vue 3 + Supabase.

## Security update (apply before relying on the fixes)

The app update is safe to ship before or after the database change. The anon-key leak stays open until these SQL files are run, in order, in the Supabase SQL editor (or `supabase/run-remote-sql.sh`):

1. `supabase/migrations/20261119140000_lock_down_personal_data.sql`
2. `supabase/migrations/20261119140100_rank_history_and_function_hardening.sql`
3. `supabase/migrations/20261119140200_dedupe_policies_and_fk_indexes.sql`

The four AI functions are already deployed from this branch. Do not redeploy them for this follow-up. Each migration file has a rollback note at the top. Do not run the older scripts in `supabase/*.sql` again.

Logged-in users can read every exercise name (friends' routines point at each other's custom lifts). They still cannot insert, edit, or delete someone else's exercise. Personal protocols stay private: own routines plus the standard library. Hidden people are left out of rank history no matter who opens the app.

## Social features

### Share workout
- **Finish modal** (`workout.html`) — "Share with Buddies" opens native share with a styled recap card **image** (includes muscle heatmap grid) plus a formatted text message. Falls back to SMS or clipboard.
- **Tracker → Motion → Performance Ledger** — same share flow for past sessions.
- **Today → Iron Volume card** — share icon appears when you've logged volume today; shares your most recent session from today with the heatmap recap card.

Share uses `html2canvas` to render a single recap **image** (stats, all lifts, real body heatmap SVG). No separate text message — image only, with plain-text fallback if sharing fails.

### Exercise library (standard + personal)
Exercises owned by **Bryan Anneler** (`6f471a6f-3697-4826-a0d8-34404ea5980d`) are the global **standard** library. Any logged-in user can also read other people's custom exercises, because those ids are saved on friends' routines and workout logs. Only the owner can edit or delete a custom exercise.

**One-time setup:** run `supabase/exercises_schema.sql` in the Supabase SQL Editor. This adds RLS policies, links `workout_logs.exercise_id`, dedupes standard exercises, and enforces one canonical name per standard lift.

The owner UUID is also set in `js/config.js` (must match the SQL function `fitness_standard_owner_id()`).

### Protocol library (standard + personal)
Protocols (routines) owned by **Bryan Anneler** are the global **standard** set — visible to everyone. Any other user’s custom protocols are **personal** and only visible to them.

**One-time setup:** run `supabase/routines_schema.sql` in the Supabase SQL Editor. This adds RLS policies, dedupes standard protocols, and enforces one canonical name per standard protocol.

### Arena cheers & comments
Likes and comments on leaderboard rows (Volume, Consistency, Streak tabs). Comments support text plus GIFs via an in-app Giphy picker.

**Giphy setup:** get a free API key at [developers.giphy.com](https://developers.giphy.com/dashboard/) and paste it into `js/giphy-config.js` as `window.GIPHY_API_KEY`. Optional: change `window.GIPHY_DEFAULT_SEARCH` (default `gym workout fitness`) for the GIFs shown when the picker first opens — search still queries all of Giphy. Restrict the API key to your app domain in the Giphy dashboard when you deploy.

**One-time setup:** run `supabase/social_schema.sql` in the Supabase SQL Editor to create `arena_likes` and `arena_comments` with RLS policies.

Without those tables, sharing still works; cheers/comments show a setup reminder on the leaderboard.

Comment **likes** and **replies** require the `parent_id` column and `arena_comment_likes` table from `supabase/arena_prs_schema.sql` (run that migration after `social_schema.sql`).

### Weekly PR board
Community tally of personal records hit this week — confetti on open, likes, comments, and replies on each PR card (`prs.html`). Linked from the Arena leaderboard header.

**One-time setup:** run `supabase/arena_prs_schema.sql` in the Supabase SQL Editor (after `social_schema.sql`). Creates `arena_pr_events`, PR likes/comments, and comment-like tables. Without it, the PR page falls back to computing PRs from `workout_logs` for the current week (no social on PR cards).

PRs are recorded automatically when you finish a workout session. Open **PRs** as the fourth tab on the Arena leaderboard (confetti on first open).

### Rank history (gold cup)
The **🏆 History** button on the Arena header opens a timeline of crown changes and rank shifts across Volume, Consistency, and Streak.

**One-time setup:** run `supabase/arena_history_schema.sql` for shared community history. On first empty board, the app seeds opening standings automatically; run `supabase/arena_history_season_open.sql` once to backfill immediately.

### Profile avatars
Upload a photo in **Today → Settings → Change Photo**. Stored in the public `avatars` storage bucket; URL saved on `profiles.avatar_url`. Shown on the Arena leaderboard and Rank History timeline.

**One-time setup:** run `supabase/avatars_storage.sql` in the Supabase SQL Editor.

### Arena Cheers on Today
The **Today** page shows recent likes and comments from the last 7 days when buddies interact with your leaderboard row (volume, consistency, or streak).

## Web push alerts

Today → Settings → **Alerts**. Each alert is on by default except **Tell friends about my PRs**.

There is no friends list. A friend is another person on the Arena whose profile is not hidden. Hidden profiles do not send or receive the friend alerts.

On iPhone, alerts work only after **Share → Add to Home Screen**, and only from that icon. The alerts panel says so. The push worker is `push-sw.js`. It does not cache pages. The old `sw.js` is left unregistered because caching the shell broke the home-screen icon.

| Alert | When | Link |
| --- | --- | --- |
| Personal record | A finished session's heaviest set beats that exercise's prior max (same rule as the weekly PR board) | `prs.html` |
| Tell friends about my PRs | Same moment, only if that toggle is on | `prs.html` |
| Missed-workout nudge | Days since the last session are past the usual gap (median of past gaps, or 3 days). At most once every 7 days, and only from 9:00 AM through 7:00 PM in the user's timezone (`America/Chicago` if unset) | `gym.html` |
| Friend logged a workout | A friend finishes a session. At most one per friend per day | `leaderboard.html` |
| New Year's Wrapped | Dec 31, 2026 at or after 10:00 AM America/Chicago. Copy: `Your 2026 Gym Wrapped is ready` | `today.html` |

The in-app Wrapped card still unlocks at local midnight on Dec 31 (see the Wrapped section). The push waits until 10:00 AM Central.

### One-time database setup

Run `supabase/migrations/20261215000000_push_notifications.sql` in the Supabase SQL editor. Do not re-run older scripts. This file only adds `push_subscriptions`, `push_prefs`, `push_log`, and `push_runtime`. It does not change existing tables.

Then, in that same editor, store the sender secret (use the same value as `CRON_SECRET` below):

```sql
update public.push_runtime
set sender_secret = '<CRON_SECRET>'
where id = 1;
```

The Data API cannot read that row. Cron functions check it inside the database. Personal-record and friend-workout sends use the signed-in user. Nothing in this feature uses the Supabase service-role key.

### Vercel environment

Generate a new key pair for this app. Do not reuse Bass League's keys, and do not commit the private key.

```bash
npm install
node scripts/vapid-keys.mjs
```

Set these on the Fitness project (names only; paste the values in Vercel):

- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT` (`mailto:` address you control)
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `CRON_SECRET` (at least 16 characters; Vercel sends it as `Authorization: Bearer` on cron requests, and the same value goes in `push_runtime.sender_secret`)

### Cron

Both schedules are once a day, in UTC, aimed at America/Chicago:

- `0 15 * * *` → `/api/cron-nudge` (15:00 UTC, 9:00 AM CST / 10:00 AM CDT). The function still skips anyone whose local hour is outside 9 AM–7 PM.
- `0 16 * * *` → `/api/cron-wrapped` (16:00 UTC, 10:00 AM CST / 11:00 AM CDT). It sends only when Chicago is on Dec 31, 2026 at or after 10:00 AM.

A timezone other than Chicago gets a nudge from this daily run only when 15:00 UTC falls inside that zone's 9 AM–7 PM window. Hourly cron would cover every zone; this schedule stays within the once-a-day limit.

`npm test` runs the alert rules with a fake sender. It does not call Supabase.
