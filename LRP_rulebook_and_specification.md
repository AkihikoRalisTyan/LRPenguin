# Official Game Specification & Developer Rulebook: Rumah Perkalian

---

## 1. Overview & Components

**Rumah Perkalian** (The Multiplication House) is a two-player, turn-based, deterministic board game of perfect information. It combines product-based movement constraints with spatial pattern-building victory conditions.

### 1.1 The Primary $9 \times 9$ Board
The playing area consists of an 81-cell grid populated with fixed, pre-assigned integers ranging from $1$ to $81$. Duplicate values appear across distinct strategic coordinates.

```text
Row 0: [ 64, 24,  5, 16, 45, 18, 72, 36,  8 ]
Row 1: [  4,  9, 18, 56, 20, 49,  2, 21, 54 ]
Row 2: [ 63, 30,  3, 28,  6, 24, 15, 30, 24 ]
Row 3: [ 15,  8, 42,  8, 54, 21,  9,  7, 16 ]
Row 4: [ 12, 18, 24,  4,  1, 35,  5, 12, 81 ]
Row 5: [ 35,  3, 10, 25, 14, 63, 42,  9, 45 ]
Row 6: [ 16, 40,  6,  2, 27, 12, 72, 28,  4 ]
Row 7: [  7, 32, 48,  6, 40, 36, 18, 48, 56 ]
Row 8: [ 10,  8, 27, 14, 28,  6, 32, 54, 12 ]
```

### 1.2 The Factor Track
- Located below the board, numbered $1$ through $9$ continuously.
- Features two distinct factor pawns:
  - 🔴 **Red Factor Pawn**: Controlled solely by Player 1 (Red).
  - 🟡 **Yellow Factor Pawn**: Controlled solely by Player 2 (Yellow).
- **Stacking Rule**: Both pawns may occupy the same digit concurrently (e.g., Red on $3$ and Yellow on $3$ produces $3 \times 3 = 9$).

### 1.3 Player Marker Inventory
- Each player begins with exactly **16 colored markers**.
- Placed markers remain fixed on the board permanently; they cannot be removed, shifted, or replaced by either player.

---

## 2. Turn Mechanics & Sequence of Play

### 2.1 Turn 1: Opening Setup (Player 1 / Red)
1. Player 1 chooses the initial positions for **both** the Red and Yellow pawns on the $1 \dots 9$ factor track.
2. The initial product is calculated:
   $$\text{Target Product} = \text{Factor}_{\text{Red}} \times \text{Factor}_{\text{Yellow}}$$
3. **Commitment Lock**: Once both factors are chosen and the product is computed, the factor positions are locked for Turn 1.
4. Player 1 selects any single unoccupied cell on the $9 \times 9$ board displaying that exact product and places a Red marker on it.

### 2.2 Standard Turns (Turn 2 Onward)
1. The active player may move **only their designated factor pawn**.
2. **Mandatory Displacement**: The pawn must move to a *different* number on the $1 \dots 9$ track. Leaving the pawn on its current number is illegal.
3. **Touch-Move / Single-Move Commitment**:
   - The active player has the right to move their factor pawn **only once** per turn.
   - Once a factor pawn is placed on a valid number, its position is committed and **locked** for the rest of that turn.
   - The player cannot shift it to a second or third number. They must immediately proceed to place their marker on the board.
4. The opponent's factor pawn remains frozen on its existing digit.
5. The resulting product of the moved pawn and the stationary pawn dictates the available target cells:
   $$\text{Target Product} = \text{Factor}_{\text{Active}} \times \text{Factor}_{\text{Opponent}}$$
6. The player places one marker on any open cell displaying the product.

### 2.3 Duplicate Cell Resolution
When a product appears multiple times on the board (e.g., $12$ appears at coordinates `(4,0)`, `(4,7)`, `(6,5)`, and `(8,8)`), the player may select **any one** unoccupied instance.

### 2.4 Product Exhaustion & Illegal Choices
- If every board cell containing a given product is already occupied by a marker, that factor option becomes an **exhausted move**.
- Selecting an exhausted product is strictly prohibited. In competitive tournament play, selecting or leaving a pawn on an exhausted product is an illegal action.

---

## 3. Clock & Turn Structure (Two-Phase System)

Each turn lasts a maximum of **30 seconds**, broken down into two distinct phases:

```text
|<------------------------- 30 Seconds Total ------------------------->|
|    Phase 1: Thinking Time (23s)    |    Phase 2: Moving Window (7s)   |
|         [Board Locked]             |         [Action Active]          |
|    (Skippable by Human Player)     |      (Strictly Unskippable)      |
```

### 3.1 Phase 1: Thinking Time ($23\text{ seconds}$)
- The board and factor controls are locked.
- Players plan calculations, calculate multi-ply threat trees, and evaluate line defenses.
- **Early Skip**: If a human player determines their move before the 23 seconds elapse, they can trigger the "Ready to Move" action to immediately enter Phase 2.
- **AI Turn Pacing**: The human player may skip the AI's 23-second thinking phase, but the AI itself cannot skip time autonomously.

### 3.2 Phase 2: Moving Window ($7\text{ seconds}$)
- The factor track and board cells unlock.
- The player must move their factor pawn to a new digit and place their marker on an illuminated target cell before the countdown reaches zero.
- **Unskippable Window**: The 7-second moving window cannot be skipped by either player or the AI engine. In bot matches, the AI executes its physical pawn shift and marker placement randomly between **$4\text{s}$ and $6\text{s}$** remaining, maintaining natural human cadence.

---

## 4. Tournament Warning System & Foul Penalties

Competitive play enforces a strict **Warning System (Max 3 Warnings)** to prevent delay of game, accidental stalls, or tactical evasion:

```text
Turn 7s Window Expiration:
 ├── Case A: Factor pawn NOT moved               ──> +2 Warnings & −1 Marker Forfeit
 └── Case B: Pawn moved, but marker NOT placed   ──> +2 Warnings & −1 Marker Forfeit & Pawn Reverts
```

### 4.1 Warning & Forfeiture Rules
1. **Three Warnings = Disqualification / Forfeit**:
   - Any player who accumulates **3 warnings** immediately forfeits the match. The opponent is awarded an immediate victory.
2. **Failure to Complete Move (+2 Warnings & −1 Marker)**:
   - **Case A (Pawn Not Moved)**: If the 7-second window expires without moving the factor pawn, the active player incurs **+2 warnings** and **forfeits 1 marker** from their remaining piece inventory (the marker is burned and permanently removed from play).
   - **Case B (Pawn Moved, Mark Not Placed)**: If the player moved their factor pawn but failed to click and claim a board cell before zero, the player incurs **+2 warnings** and **forfeits 1 marker**.
3. **Pawn Reversion Rule**:
   - In Case B, the hastily moved factor pawn is **reverted back to its original pre-move position**. It does *not* remain on the shifted number. The turn immediately passes to the opponent.
4. **Non-Stacking Rule**:
   - Failure to complete a turn yields exactly **+2 warnings**; penalties do not stack beyond +2 on any single turn.

---

## 5. Victory Conditions & Tiebreaker Hierarchy

Matches resolve according to three hierarchical conditions:

### Condition A: Direct Win (4-in-a-Row)
The first player to align **4 consecutive markers of their own color** wins immediately. Alignment can be:
- **Horizontal**: 4 adjacent cells along a single row.
- **Vertical**: 4 adjacent cells along a single column.
- **Diagonal**: 4 adjacent cells along a positive or negative slope.

### Condition B: UNESA 2026 Regulation & Additional Time Cap
1. **Regulation Time (7 Minutes)**: Standard play runs for **14 total turns (7 rounds / 7 moves per player)** at 30 seconds per turn.
2. **Additional Time / Injury Time (+3 Minutes)**: If no 4-in-a-row occurs after 7 minutes, an additional **3 minutes (6 turns / 3 moves per player)** is granted — bringing the total cap to **10 minutes (20 turns / 10 rounds)**.
3. **3-in-a-Row Tiebreaker**: If no 4-in-a-row occurs after Additional Time ends (Turn 20), the victor is decided by the **exact consecutive 3-in-a-Row count**:
   - The player with the highest number of completed 3-in-a-row lines wins.
   - **Multi-Line Intersections**: Intersecting shapes (`+`, `T`, `V`, `X`) sharing a vertex count as **separate lines** (e.g., a vertical 3-in-a-row and a diagonal 3-in-a-row sharing one corner score **2**). A completed 4-in-a-row contains two overlapping 3-in-a-row segments.
   - If tied at Turn 20, **Sudden Death Overtime** continues until a 4-in-a-row occurs or all 16 markers are exhausted.

### Condition C: Inventory Depletion (Stalemate Tiebreaker)
If both players exhaust all 16 available markers (including any markers burned via fouls or time penalties) without reaching Condition A:
1. The player with the higher count of completed 3-in-a-row lines is awarded the win.
2. If the 3-in-a-row counts are identical, the match resolves as a draw.

---

## 6. Strategic Theory & Tournament Playbook

Mastery of *Rumah Perkalian* requires balancing arithmetic factor mechanics with spatial two-dimensional board geometry.

### 6.1 Uncorrelated Factor Synergy (Composite + Prime Hubs)
A common beginner weakness is clustering factor pawns on correlated composites (e.g., focusing only on $2, 4, 8$). High-level strategy pairs **composite hubs** with **prime hubs**:
- **Composite Hub (e.g., 24)**: Factors $\{3, 4, 6, 8\}$ provide dense local connectivity and high factor multiplicity.
- **Prime Hub (e.g., 35)**: Factors $\{5, 7\}$ access completely independent board sectors.
- **Omni-Coverage Structure**: Anchoring a 3-mark structure containing both 24 and 35 spans **6 distinct factors** ($\{3, 4, 5, 6, 7, 8\}$). This eliminates factor blind spots, guaranteeing that no matter where the opponent shifts their pawn, the active player maintains an open response cell.

### 6.2 Geometric Line Density & Board Topology
The physical $9 \times 9$ board has non-uniform victory potential:
- **Central Cells** (e.g., `(4,4)` value 1, `(4,5)` value 35, `(4,2)` value 24): Intersect with **up to 16 distinct 4-in-a-row segments** across horizontal, vertical, and both diagonal axes.
- **Corner Cells** (e.g., `(0,0)` value 64): Intersect with only **3 lines**.
- Competitive opening books prioritize colonizing cells where **Factor Multiplicity** $\times$ **Geometric Line Density** is maximized.

### 6.3 Multidirectional Mark-Efficiency Patterns (`+`, `T`, `L`, `X`)
With only 16 markers available, placing isolated markers in single linear tracks burns piece inventory rapidly. Master play focuses on **multidirectional intersection hubs**:
- **`+` / `T` Orthogonal Crossings**: A single central marker anchors both a horizontal and a vertical line simultaneously. In late-game tiebreakers, this single marker awards two separate 3-in-a-row counts.
- **`X` Diagonal Crossings**: A pivot cell sharing both diagonal slopes.
- **`L` / Star Junctions**: Merging orthogonal and diagonal vectors to present the opponent with branching, irreconcilable defensive dilemmas.

### 6.4 Opponent Mobility Starvation (Zugzwang / Factor Lock)
Because shifting your factor pawn establishes one operand of the opponent's next product:
$$\text{Opponent Targets} = \text{Factor}_{\text{YourPawn}} \times \{1 \dots 9 \setminus \text{Factor}_{\text{OppPawn}}\}$$
- **Factor Locking**: Shifting to a prime factor ($5$ or $7$) when board multiples of those primes are already claimed or obstructed severely restricts the opponent's options.
- **Terminal Zugzwang**: Forcing the opponent into a factor state with $\le 2$ legal moves often compels them to play into dead squares or hand over an unstoppable counter-attack.

### 6.5 Threat Cascades & Deep Forcing Sequences (4-Ply Lookahead)
When a player creates an open 3-in-a-row threat, the opponent is under **forced defense** (they must block the winning cell or move the factor to disconnect the product).
- Because forced defense collapses the opponent's legal moves to $1$ or $2$, search depth can extend **4 plies deep**:
  $$\text{Turn 1: Create Threat } A \longrightarrow \text{Opponent Forced Block } A \longrightarrow \text{Turn 2: Create Fork } (B + C) \longrightarrow \textbf{Unstoppable Win!}$$

### 6.6 Dynamic Endgame Pivot ($\le 4$ Marks Remaining)
When each player has $\le 4$ markers remaining in their inventory:
- Direct 4-in-a-row alignments become mathematically improbable against sound defense.
- Strategic evaluation pivots:
  1. Actively completing 3-in-a-row runs ($+1600$).
  2. Severing and blocking opponent 3-in-a-row segments ($-1900$).
  3. Securing intersecting `+` or `T` patterns that count double on the Condition B & C tiebreaker count.

---

## 7. Strategic AI Architecture Reference (Apex Engine v2)

The web app features a single unified tournament engine (**Apex Engine v2**, implemented in `engine.js`) with no weakened difficulty tiers:

```text
Game Node (Turn t)
 ├── O(1) Incremental Board: Incremental 2/3/4-line, exact 3-in-a-row, near-3, and active-threat counters (~1.1M+ NPS)
 ├── Search Core: Iterative Deepening Negamax + Principal Variation Search (PVS) + Aspiration Windows
 ├── Transposition Table: 262,144-entry L3-resident 64-bit Zobrist table (persistent across pondering)
 ├── Horizon Forcing Extensions: +1 ply selective extension at the horizon when creating active 3-in-a-row threats
 ├── Tactical Leaf Guard: Immediate 1-ply win check at every leaf (eliminating 1-ply horizon blunders)
 ├── Deep Opening Book: Offline depth-8 solved Turn 1 Red openings & all 208 Turn 1 Yellow counter-refutations
 ├── Exact Horizon Solver: Zero-LMR exact solving in the final 4 plies before the Turn-20 cap & Overtime exhaustion
 └── Persistent Pondering: Warms the TT in non-blocking 140ms slices during the opponent's turn
```

In browser play, Apex Engine v2 runs in dual isolated Web Workers: one for live gameplay & pondering (reaching Depth 8–11+ with zero frame drops) and a second dedicated worker for deep Depth 7–9+ post-match Game Review and What-If analysis.