# Rumah Perkalian

A clean tabletop web edition of **Rumah Perkalian** (*The Multiplication House*) — a two-player deterministic strategy board game combining factor-track arithmetic with spatial pattern building, powered by the **Apex Engine**.

## Features

- **Apex Tournament Engine (`engine.js`)**:
  - Full-width Iterative Deepening Negamax with Principal Variation Search (PVS), Aspiration Windows, and a 262k-entry Zobrist Transposition Table.
  - Zero blind beam pruning — tactical threats, factor-disconnect defenses, and forks on every square are searched.
  - Factor-reachability threat evaluation (weighting winning gaps by factor multiplicity and detecting multi-cell factor-union omni-forks).
  - Exact Round 10 (Turn 20) 3-in-a-row tiebreak, Sudden Death Overtime, and 16-mark exhaustion solving inside the search tree.
  - Runs asynchronously in a zero-dependency Web Worker during the thinking window so the interface stays smooth.
- **Tournament Rules & Clock (`app.js`)**:
  - Full 9×9 board with coordinate indices, 1–9 factor track, single-pawn commitment, and last-move markers.
  - Two-phase 30s turn clock (23s Think + 7s Move) with synthesized Web Audio cues and the 3-warning foul / pawn-reversion system.
  - Local **Pass & Play** mode alongside **vs Apex Bot**.
- **Match History & Game Review**:
  - Local match history with search, starring, notes, and JSON import/export.
  - Post-match analysis powered by Apex Engine with evaluation bar, advantage timeline, move classifications, replay controls, and interactive **What-If Sandbox**.

## Running Locally

Open `index.html` directly in any modern browser, or serve the folder statically:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Project Structure

- `index.html` — Main web app entry point (GitHub Pages ready)
- `styles.css` — Warm Editorial Tabletop design system
- `engine.js` — Standalone Apex AI engine (Browser, Web Worker, and Node.js compatible)
- `app.js` — Game controller, clock, audio cues, history, and review sandbox
- `LRP_rulebook_and_specification.md` — Official game specification and strategy reference
