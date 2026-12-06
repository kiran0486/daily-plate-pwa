# Daily Plate

An offline-first Food & Nutrition PWA for tomorrow’s Andhra and Telangana meal plan, groceries, prep, and today’s food log.

## Run on your computer

From this folder, run `python -m http.server 4173 --bind 127.0.0.1` and open `http://localhost:4173`.

## Test on iPhone

Deploy this folder as an HTTPS static site. Open its URL in Safari and choose Share → Add to Home Screen. Open the installed app online until it shows **Offline ready**. Switch on airplane mode, open Tomorrow, swap a meal, check off a grocery item, and log a food portion. Close and reopen the app to check the entries persisted. Settings lets you export or restore a JSON backup.

No account, server-side data store, or runtime dependencies are required. The installed copy stores records in local browser storage. Keep a JSON backup before clearing website data or changing to a different site URL. To publish an update, increment the cache version in `sw.js`.

## Nutrition scope

The starter catalogue includes illustrative recipe estimates. Nutrition has not been validated against standardized cooked recipes or measured ingredient yields. The app offers portion information and an optional user-entered carb target. It logs custom foods without adding guessed nutrition to daily totals.

Meal-planning reference: https://www.cdc.gov/diabetes/healthy-eating/diabetes-meal-planning.html

The first release uses native web modules so the app can run from a static folder without a build step. Scheduled reminders, Fitness & Health, and Finance & Personal are future modules.
