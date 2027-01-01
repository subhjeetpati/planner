# Planner

A personal planner for habits, tasks, goals and notes that installs to a phone or laptop and works offline. One person, dark theme, and a mountain that shows how far through the year it is.

## Run it

```bash
npm install
npm run dev
npm test
```

`npm test` runs as if in India (UTC+5:30), because days near midnight are the easiest thing to get wrong.

## Change the name

Edit `APP_NAME` in `src/config.ts`. The page title, home-screen label, manifest and laptop rail all follow. A phone keeps the old label until the app is removed from the home screen and added again.

## Where things are

| Path | What it holds |
|---|---|
| `src/lib/dates.ts` | Every date rule. Plan dates are local `YYYY-MM-DD` days, never UTC timestamps |
| `src/lib/types.ts` | What is saved: tasks, marks, habits, ticks and the rest, one row each |
| `src/lib/tasks.ts`, `src/lib/habits.ts` | Day score, repeats, leftovers and streaks, always worked out from the ticks |
| `src/lib/parse.ts` | Reads lines such as "Dentist tomorrow 3pm", in plain code |
| `src/lib/thoughts.ts` | What is typed in Clear your head but not sorted yet |
| `src/lib/week.ts`, `src/ui/useDragging.ts` | Where a dragged task lands, and picking it up by mouse or by holding a finger on it |
| `src/lib/entries.ts`, `src/lib/streaks.ts` | Trackers, check-in and the one line, a row per value per day; and days since |
| `src/lib/settings.ts` | Name, targets and area names |
| `src/lib/goals.ts`, `src/ui/GoalMap.tsx` | The five open goals and their steps; and where they sit on the map |
| `src/lib/year.ts`, `src/lib/notes.ts` | The level of each day's square and the totals; and finding and ordering notes |
| `src/lib/store.ts` | Holds the data, saves it to IndexedDB on the device, and undoes |
| `src/lib/backup.ts` | Export and import as one JSON file |
| `src/lib/sync.ts`, `src/lib/remote.ts` | Sign-in, sending what the account lacks and fetching what the device lacks |
| `supabase/schema.sql` | The one table sync uses, its access rules, and the rule that the latest edit wins |
| `src/lib/trail.ts` | The trail up the mountain and where the marker stands |
| `src/styles/tokens.css` | Colours, fonts and corner sizes |
| `src/screens`, `src/ui` | Screens and shared parts |
| `design/icon.svg` | The app icon that the files in `public/icons` are made from |

## Publishing

Pushing to `main` tests, builds and publishes to GitHub Pages. No keys belong in this repository.

## Connecting a phone and a laptop

Without this the app works on one device. Sync needs a [Supabase](https://supabase.com) project, and the free plan is enough.

1. Create a project.
2. Open its SQL Editor, paste all of `supabase/schema.sql` and run it. It can be run again safely.
3. From the project's API settings, copy the project URL and the **publishable** key. Never use the secret key: the build refuses it.
4. In GitHub, under Settings, Secrets and variables, Actions, Variables, add `SUPABASE_URL` and `SUPABASE_KEY`. Then run the "Deploy to GitHub Pages" workflow again.
5. In the app, open Settings, Phone and laptop, and sign in with the same email on both devices.
6. In Supabase, under Authentication, turn off new sign-ups, so that nobody else can make an account.

The address and the publishable key can be seen in the published page. That is expected: they only let someone knock. The access rules in `schema.sql` decide what an account can read, and that is its own rows.

New free projects email a link rather than a code. Copy the link without opening it and paste it where the app asks for the code. To get a six-digit code, add your own email sender in Supabase, then put `{{ .Token }}` in both the "Magic link" and "Confirm sign up" templates.

To try sync on your own computer, copy `.env.example` to `.env.local` and fill it in.
