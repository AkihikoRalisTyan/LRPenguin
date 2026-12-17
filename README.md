# LRPenguin — Rumah Perkalian

A clean Warm Editorial Tabletop web edition of **Rumah Perkalian** (*UNESA 2026 Official Rules*), powered by **Apex Engine v2**.

## Features

- **Apex Engine v2 (`engine.js`)**:
  - **~1.1M+ nodes/sec** pure JavaScript TypedArray engine with O(1) incremental 2/3/4-line, exact 3-in-a-row, and threat tracking.
  - Full-width Iterative Deepening Negamax + PVS + Aspiration Windows + 262k L3-resident Zobrist Transposition Table.
  - **Persistent Background Pondering**: Warms the Transposition Table in non-blocking slices during the player's turn.
  - **Depth-8 Solved Opening & Counter-Opening Book**: Offline-solved elite Turn 1 Red openings and exact refutations to all 208 possible Turn 1 Yellow replies.
  - **Exact UNESA 2026 Horizon Solver**: Models the 7-minute regulation (Rounds 1–7) + 3-minute additional time (Rounds 8–10 / Turn 20) 3-in-a-row tiebreak, Sudden Death Overtime, and 16-mark exhaustion directly in the search tree.
- **UNESA 2026 Tournament Tabletop (`app.js`, `index.html`, `styles.css`)**:
  - Official FMIPA UNESA 9×9 grid, 1–9 factor track, single-pawn commitment, and Weight 1–3 penalty rules (including strategic standstill).
  - Switchable **23s Think + 7s Move** tournament clock (with Web Audio cues) or **Untimed** practice mode.
  - Keyboard play: `1`–`9` to shift factor pawn, `Space` for Ready to Move, `P` to pause.
- **Instant Deep Game Review & One-Click What-If Sandbox**:
  - Dedicated Analysis Web Worker evaluates every move to Depth 7–9+ asynchronously with Principal Variation lines and threat-line overlays.
  - Opens directly into Move-by-Move with the best move highlighted immediately; click any dotted reachable number on the board to play a variation in one click (factor pawn shifts automatically).
- **Engine-Verified Tactical Puzzles (`puzzles.js`)**:
  - 8 curated puzzles covering Mate in 1, Prime Factor Disconnect defense, UNESA Turn 20 intersections, and Forced Mate in 2 — with unmistakable active/locked pawn indicators and live Apex Engine v2 refutation analysis on wrong moves.
- **Self-Play Opening Book & Strategy Guide (`openings.js`)**:
  - 12 openings ranked across **320 Apex Engine v2 self-play UNESA matches** (including interactive 6-ply mainlines, Yellow counter previews, and one-click practice vs Apex Bot).
  - *How to Think Like Apex* — 6-principle mastery guide plus the 4-step 23-second turn routine.

## Project Structure

- `index.html` — GitHub Pages ready entry point
- `styles.css` — Warm Editorial Tabletop design system
- `engine.js` — Standalone Apex Engine v2 (Browser, Web Worker, Node.js)
- `puzzles.js` — 8 engine-verified tactical puzzles
- `openings.js` — 320-match Apex self-play opening book & 6-chapter mastery guide
- `app.js` — Dual-worker controller, clock, audio cues, review, sandbox, puzzles, opening book
- `favicon.svg` — LRPenguin geometric icon
- `LRP_rulebook_and_specification.md` — Official UNESA 2026 rules & AI spec
