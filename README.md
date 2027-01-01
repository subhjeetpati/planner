# Planner

A personal habit and task planner that installs to a phone or laptop and opens offline. One person, dark theme, and a mountain that shows how far through the year it is.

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
| `src/lib/settings.ts`, `src/lib/goals.ts` | Name, targets and area names; and the five open goals |
| `src/lib/store.ts` | Holds the data, saves it to IndexedDB on the device, and undoes |
| `src/lib/backup.ts` | Export and import as one JSON file |
| `src/lib/trail.ts` | The trail up the mountain and where the marker stands |
| `src/styles/tokens.css` | Colours, fonts and corner sizes |
| `src/screens`, `src/ui` | Screens and shared parts |
| `design/icon.svg` | The app icon that the files in `public/icons` are made from |

## Publishing

Pushing to `main` tests, builds and publishes to GitHub Pages. No keys belong in this repository.
