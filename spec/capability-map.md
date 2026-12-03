# Capability Map: Heavy training in Pulls

Approved 2026-12-02. Intent: [docs/intent/heavy-training.md](../docs/intent/heavy-training.md)

| Module id | Responsibility | Depends on |
|---|---|---|
| `heavy-data` | Per-set Supabase tables for heavy training, wired into the offline sync; column comments; a read-only `training_log` view across all three programs | — |
| `heavy-program` | The GreySkull variant as code: A/B rotation, next weights, increments and resets, warm-ups, plates per side (8 kg bar) | `heavy-data` |
| `hevy-import` | One-off: Hevy CSV → `supabase/heavy_import.sql`, mapping Hevy exercise names to lifts and variants; safe to re-run | `heavy-data` |
| `heavy-session` | Full-screen session: sets, plates, rest timer, AMRAP entry; swap, change weight, skip | `heavy-program` |
| `today-redesign` | Option C Today (Up next / Also today / Done, in a fixed order: calf → heavy → easy strength); sync and refresh in a header menu | `heavy-session` |
| `stats` | Progress and History merged into one Stats tab with a program filter; e1RM charts per lift, plus top working set | `heavy-data`, `hevy-import` |

Build order: `heavy-data` → `heavy-program` → `hevy-import` → `heavy-session` → `today-redesign` → `stats`

Module specs live beside this file as `spec/SPEC-<module id>.md`.

## Deferred

- **V2: Claude queries the data directly.** Done 2026-12-03: a custom Supabase connector (`https://mcp.supabase.com/mcp?project_ref=einebidktyptvgltctfi&read_only=true`), read-only and scoped to this project. It reads the V1 `training_log` view and column comments; no app code.
- ~~**V3: "Ask" inside Pulls.**~~ Cancelled 2026-12-03: asking Claude through the connector (V2) covers it, with no server-side code or API key in the app.
