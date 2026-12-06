# Working on this repo

## The user's device

The app runs as an installed PWA on an **Android** phone (Chrome). Design and test for that: vibration, wake lock and Web Audio work there, and iOS-only limits don't apply, so don't build or explain around them.

## Shipping changes

Always merge finished changes into `main` and push, so the app updates straight away. Don't open a pull request or wait to be asked.

Stop and ask before merging to `main` only when the change is:
- **major**, such as a redesign, a new program block's structure, or a large refactor
- **risky**, such as anything that could lose or corrupt logged data, or touches sync, auth or the service worker beyond a cache bump
- **dependent on SQL**: a change that needs a `supabase/*.sql` migration run first. Push it to the working branch, give the SQL to run, and merge only once the user confirms it has run.

Bump the `CACHE` version in `sw.js` with every change to `index.html` so installed copies pick it up.

## Confirming the deploy

`main` deploys to GitHub Pages (https://parlux.github.io/pulls/) through the "pages build and deployment" workflow, usually within about 30 s.

Only check the deploy when the change touches what the app serves: `index.html`, `sw.js`, `manifest.webmanifest` or `icons/`. Changes only to docs, specs, `CLAUDE.md`, `.claude/` or `supabase/*.sql` don't affect the live app, so report them as merged and skip the deploy check.

For app changes, after pushing to `main`, don't stop at "merged". Wait for the deploy of the merge commit and report it as live:

```
gh api "repos/parlux/pulls/actions/runs?head_sha=<sha>" --jq '.workflow_runs[] | {name,status,conclusion}'
gh api "repos/parlux/pulls/deployments?sha=<sha>" --jq '.[0].id'   # then .../deployments/<id>/statuses → state "success"
```

If it fails, say so and include the run's link. The cloud sandbox can't fetch github.io directly, so the deployment status is the check.
