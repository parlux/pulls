# Implementation Plan: Heavy training in Pulls

Source specs: [spec/capability-map.md](../spec/capability-map.md) and the six `spec/SPEC-*.md` module specs (all approved 2026-12-03). Intent: [docs/intent/heavy-training.md](../docs/intent/heavy-training.md). Tasks: [tasks/todo.md](todo.md).

## Overview

Move GreySkull LP from Hevy into the Pulls PWA. This means new per-set tables and the Hevy history import, the program written in code, a full-screen session screen, a calmer Today page (Option C), and a merged Stats tab with e1RM charts. It stays a single `index.html` on Supabase, with no new server or framework.

## Architecture decisions

- **Program position is derived, never stored.** `nextSession()` works it out from `heavy_sets` + `HEAVY_PROGRAM`, so an import, an edit or a second device can't make it drift.
- **Pure functions, separate from the UI.** `HEAVY_PROGRAM` and its functions (rotation, targets, progression, warm-ups, plates) sit in one marked section of `index.html` with no DOM access. A Node test harness can extract and run them.
- **Tests are committed** under `tests/` as plain Node scripts. They use the sandbox's preinstalled Playwright and need no `package.json` or new dependencies. Earlier specs said "scratchpad". Committing them means every later session can re-run them (open question 1).
- **The import is a one-off generator** (scratchpad Python), producing gitignored SQL. Ids are deterministic and inserts use `on conflict do nothing`.
- **Vertical slices.** The Heavy card on Today (task 5) comes before the session screen, so real numbers can be checked against your expectations before anything logs data.
- **The existing tables and logging code aren't touched** until the Today redesign. Even then the redesign only moves markup; it doesn't change how sets are written.

## Shipping (per CLAUDE.md)

| Gate | Tasks |
|---|---|
| **SQL first:** push to branch, you run the SQL, then merge | 1 (schema), 2 (sync needs the tables), 3 (import SQL) |
| **Major: ask before merging** | Phase 3 (session screen), Phase 4 (Today redesign), Phase 5 (Stats) |
| **Merge straight away** | 4 (pure functions, no UI), 5 (read-only Heavy card) |

Every change to `index.html` bumps `CACHE` in `sw.js`, and app changes are confirmed live through the Pages deployment status.

## Phases

1. **Data:** tables, sync, import (tasks 1–3)
2. **Program:** rules and the read-only Today card (tasks 4–5)
3. **Session:** logging heavy days; this is when Hevy can be dropped (tasks 6–9)
4. **Today redesign** (tasks 10–12)
5. **Stats** (tasks 13–15)

Hevy can be retired after Phase 3. Phases 4 and 5 are cleanup and can follow at any pace.

## Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| A sync change corrupts existing logs | High | New tables only, appended to `SYNC_TABLES`. A test asserts that push bodies for the existing tables are byte-identical before and after. |
| Import mis-classifies warm-ups or work sets | Med | Counts and last-5-session summaries checked before handover. The `nextSession()` result must equal the agreed press 14 / squat 34 / deadlift 46 / bench 36. |
| A session is lost mid-workout (reload, offline, tab killed) | High | Each set is saved when logged. Resume is derived from logged sets. There's an explicit reload and offline test. |
| `index.html` grows by ~2k lines and gets hard to change | Med | Clearly marked sections; pure logic separate from rendering; no change to existing sections outside Phase 4. |
| Today redesign breaks logging that depends on element IDs | Med | Keep IDs; screenshot each state; a logging regression test from task 10 onwards. |
| The first sync after shipping downloads ~700 rows | Low | A one-time full fetch of two tables, paged like the existing tables. |

## Open questions

1. **Committed tests:** OK to commit test scripts under `tests/`? They're plain Node with the preinstalled Playwright, with no `package.json`.
2. **Testing the session on your phone:** GitHub Pages only serves `main`, so the real test is a gym session on the live app. Proposal: once you've reviewed screenshots of Phase 3, I merge it. It only adds the Heavy card and the session screen, and leaves the existing logging alone. You then use it for Friday's session alongside Hevy as a backup.
