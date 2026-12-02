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

- **V2: Claude queries the data directly.** Connect the Supabase MCP connector, read-only and scoped to this project. It reads the V1 `training_log` view and column comments, so no app code is needed.
- **V3: "Ask" inside Pulls.** A Supabase Edge Function holds the Claude API key and answers questions over `training_log`. This is the first server-side code, so it's a separate decision.
