# Intent: Heavy training in Pulls

Confirmed 2026-12-02 (interview-me). Mock-ups: https://claude.ai/artifact/MrjtBqgM22xRc5N59uHc8V

- **Outcome:** Move heavy training off Hevy into Pulls. The app runs my GreySkull LP variant: A/B days, AMRAP-driven increments and resets, warm-ups (including assisted full-depth), plates per side on an **8 kg bar**, and a rest timer, so I just lift.
- **User:** Me, alone.
- **Why now:** Everything in one place, in my own Postgres data that I can export or point Claude at for analysis.
- **Success:**
  - Full Hevy history imported, with variants kept distinct (box squat ≠ back squat, seated press ≠ standing press).
  - The first session starts from my real current weights and the right A/B day.
  - Stats can answer "squat up X% over 6 months".
  - Today is simpler than it is now.
- **Layout:** Option C on Today: an *Up next* card, then *Also today*, then *Done*, in a fixed order (calf → heavy on lifting days → easy strength). Progress and History merge into one **Stats** tab with a program filter. The heavy session runs full screen.
- **Constraints:**
  - Single-file PWA on Supabase, with no new server or framework.
  - Program changes are made by Claude as code changes. In the app I can only swap a lift, change today's weight, or skip.
  - Existing logs must stay safe.
- **Out of scope:** An in-app program editor, ongoing Hevy sync (the import is one-off), automatic links between programs (e.g. skipping easy strength on heavy days), generic workout logging, and social features.
- **Units:** kg. Sync and refresh move into a small menu.

## Program notes (not stock GreySkull)

- Squat: box squat is the main lift, with assisted full-depth squats as warm-ups and overcoming back squats (I can't back squat to full depth).
- Press: seated overhead press, which replaced standing press after stalling.
- Further tweaks will keep coming, made as code changes.
