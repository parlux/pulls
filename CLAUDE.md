# Working on this repo

## Shipping changes

Always merge finished changes into `main` and push, so the app updates straight away. Don't open a pull request or wait to be asked.

Stop and ask before merging to `main` only when the change is:
- **major**, such as a redesign, a new program block's structure, or a large refactor
- **risky**, such as anything that could lose or corrupt logged data, or touches sync, auth or the service worker beyond a cache bump
- **dependent on SQL**: a change that needs a `supabase/*.sql` migration run first. Push it to the working branch, give the SQL to run, and merge only once the user confirms it has run.

Bump the `CACHE` version in `sw.js` with every change to `index.html` so installed copies pick it up.
