/**
 * LRPenguin — Apex Self-Play Opening Book & Mastery Guide
 * Generated from 320 real Apex Engine v2 vs Apex Engine v2 UNESA 2026 matches (Depth 7–9).
 */
window.LRPOpeningBook = {
  "meta": {
    "totalMatches": 320,
    "openingsTested": 20,
    "engine": "Apex Engine v2 (1.12M NPS)",
    "rules": "UNESA 2026 (7m Reg + 3m Add = Turn 20)",
    "tiebreakPct": 85
  },
  "openings": [
    {
      "rank": 1,
      "id": "4_4x1_43",
      "name": "Central 4 Gambit (Red on 4)",
      "tier": "S",
      "f1": 4,
      "f2": 1,
      "r": 4,
      "c": 3,
      "prod": 4,
      "cellDensity": 16,
      "yelTurn2Mob": 23,
      "depth8Eval": 1259,
      "redWins": 15,
      "yelWins": 1,
      "draws": 0,
      "winBy4": 1,
      "winByTB": 15,
      "redScorePct": 93.8,
      "avgRed3": 2.38,
      "avgYel3": 0.88,
      "topCounters": [
        {
          "f": 9,
          "r": 7,
          "c": 5,
          "prod": 36,
          "yelEval": -882,
          "redReply": {
            "f": 6,
            "r": 3,
            "c": 4,
            "prod": 54
          }
        },
        {
          "f": 6,
          "r": 2,
          "c": 5,
          "prod": 24,
          "yelEval": -1011,
          "redReply": {
            "f": 9,
            "r": 3,
            "c": 4,
            "prod": 54
          }
        },
        {
          "f": 2,
          "r": 3,
          "c": 1,
          "prod": 8,
          "yelEval": -1173,
          "redReply": {
            "f": 7,
            "r": 5,
            "c": 4,
            "prod": 14
          }
        }
      ],
      "mainline": [
        {
          "turn": 1,
          "player": 1,
          "rf": 4,
          "yf": 1,
          "f": 4,
          "r": 4,
          "c": 3,
          "prod": 4
        },
        {
          "turn": 2,
          "player": 2,
          "rf": 4,
          "yf": 7,
          "f": 7,
          "r": 2,
          "c": 3,
          "prod": 28,
          "evalRed": 1259
        },
        {
          "turn": 3,
          "player": 1,
          "rf": 6,
          "yf": 7,
          "f": 6,
          "r": 3,
          "c": 2,
          "prod": 42,
          "evalRed": 1259
        },
        {
          "turn": 4,
          "player": 2,
          "rf": 6,
          "yf": 4,
          "f": 4,
          "r": 2,
          "c": 5,
          "prod": 24,
          "evalRed": 1218
        },
        {
          "turn": 5,
          "player": 1,
          "rf": 2,
          "yf": 4,
          "f": 2,
          "r": 3,
          "c": 3,
          "prod": 8,
          "evalRed": 4681
        },
        {
          "turn": 6,
          "player": 2,
          "rf": 2,
          "yf": 7,
          "f": 7,
          "r": 5,
          "c": 4,
          "prod": 14,
          "evalRed": 6751
        }
      ],
      "whyBest": "Claims [5,4] — maximum 16-line geometric density right beside dead-center 1 — surrounded by high-factor hubs (24, 8, 54, 1, 25, 10, 14). Putting Yellow on 1 forces Yellow off 1 while Red keeps factor 4, allowing Red to build a tight L-triangle ([4,3], [4,4], [5,4]) by Turn 5 and average 2.38 three-in-a-rows vs 0.88.",
      "redPlan": "Cluster immediately around rows 4–6 and cols 3–5 (42, 8, 54, 14). Use 4-in-a-row threats as leverage to lock in 2–3 intersecting 3-in-a-rows before Turn 20.",
      "yellowPlan": "Do not drift to outer flanks. Contest col 4 or row 3 immediately (4×7=28 at [3,4] or 4×9=36 at [8,6]) to break Red's central triangle before Turn 5."
    },
    {
      "rank": 2,
      "id": "42_7x6_56",
      "name": "Prime-7 Lock on 42 (Lower-Right)",
      "tier": "S",
      "f1": 7,
      "f2": 6,
      "r": 5,
      "c": 6,
      "prod": 42,
      "cellDensity": 13,
      "yelTurn2Mob": 16,
      "depth8Eval": 1165,
      "redWins": 14,
      "yelWins": 2,
      "draws": 0,
      "winBy4": 0,
      "winByTB": 16,
      "redScorePct": 87.5,
      "avgRed3": 2.25,
      "avgYel3": 0.94,
      "topCounters": [
        {
          "f": 4,
          "r": 2,
          "c": 3,
          "prod": 28,
          "yelEval": -534,
          "redReply": {
            "f": 3,
            "r": 4,
            "c": 7,
            "prod": 12
          }
        },
        {
          "f": 2,
          "r": 5,
          "c": 4,
          "prod": 14,
          "yelEval": -731,
          "redReply": {
            "f": 6,
            "r": 6,
            "c": 5,
            "prod": 12
          }
        },
        {
          "f": 1,
          "r": 3,
          "c": 7,
          "prod": 7,
          "yelEval": -1110,
          "redReply": {
            "f": 5,
            "r": 4,
            "c": 6,
            "prod": 5
          }
        }
      ],
      "mainline": [
        {
          "turn": 1,
          "player": 1,
          "rf": 7,
          "yf": 6,
          "f": 7,
          "r": 5,
          "c": 6,
          "prod": 42
        },
        {
          "turn": 2,
          "player": 2,
          "rf": 7,
          "yf": 5,
          "f": 5,
          "r": 4,
          "c": 5,
          "prod": 35,
          "evalRed": 1165
        },
        {
          "turn": 3,
          "player": 1,
          "rf": 1,
          "yf": 5,
          "f": 1,
          "r": 4,
          "c": 6,
          "prod": 5,
          "evalRed": 965
        },
        {
          "turn": 4,
          "player": 2,
          "rf": 1,
          "yf": 9,
          "f": 9,
          "r": 3,
          "c": 6,
          "prod": 9,
          "evalRed": 965
        },
        {
          "turn": 5,
          "player": 1,
          "rf": 8,
          "yf": 9,
          "f": 8,
          "r": 6,
          "c": 6,
          "prod": 72,
          "evalRed": 1810
        },
        {
          "turn": 6,
          "player": 2,
          "rf": 8,
          "yf": 5,
          "f": 5,
          "r": 7,
          "c": 4,
          "prod": 40,
          "evalRed": 3328
        }
      ],
      "whyBest": "The quintessential Prime-7 Factor Lock. Red leaves its pawn on prime 7, slashing Yellow's Turn 2 choices down to just 16 sparse squares, while [6,7] anchors the rich lower-right sector (5, 72, 35, 63, 12, 28). In the main line Red banks a vertical 3-in-a-row ([5,7]–[6,7]–[7,7]) as early as Turn 5.",
      "redPlan": "Whenever Yellow replies on 5 (35 at [5,6]), snap back with 1×5=5 at [5,7] — simultaneously connecting vertically and clamping Yellow onto factor 1.",
      "yellowPlan": "Counter with 7×4=28 at [3,4] or 7×5=35 at [5,6] to contest center lines and prevent Red from stacking col 7 unchallenged."
    },
    {
      "rank": 3,
      "id": "25_5x5_53",
      "name": "Prime-5 Square on 25",
      "tier": "S",
      "f1": 5,
      "f2": 5,
      "r": 5,
      "c": 3,
      "prod": 25,
      "cellDensity": 16,
      "yelTurn2Mob": 15,
      "depth8Eval": 351,
      "redWins": 13,
      "yelWins": 3,
      "draws": 0,
      "winBy4": 2,
      "winByTB": 14,
      "redScorePct": 81.3,
      "avgRed3": 2.19,
      "avgYel3": 0.94,
      "topCounters": [
        {
          "f": 2,
          "r": 5,
          "c": 2,
          "prod": 10,
          "yelEval": -878,
          "redReply": {
            "f": 3,
            "r": 6,
            "c": 2,
            "prod": 6
          }
        },
        {
          "f": 9,
          "r": 0,
          "c": 4,
          "prod": 45,
          "yelEval": -937,
          "redReply": {
            "f": 3,
            "r": 6,
            "c": 4,
            "prod": 27
          }
        },
        {
          "f": 9,
          "r": 5,
          "c": 8,
          "prod": 45,
          "yelEval": -945,
          "redReply": {
            "f": 3,
            "r": 6,
            "c": 4,
            "prod": 27
          }
        }
      ],
      "mainline": [
        {
          "turn": 1,
          "player": 1,
          "rf": 5,
          "yf": 5,
          "f": 5,
          "r": 5,
          "c": 3,
          "prod": 25
        },
        {
          "turn": 2,
          "player": 2,
          "rf": 5,
          "yf": 2,
          "f": 2,
          "r": 5,
          "c": 2,
          "prod": 10,
          "evalRed": 1212
        },
        {
          "turn": 3,
          "player": 1,
          "rf": 3,
          "yf": 2,
          "f": 3,
          "r": 6,
          "c": 2,
          "prod": 6,
          "evalRed": 1212
        },
        {
          "turn": 4,
          "player": 2,
          "rf": 3,
          "yf": 7,
          "f": 7,
          "r": 3,
          "c": 5,
          "prod": 21,
          "evalRed": 422
        },
        {
          "turn": 5,
          "player": 1,
          "rf": 2,
          "yf": 7,
          "f": 2,
          "r": 5,
          "c": 4,
          "prod": 14,
          "evalRed": 1697
        },
        {
          "turn": 6,
          "player": 2,
          "rf": 2,
          "yf": 2,
          "f": 2,
          "r": 4,
          "c": 3,
          "prod": 4,
          "evalRed": 594
        }
      ],
      "whyBest": "Stacks both pawns on prime 5 to claim [6,4] (maximum 16 intersecting lines!) while locking Yellow to only 15 legal Turn 2 moves (Yellow cannot reuse 5). Dominates the lower-center intersection zone (4, 1, 10, 14, 2, 27, 40).",
      "redPlan": "After Yellow shifts to 2 (10 at [6,3]), claim 3×2=6 at [7,3] and 2×7=14 at [6,5] to wrap around Yellow and own the lower-center diagonals.",
      "yellowPlan": "Play 5×2=10 at [6,3] immediately next to Red's 25 to block horizontal expansion along row 6."
    },
    {
      "rank": 4,
      "id": "54_9x6_34",
      "name": "High-9 Clamp on 54",
      "tier": "S",
      "f1": 9,
      "f2": 6,
      "r": 3,
      "c": 4,
      "prod": 54,
      "cellDensity": 16,
      "yelTurn2Mob": 18,
      "depth8Eval": 1463,
      "redWins": 12,
      "yelWins": 4,
      "draws": 0,
      "winBy4": 7,
      "winByTB": 9,
      "redScorePct": 75,
      "avgRed3": 3,
      "avgYel3": 1.5,
      "topCounters": [
        {
          "f": 2,
          "r": 4,
          "c": 1,
          "prod": 18,
          "yelEval": -1138,
          "redReply": {
            "f": 4,
            "r": 3,
            "c": 3,
            "prod": 8
          }
        },
        {
          "f": 5,
          "r": 0,
          "c": 4,
          "prod": 45,
          "yelEval": -1290,
          "redReply": {
            "f": 7,
            "r": 4,
            "c": 5,
            "prod": 35
          }
        },
        {
          "f": 8,
          "r": 0,
          "c": 6,
          "prod": 72,
          "yelEval": -1325,
          "redReply": {
            "f": 3,
            "r": 2,
            "c": 5,
            "prod": 24
          }
        }
      ],
      "mainline": [
        {
          "turn": 1,
          "player": 1,
          "rf": 9,
          "yf": 6,
          "f": 9,
          "r": 3,
          "c": 4,
          "prod": 54
        },
        {
          "turn": 2,
          "player": 2,
          "rf": 9,
          "yf": 8,
          "f": 8,
          "r": 6,
          "c": 6,
          "prod": 72,
          "evalRed": 1463
        },
        {
          "turn": 3,
          "player": 1,
          "rf": 1,
          "yf": 8,
          "f": 1,
          "r": 3,
          "c": 3,
          "prod": 8,
          "evalRed": 1463
        },
        {
          "turn": 4,
          "player": 2,
          "rf": 1,
          "yf": 9,
          "f": 9,
          "r": 5,
          "c": 7,
          "prod": 9,
          "evalRed": 1230
        },
        {
          "turn": 5,
          "player": 1,
          "rf": 2,
          "yf": 9,
          "f": 2,
          "r": 1,
          "c": 2,
          "prod": 18,
          "evalRed": 1177
        },
        {
          "turn": 6,
          "player": 2,
          "rf": 2,
          "yf": 2,
          "f": 2,
          "r": 4,
          "c": 3,
          "prod": 4,
          "evalRed": 1092
        }
      ],
      "whyBest": "Highest Depth-8 static eval (+1463) and deadliest 4-in-a-row knockout opening in the entire tournament (7 of 16 games ended in direct 4-in-a-row!). Leaving Red on 9 restricts Yellow to 18 sparse squares while [4,5] sits directly above dead-center 1.",
      "redPlan": "Connect horizontally to [4,4] (8) on Turn 3 using factor 1 (which also clamps Yellow onto 1!), then build overlapping diagonals across rows 2–5. Averages 3.00 three-in-a-rows.",
      "yellowPlan": "Contest the left flank with 9×2=18 at [5,2] or 9×8=72 at [7,7], and watch row 4 & diagonal threats carefully from Turn 5 onward."
    },
    {
      "rank": 5,
      "id": "10_5x2_52",
      "name": "Prime-5 Pivot on 10",
      "tier": "S",
      "f1": 5,
      "f2": 2,
      "r": 5,
      "c": 2,
      "prod": 10,
      "cellDensity": 13,
      "yelTurn2Mob": 14,
      "depth8Eval": 709,
      "redWins": 12,
      "yelWins": 4,
      "draws": 0,
      "winBy4": 2,
      "winByTB": 14,
      "redScorePct": 75,
      "avgRed3": 2.06,
      "avgYel3": 1.25,
      "topCounters": [
        {
          "f": 5,
          "r": 5,
          "c": 3,
          "prod": 25,
          "yelEval": -709,
          "redReply": {
            "f": 8,
            "r": 7,
            "c": 4,
            "prod": 40
          }
        },
        {
          "f": 7,
          "r": 5,
          "c": 0,
          "prod": 35,
          "yelEval": -775,
          "redReply": {
            "f": 9,
            "r": 5,
            "c": 5,
            "prod": 63
          }
        },
        {
          "f": 9,
          "r": 0,
          "c": 4,
          "prod": 45,
          "yelEval": -835,
          "redReply": {
            "f": 2,
            "r": 4,
            "c": 1,
            "prod": 18
          }
        }
      ],
      "mainline": [
        {
          "turn": 1,
          "player": 1,
          "rf": 5,
          "yf": 2,
          "f": 5,
          "r": 5,
          "c": 2,
          "prod": 10
        },
        {
          "turn": 2,
          "player": 2,
          "rf": 5,
          "yf": 5,
          "f": 5,
          "r": 5,
          "c": 3,
          "prod": 25,
          "evalRed": 709
        },
        {
          "turn": 3,
          "player": 1,
          "rf": 8,
          "yf": 5,
          "f": 8,
          "r": 7,
          "c": 4,
          "prod": 40,
          "evalRed": 709
        },
        {
          "turn": 4,
          "player": 2,
          "rf": 8,
          "yf": 3,
          "f": 3,
          "r": 4,
          "c": 2,
          "prod": 24,
          "evalRed": -173
        },
        {
          "turn": 5,
          "player": 1,
          "rf": 6,
          "yf": 3,
          "f": 6,
          "r": 4,
          "c": 1,
          "prod": 18,
          "evalRed": 494
        },
        {
          "turn": 6,
          "player": 2,
          "rf": 6,
          "yf": 7,
          "f": 7,
          "r": 3,
          "c": 2,
          "prod": 42,
          "evalRed": 1223
        }
      ],
      "whyBest": "Tightest Turn 2 mobility squeeze on the entire board: leaving Red on 5 and Yellow on 2 leaves Yellow with only 14 open squares! [6,3] links directly into 24, 4, 25, 6, and 48.",
      "redPlan": "When Yellow takes 5×5=25 at [6,4], pivot with 8×5=40 at [8,5] and 6×3=18 at [5,2] to dominate the lower-left and central diagonals.",
      "yellowPlan": "Claim 5×5=25 at [6,4] immediately to stop Red from owning the entire row 6 corridor."
    },
    {
      "rank": 6,
      "id": "42_6x7_32",
      "name": "Reversed 42 (Red on 6)",
      "tier": "A",
      "f1": 6,
      "f2": 7,
      "r": 3,
      "c": 2,
      "prod": 42,
      "cellDensity": 13,
      "yelTurn2Mob": 25,
      "depth8Eval": 798,
      "redWins": 11,
      "yelWins": 5,
      "draws": 0,
      "winBy4": 3,
      "winByTB": 13,
      "redScorePct": 68.8,
      "avgRed3": 1.88,
      "avgYel3": 1.19,
      "topCounters": [
        {
          "f": 9,
          "r": 3,
          "c": 4,
          "prod": 54,
          "yelEval": -383,
          "redReply": {
            "f": 2,
            "r": 4,
            "c": 1,
            "prod": 18
          }
        },
        {
          "f": 5,
          "r": 2,
          "c": 1,
          "prod": 30,
          "yelEval": -755,
          "redReply": {
            "f": 2,
            "r": 5,
            "c": 2,
            "prod": 10
          }
        },
        {
          "f": 3,
          "r": 1,
          "c": 2,
          "prod": 18,
          "yelEval": -893,
          "redReply": {
            "f": 7,
            "r": 3,
            "c": 5,
            "prod": 21
          }
        }
      ],
      "mainline": [
        {
          "turn": 1,
          "player": 1,
          "rf": 6,
          "yf": 7,
          "f": 6,
          "r": 3,
          "c": 2,
          "prod": 42
        },
        {
          "turn": 2,
          "player": 2,
          "rf": 6,
          "yf": 9,
          "f": 9,
          "r": 3,
          "c": 4,
          "prod": 54,
          "evalRed": 383
        },
        {
          "turn": 3,
          "player": 1,
          "rf": 2,
          "yf": 9,
          "f": 2,
          "r": 4,
          "c": 1,
          "prod": 18,
          "evalRed": 383
        },
        {
          "turn": 4,
          "player": 2,
          "rf": 2,
          "yf": 5,
          "f": 5,
          "r": 5,
          "c": 2,
          "prod": 10,
          "evalRed": 383
        },
        {
          "turn": 5,
          "player": 1,
          "rf": 6,
          "yf": 5,
          "f": 6,
          "r": 2,
          "c": 1,
          "prod": 30,
          "evalRed": 282
        },
        {
          "turn": 6,
          "player": 2,
          "rf": 6,
          "yf": 6,
          "f": 6,
          "r": 7,
          "c": 5,
          "prod": 36,
          "evalRed": 774
        }
      ],
      "whyBest": "Claims the upper-left central pivot [4,3] while keeping Red on composite 6 (high flexibility), though leaving Yellow 25 open replies makes it sharper and slightly riskier than the Prime-7 orientation.",
      "redPlan": "Build diagonal & vertical pressure through [4,3] toward 24 ([5,3]), 10 ([6,3]), and 8 ([4,4]).",
      "yellowPlan": "Seize [4,5] (6×9=54) immediately on Turn 2 to claim the strongest center square before Red does."
    },
    {
      "rank": 7,
      "id": "42_7x6_32",
      "name": "Prime-7 Lock on 42 (Upper-Left)",
      "tier": "A",
      "f1": 7,
      "f2": 6,
      "r": 3,
      "c": 2,
      "prod": 42,
      "cellDensity": 13,
      "yelTurn2Mob": 16,
      "depth8Eval": 1361,
      "redWins": 10,
      "yelWins": 6,
      "draws": 0,
      "winBy4": 2,
      "winByTB": 14,
      "redScorePct": 62.5,
      "avgRed3": 2.25,
      "avgYel3": 1.44,
      "topCounters": [
        {
          "f": 7,
          "r": 1,
          "c": 5,
          "prod": 49,
          "yelEval": -466,
          "redReply": {
            "f": 2,
            "r": 5,
            "c": 4,
            "prod": 14
          }
        },
        {
          "f": 5,
          "r": 4,
          "c": 5,
          "prod": 35,
          "yelEval": -790,
          "redReply": {
            "f": 5,
            "r": 5,
            "c": 3,
            "prod": 25
          }
        },
        {
          "f": 8,
          "r": 1,
          "c": 3,
          "prod": 56,
          "yelEval": -1026,
          "redReply": {
            "f": 1,
            "r": 3,
            "c": 3,
            "prod": 8
          }
        }
      ],
      "mainline": [
        {
          "turn": 1,
          "player": 1,
          "rf": 7,
          "yf": 6,
          "f": 7,
          "r": 3,
          "c": 2,
          "prod": 42
        },
        {
          "turn": 2,
          "player": 2,
          "rf": 7,
          "yf": 9,
          "f": 9,
          "r": 5,
          "c": 5,
          "prod": 63,
          "evalRed": 1361
        },
        {
          "turn": 3,
          "player": 1,
          "rf": 6,
          "yf": 9,
          "f": 6,
          "r": 3,
          "c": 4,
          "prod": 54,
          "evalRed": 961
        },
        {
          "turn": 4,
          "player": 2,
          "rf": 6,
          "yf": 6,
          "f": 6,
          "r": 7,
          "c": 5,
          "prod": 36,
          "evalRed": 961
        },
        {
          "turn": 5,
          "player": 1,
          "rf": 2,
          "yf": 6,
          "f": 2,
          "r": 6,
          "c": 5,
          "prod": 12,
          "evalRed": 755
        },
        {
          "turn": 6,
          "player": 2,
          "rf": 2,
          "yf": 9,
          "f": 9,
          "r": 7,
          "c": 6,
          "prod": 18,
          "evalRed": 2167
        }
      ],
      "whyBest": "Prime-7 Lock on the upper-left 42 ([4,3]). Cuts Yellow's Turn 2 options to 16 while maintaining strong Depth-8 tactical evaluation (+1361).",
      "redPlan": "Keep Yellow off center multiples of 7 and follow up into [5,3] (24) or [4,4] (8) once Yellow shifts onto an even factor.",
      "yellowPlan": "Respond aggressively with 7×7=49 at [2,6] or 7×9=63 at [6,6] to deny Red easy central diagonals."
    },
    {
      "rank": 8,
      "id": "63_7x9_55",
      "name": "Prime-7 Heavy on 63",
      "tier": "A",
      "f1": 7,
      "f2": 9,
      "r": 5,
      "c": 5,
      "prod": 63,
      "cellDensity": 16,
      "yelTurn2Mob": 16,
      "depth8Eval": 1007,
      "redWins": 9,
      "yelWins": 6,
      "draws": 1,
      "winBy4": 2,
      "winByTB": 13,
      "redScorePct": 59.4,
      "avgRed3": 1.75,
      "avgYel3": 1.25,
      "topCounters": [
        {
          "f": 5,
          "r": 4,
          "c": 5,
          "prod": 35,
          "yelEval": -536,
          "redReply": {
            "f": 1,
            "r": 4,
            "c": 6,
            "prod": 5
          }
        },
        {
          "f": 1,
          "r": 3,
          "c": 7,
          "prod": 7,
          "yelEval": -912,
          "redReply": {
            "f": 4,
            "r": 4,
            "c": 3,
            "prod": 4
          }
        },
        {
          "f": 8,
          "r": 1,
          "c": 3,
          "prod": 56,
          "yelEval": -942,
          "redReply": {
            "f": 9,
            "r": 6,
            "c": 6,
            "prod": 72
          }
        }
      ],
      "mainline": [
        {
          "turn": 1,
          "player": 1,
          "rf": 7,
          "yf": 9,
          "f": 7,
          "r": 5,
          "c": 5,
          "prod": 63
        },
        {
          "turn": 2,
          "player": 2,
          "rf": 7,
          "yf": 5,
          "f": 5,
          "r": 4,
          "c": 5,
          "prod": 35,
          "evalRed": 536
        },
        {
          "turn": 3,
          "player": 1,
          "rf": 1,
          "yf": 5,
          "f": 1,
          "r": 4,
          "c": 6,
          "prod": 5,
          "evalRed": 1582
        },
        {
          "turn": 4,
          "player": 2,
          "rf": 1,
          "yf": 4,
          "f": 4,
          "r": 4,
          "c": 3,
          "prod": 4,
          "evalRed": 818
        },
        {
          "turn": 5,
          "player": 1,
          "rf": 6,
          "yf": 4,
          "f": 6,
          "r": 4,
          "c": 2,
          "prod": 24,
          "evalRed": 2093
        },
        {
          "turn": 6,
          "player": 2,
          "rf": 6,
          "yf": 9,
          "f": 9,
          "r": 3,
          "c": 4,
          "prod": 54,
          "evalRed": 975
        }
      ],
      "whyBest": "Strong Prime-7 Lock in the lower-right core ([6,6]), directly touching 1, 35, 14, 42, 27, 12, and 72 while limiting Yellow to 16 squares.",
      "redPlan": "Pair [6,6] with [5,6] (35) or [6,5] (14) and pivot into Turn-20 intersecting clusters around rows 5–7.",
      "yellowPlan": "Play 7×5=35 at [5,6] immediately above Red's 63 to block vertical growth and seize the central diagonal."
    },
    {
      "rank": 9,
      "id": "54_6x9_34",
      "name": "Composite-6 Hub on 54",
      "tier": "A",
      "f1": 6,
      "f2": 9,
      "r": 3,
      "c": 4,
      "prod": 54,
      "cellDensity": 16,
      "yelTurn2Mob": 24,
      "depth8Eval": 489,
      "redWins": 9,
      "yelWins": 6,
      "draws": 1,
      "winBy4": 3,
      "winByTB": 12,
      "redScorePct": 59.4,
      "avgRed3": 2.38,
      "avgYel3": 1.94,
      "topCounters": [
        {
          "f": 5,
          "r": 2,
          "c": 1,
          "prod": 30,
          "yelEval": -823,
          "redReply": {
            "f": 5,
            "r": 5,
            "c": 3,
            "prod": 25
          }
        },
        {
          "f": 6,
          "r": 7,
          "c": 5,
          "prod": 36,
          "yelEval": -837,
          "redReply": {
            "f": 4,
            "r": 2,
            "c": 5,
            "prod": 24
          }
        },
        {
          "f": 7,
          "r": 3,
          "c": 2,
          "prod": 42,
          "yelEval": -841,
          "redReply": {
            "f": 5,
            "r": 4,
            "c": 5,
            "prod": 35
          }
        }
      ],
      "mainline": [
        {
          "turn": 1,
          "player": 1,
          "rf": 6,
          "yf": 9,
          "f": 6,
          "r": 3,
          "c": 4,
          "prod": 54
        },
        {
          "turn": 2,
          "player": 2,
          "rf": 6,
          "yf": 5,
          "f": 5,
          "r": 2,
          "c": 1,
          "prod": 30,
          "evalRed": 823
        },
        {
          "turn": 3,
          "player": 1,
          "rf": 4,
          "yf": 5,
          "f": 4,
          "r": 1,
          "c": 4,
          "prod": 20,
          "evalRed": 1787
        },
        {
          "turn": 4,
          "player": 2,
          "rf": 4,
          "yf": 2,
          "f": 2,
          "r": 3,
          "c": 1,
          "prod": 8,
          "evalRed": 997
        },
        {
          "turn": 5,
          "player": 1,
          "rf": 8,
          "yf": 2,
          "f": 8,
          "r": 0,
          "c": 3,
          "prod": 16,
          "evalRed": 2601
        },
        {
          "turn": 6,
          "player": 2,
          "rf": 8,
          "yf": 1,
          "f": 1,
          "r": 3,
          "c": 3,
          "prod": 8,
          "evalRed": 4751
        }
      ],
      "whyBest": "Takes the prime [4,5] center hub with Red on composite 6 instead of 9. Gives Yellow more Turn 2 room (24 cells vs 18) — proving how critical factor order is even on the exact same square!",
      "redPlan": "Compare this with 54 (9×6): putting Red on 9 scores 75.0% vs 59.4% here because 9 starves Yellow much harder.",
      "yellowPlan": "Punish the looser factor 6 with 6×5=30 at [3,2] or 6×4=24 at [5,3]."
    },
    {
      "rank": 10,
      "id": "1_1x1_44",
      "name": "Dead-Center 1 Lock",
      "tier": "B",
      "f1": 1,
      "f2": 1,
      "r": 4,
      "c": 4,
      "prod": 1,
      "cellDensity": 16,
      "yelTurn2Mob": 22,
      "depth8Eval": 1453,
      "redWins": 9,
      "yelWins": 7,
      "draws": 0,
      "winBy4": 1,
      "winByTB": 15,
      "redScorePct": 56.3,
      "avgRed3": 2.19,
      "avgYel3": 1.69,
      "topCounters": [
        {
          "f": 8,
          "r": 3,
          "c": 3,
          "prod": 8,
          "yelEval": -1132,
          "redReply": {
            "f": 3,
            "r": 4,
            "c": 2,
            "prod": 24
          }
        },
        {
          "f": 8,
          "r": 3,
          "c": 1,
          "prod": 8,
          "yelEval": -1144,
          "redReply": {
            "f": 3,
            "r": 4,
            "c": 2,
            "prod": 24
          }
        },
        {
          "f": 3,
          "r": 2,
          "c": 2,
          "prod": 3,
          "yelEval": -1227,
          "redReply": {
            "f": 8,
            "r": 4,
            "c": 2,
            "prod": 24
          }
        }
      ],
      "mainline": [
        {
          "turn": 1,
          "player": 1,
          "rf": 1,
          "yf": 1,
          "f": 1,
          "r": 4,
          "c": 4,
          "prod": 1
        },
        {
          "turn": 2,
          "player": 2,
          "rf": 1,
          "yf": 8,
          "f": 8,
          "r": 3,
          "c": 3,
          "prod": 8,
          "evalRed": 1376
        },
        {
          "turn": 3,
          "player": 1,
          "rf": 5,
          "yf": 8,
          "f": 5,
          "r": 7,
          "c": 4,
          "prod": 40,
          "evalRed": 1376
        },
        {
          "turn": 4,
          "player": 2,
          "rf": 5,
          "yf": 4,
          "f": 4,
          "r": 1,
          "c": 4,
          "prod": 20,
          "evalRed": 773
        },
        {
          "turn": 5,
          "player": 1,
          "rf": 1,
          "yf": 4,
          "f": 1,
          "r": 4,
          "c": 3,
          "prod": 4,
          "evalRed": 3862
        },
        {
          "turn": 6,
          "player": 2,
          "rf": 1,
          "yf": 9,
          "f": 9,
          "r": 3,
          "c": 6,
          "prod": 9,
          "evalRed": 2567
        }
      ],
      "whyBest": "Claims dead-center [5,5] (16 lines) and pins Yellow on factor 1, forcing Yellow to move into single-digit products (2–9). Solid positional control, though low factor multiplicity on 1 limits direct combos.",
      "redPlan": "Use dead-center [5,5] as a universal pivot to complete horizontal, vertical, and diagonal 3-in-a-rows from every direction.",
      "yellowPlan": "Immediately seize [4,4] (1×8=8) adjacent to dead-center to contest both diagonals."
    },
    {
      "rank": 11,
      "id": "24_4x6_42",
      "name": "Classical 24 Hub (Red on 4)",
      "tier": "B",
      "f1": 4,
      "f2": 6,
      "r": 4,
      "c": 2,
      "prod": 24,
      "cellDensity": 13,
      "yelTurn2Mob": 22,
      "depth8Eval": 687,
      "redWins": 8,
      "yelWins": 7,
      "draws": 1,
      "winBy4": 2,
      "winByTB": 13,
      "redScorePct": 53.1,
      "avgRed3": 2.06,
      "avgYel3": 1.94,
      "topCounters": [
        {
          "f": 7,
          "r": 2,
          "c": 3,
          "prod": 28,
          "yelEval": -207,
          "redReply": {
            "f": 6,
            "r": 3,
            "c": 2,
            "prod": 42
          }
        },
        {
          "f": 3,
          "r": 6,
          "c": 5,
          "prod": 12,
          "yelEval": -687,
          "redReply": {
            "f": 5,
            "r": 3,
            "c": 0,
            "prod": 15
          }
        },
        {
          "f": 2,
          "r": 3,
          "c": 3,
          "prod": 8,
          "yelEval": -822,
          "redReply": {
            "f": 5,
            "r": 5,
            "c": 2,
            "prod": 10
          }
        }
      ],
      "mainline": [
        {
          "turn": 1,
          "player": 1,
          "rf": 4,
          "yf": 6,
          "f": 4,
          "r": 4,
          "c": 2,
          "prod": 24
        },
        {
          "turn": 2,
          "player": 2,
          "rf": 4,
          "yf": 3,
          "f": 3,
          "r": 6,
          "c": 5,
          "prod": 12,
          "evalRed": 666
        },
        {
          "turn": 3,
          "player": 1,
          "rf": 5,
          "yf": 3,
          "f": 5,
          "r": 3,
          "c": 0,
          "prod": 15,
          "evalRed": 821
        },
        {
          "turn": 4,
          "player": 2,
          "rf": 5,
          "yf": 5,
          "f": 5,
          "r": 5,
          "c": 3,
          "prod": 25,
          "evalRed": 39
        },
        {
          "turn": 5,
          "player": 1,
          "rf": 2,
          "yf": 5,
          "f": 2,
          "r": 5,
          "c": 2,
          "prod": 10,
          "evalRed": 1079
        },
        {
          "turn": 6,
          "player": 2,
          "rf": 2,
          "yf": 9,
          "f": 9,
          "r": 7,
          "c": 6,
          "prod": 18,
          "evalRed": 48
        }
      ],
      "whyBest": "The classic 24 hub at [5,3]. Still playable (53.1%) when Red stays on 4, because 4 lets Red pivot cleanly while keeping 24 as a central anchor — far stronger than leaving Red on 6 or 8 (37.5%).",
      "redPlan": "Anchor [5,3] and build right into [5,4] (4) and up into [4,3] (42). Always prefer 4×6 over 6×4 or 8×3.",
      "yellowPlan": "Counter with 4×7=28 at [3,4] to lock Red onto prime 7 while seizing upper-center territory."
    },
    {
      "rank": 12,
      "id": "35_5x7_45",
      "name": "Prime-5 Lock on 35",
      "tier": "C",
      "f1": 5,
      "f2": 7,
      "r": 4,
      "c": 5,
      "prod": 35,
      "cellDensity": 16,
      "yelTurn2Mob": 14,
      "depth8Eval": 893,
      "redWins": 4,
      "yelWins": 10,
      "draws": 2,
      "winBy4": 1,
      "winByTB": 13,
      "redScorePct": 31.3,
      "avgRed3": 1.75,
      "avgYel3": 2.44,
      "topCounters": [
        {
          "f": 8,
          "r": 6,
          "c": 1,
          "prod": 40,
          "yelEval": -524,
          "redReply": {
            "f": 7,
            "r": 1,
            "c": 3,
            "prod": 56
          }
        },
        {
          "f": 8,
          "r": 7,
          "c": 4,
          "prod": 40,
          "yelEval": -532,
          "redReply": {
            "f": 3,
            "r": 2,
            "c": 5,
            "prod": 24
          }
        },
        {
          "f": 5,
          "r": 5,
          "c": 3,
          "prod": 25,
          "yelEval": -893,
          "redReply": {
            "f": 1,
            "r": 4,
            "c": 6,
            "prod": 5
          }
        }
      ],
      "mainline": [
        {
          "turn": 1,
          "player": 1,
          "rf": 5,
          "yf": 7,
          "f": 5,
          "r": 4,
          "c": 5,
          "prod": 35
        },
        {
          "turn": 2,
          "player": 2,
          "rf": 5,
          "yf": 5,
          "f": 5,
          "r": 5,
          "c": 3,
          "prod": 25,
          "evalRed": 893
        },
        {
          "turn": 3,
          "player": 1,
          "rf": 1,
          "yf": 5,
          "f": 1,
          "r": 4,
          "c": 6,
          "prod": 5,
          "evalRed": 893
        },
        {
          "turn": 4,
          "player": 2,
          "rf": 1,
          "yf": 1,
          "f": 1,
          "r": 4,
          "c": 4,
          "prod": 1,
          "evalRed": -577
        },
        {
          "turn": 5,
          "player": 1,
          "rf": 9,
          "yf": 1,
          "f": 9,
          "r": 3,
          "c": 6,
          "prod": 9,
          "evalRed": 1033
        },
        {
          "turn": 6,
          "player": 2,
          "rf": 9,
          "yf": 8,
          "f": 8,
          "r": 6,
          "c": 6,
          "prod": 72,
          "evalRed": -785
        }
      ],
      "whyBest": "Famous beginner/old-bot favorite — BUSTED in deep UNESA 2026 self-play (only 31.3% Red!). While 5 limits Yellow to 14 squares, Yellow's counter-play (5×8=40, 5×5=25) lets Yellow seize Turn-20 last-move parity while Red's 35 is easily boxed off.",
      "redPlan": "Avoid opening with 35 against strong players. If you want a Prime-5 lock, play 25 (5×5 @ [6,4], 81.3%) or 10 (5×2 @ [6,3], 75.0%) instead.",
      "yellowPlan": "Refute 35 (5×7) cleanly with 5×8=40 at [7,2] or 5×5=25 at [6,4] — Yellow dominates the Turn-20 3-in-a-row race!"
    }
  ],
  "guide": [
    {
      "number": "01",
      "title": "Factor Order Matters More Than the Number",
      "takeaway": "On Turn 1, Red stays on Factor 1 while Yellow must move off Factor 2. That single asymmetry decides the opening.",
      "body": "Compare 54 played as 9×6 (75.0% Red win rate, +1463 eval) vs 6×9 (59.4% Red, +489 eval) — the exact same square [4,5], yet a +15.6% swing! Why? Leaving your pawn on a sparse factor (5, 7, 9, or 1) cuts the opponent's Turn 2 legal board down to 14–18 squares, whereas leaving your pawn on 6 gives them 24–25 squares to counter-attack.",
      "ruleOfThumb": "When choosing between two factorizations of a cell (like 42 = 7×6 vs 6×7, or 54 = 9×6 vs 6×9), leave YOUR pawn on the scarcer factor (7, 5, or 9) whenever you want to clamp the opponent."
    },
    {
      "number": "02",
      "title": "Think in Two Steps: What You Claim AND What You Hand Over",
      "takeaway": "Every move you make sets the opponent's fixed multiplier on the very next turn.",
      "body": "Beginners only ask \"Which square helps my line?\" Apex always asks a second question first: \"If I leave my pawn on factor F, which squares can my opponent multiply to?\" This unlocks Factor-Disconnect Defense: if your opponent threatens a 4-in-a-row on 54 (only 6×9) or 49 (only 7×7), you do NOT need to occupy that square — shifting your pawn to 5 or 4 makes 54 and 49 mathematically unreachable, letting you ignore their threat and attack elsewhere.",
      "ruleOfThumb": "Before clicking a factor F, scan your opponent's 3-in-a-row gaps. If any gap value is divisible by F (with quotient 1–9 ≠ opponent's current pawn), that factor loses on the spot."
    },
    {
      "number": "03",
      "title": "UNESA 2026 Reality: 86% of Top Games End on Turn 20 Tiebreak",
      "takeaway": "In 320 Apex-vs-Apex UNESA matches, 86% were decided by Round 10 (Turn 20) 3-in-a-row count — not 4-in-a-row.",
      "body": "Against a strong defender, isolated straight lines toward 4-in-a-row get blocked easily. Apex treats 4-in-a-row threats as tactical leverage to force the opponent onto useless edge squares while building tight central triangles and intersecting hubs (+, T, V, X). One vertex shared by a horizontal and vertical 3-in-a-row scores TWO points on Turn 20 for the cost of a single marker — just like the UNESA 2026 official demo finish (2–1).",
      "ruleOfThumb": "By Round 6 (Turn 12), start counting exact consecutive 3-in-a-rows and unblocked 2-of-3 pairs. Remember Yellow gets the final move on Turn 20 — as Red, aim to enter Turn 19 at least +1 ahead or holding an unblockable double-3."
    },
    {
      "number": "04",
      "title": "Why Central Clusters Beat Spread-Out Marks (The 4×1 Discovery)",
      "takeaway": "The #1 opening (4 = 4×1 at [5,4], 93.8%) wins because of geometry, not factor locking.",
      "body": "Cells in the 3×3 inner core (rows 4–6, cols 4–6) intersect up to 16 winning 4-lines — over 5× more than a corner cell (3 lines). When Red claims [5,4] and clusters into [4,3] and [4,4] by Turn 5, every single adjacent move simultaneously threatens multiple 3-in-a-rows and 4-in-a-row diagonals. Your opponent cannot block all four axes at once.",
      "ruleOfThumb": "Place your first 3–4 markers inside the inner 5×5 box (rows 3–7, cols 3–7) and connect them diagonally + orthogonally into compact L-shapes and triangles."
    },
    {
      "number": "05",
      "title": "Build Composite + Prime Forks (Omni-Factor Coverage)",
      "takeaway": "A single-factor threat is easy to disconnect. Two threats with uncorrelated factors are checkmate.",
      "body": "If you have a 3-in-a-row missing 49 (factor 7 only), your opponent simply avoids 7 and ignores it forever. If you have TWO 3-in-a-row gaps — one composite like 24 (factors 3, 4, 6, 8) and one prime like 35 (factors 5, 7) — their factor union covers {3, 4, 5, 6, 7, 8}. Almost no matter where your opponent shifts their pawn, at least one winning cell stays live!",
      "ruleOfThumb": "When building two threats at once, look at the gap numbers: pair an even/composite gap (12, 18, 24, 36) with a prime-5 or prime-7 gap (15, 21, 28, 35, 42)."
    },
    {
      "number": "06",
      "title": "Know When to Hold Your Pawn (Strategic Standstill)",
      "takeaway": "Burning +2 penalty weight and 1 marker is terrible normally — unless every legal move loses.",
      "body": "Under UNESA 2026 rules, not moving your pawn costs +2 penalty weight and 1 unused marker, leaving your factor pawn frozen where it sits. You can only ever do this ONCE per match (a second violation hits weight 4 ≥ 3 = immediate loss). Apex reserves standstill strictly as an emergency parachute when every factor shift hands the opponent a forced 4-in-a-row, while keeping the current factor freezes them out.",
      "ruleOfThumb": "Never spend your one standstill lightly — keep 0 warnings so the threat of a survival pass stays in your pocket for an emergency fork."
    }
  ]
};
