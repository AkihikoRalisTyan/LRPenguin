/**
 * LRPenguin: Buku Pembukaan & Panduan Strategi (320 Laga Uji Tanding Apex v2)
 */
window.LRPOpeningBook = {
  "meta": {
    "totalMatches": 320,
    "openingsTested": 20,
    "engine": "Mesin Apex v2",
    "rules": "Aturan UNESA 2026 (7 mnt + 3 mnt = Giliran 20)",
    "tiebreakPct": 85
  },
  "openings": [
    {
      "rank": 1,
      "id": "4_4x1_43",
      "name": "Gambit Tengah 4 (Merah di 4)",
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
      "whyBest": "Kotak [5,4] punya 16 jalur menang, jumlah maksimal di seluruh papan. Sekelilingnya berisi kotak bernilai strategis tinggi seperti 24, 8, 54, 1, 25, 10, dan 14. Kuning yang ditaruh di faktor 1 terpaksa bergeser keluar, sedangkan Merah tetap di 4 dan cepat menyusun segitiga rapat [4,3], [4,4], [5,4] pada Giliran 5. Rata-rata Merah mencetak 2,38 deret tiga berbanding 0,88 milik Kuning.",
      "redPlan": "Kumpulkan pion sejak awal di baris 4 sampai 6 dan kolom 3 sampai 5 (42, 8, 54, 14). Pakai ancaman deret empat untuk memaksa Kuning membuang giliran, lalu kunci dua atau tiga deret tiga sebelum Giliran 20.",
      "yellowPlan": "Rebut kolom 4 atau baris 3 pada Giliran 2 lewat 4×7 = 28 di [3,4] atau 4×9 = 36 di [8,6]. Jika kamu lari ke pinggir papan, segitiga tengah Merah langsung jadi."
    },
    {
      "rank": 2,
      "id": "42_7x6_56",
      "name": "Kunci Prima 7 di 42 (Kanan Bawah)",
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
      "whyBest": "Merah berdiri di faktor prima 7 sehingga pilihan Kuning pada Giliran 2 menyusut menjadi 16 kotak saja. Kotak [6,7] juga memegang poros kanan bawah yang berdekatan dengan 5, 72, 35, 63, 12, dan 28. Di jalur utama, Merah sudah mengamankan satu deret tiga tegak ([5,7], [6,7], [7,7]) pada Giliran 5.",
      "redPlan": "Jika Kuning membalas lewat faktor 5 (35 di [5,6]), langsung tekan dengan 1×5 = 5 di [5,7]. Langkah itu menyambung jalur tegak sekaligus menjebak Kuning di faktor 1.",
      "yellowPlan": "Balas di pusat lewat 7×4 = 28 di [3,4] atau 7×5 = 35 di [5,6] supaya Merah gagal menumpuk kolom 7 dengan bebas."
    },
    {
      "rank": 3,
      "id": "25_5x5_53",
      "name": "Kunci Kuadrat Prima 5 di 25",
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
      "whyBest": "Menumpuk kedua pion di faktor 5 mengambil kotak [6,4] yang dilalui 16 jalur menang. Kuning tinggal punya 15 pilihan sah pada Giliran 2 karena dilarang bertahan di 5. Posisi ini menguasai persimpangan tengah bawah di sekitar 4, 1, 10, 14, 2, 27, dan 40.",
      "redPlan": "Saat Kuning bergeser ke 2 (10 di [6,3]), rebut 3×2 = 6 di [7,3] lalu 2×7 = 14 di [6,5] untuk mengurung posisi Kuning dan menguasai diagonal bawah.",
      "yellowPlan": "Ambil 5×2 = 10 di [6,3] tepat di samping 25 milik Merah agar pengembangan mendatar baris 6 langsung terpotong."
    },
    {
      "rank": 4,
      "id": "54_9x6_34",
      "name": "Jepitan Faktor 9 di 54",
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
      "whyBest": "Pembukaan ini meraih nilai evaluasi kedalaman 8 tertinggi (+1463) dan rasio menang deret empat paling tajam di turnamen (7 dari 16 laga tuntas lewat deret empat). Menaruh Merah di faktor 9 membatasi Kuning pada 18 kotak jarang, sementara [4,5] tepat di atas titik tengah 1.",
      "redPlan": "Sambungkan mendatar ke [4,4] (angka 8) pada Giliran 3 memakai faktor 1, sehingga Kuning ikut terjepit di kelipatan 1. Rata-rata Merah menghasilkan 3,00 deret tiga di laga ini.",
      "yellowPlan": "Tahan sayap kiri dengan 9×2 = 18 di [5,2] atau 9×8 = 72 di [7,7]. Waspadai baris 4 dan diagonal tengah sejak Giliran 5."
    },
    {
      "rank": 5,
      "id": "10_5x2_52",
      "name": "Poros Prima 5 di 10",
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
      "whyBest": "Kombinasi 5×2 memberi tekanan gerak paling sempit di papan: Kuning hanya punya 14 kotak terbuka pada Giliran 2. Kotak [6,3] terhubung langsung ke 24, 4, 25, 6, dan 48.",
      "redPlan": "Saat Kuning masuk ke 5×5 = 25 di [6,4], alihkan ke 8×5 = 40 di [8,5] dan 6×3 = 18 di [5,2] untuk memegang sisi kiri bawah dan diagonal pusat.",
      "yellowPlan": "Segera ambil 5×5 = 25 di [6,4] supaya Merah gagal menguasai seluruh jalur baris 6."
    },
    {
      "rank": 6,
      "id": "42_6x7_32",
      "name": "Balikan 42 (Merah di 6)",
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
      "whyBest": "Mengambil poros kiri atas [4,3] dengan Merah di faktor komposit 6. Merah punya banyak pilihan lanjutan, walau Kuning ikut diberi 25 kotak terbuka sehingga posisinya lebih tajam dibandingkan versi 7×6.",
      "redPlan": "Arahkan tekanan tegak dan diagonal dari [4,3] menuju 24 ([5,3]), 10 ([6,3]), dan 8 ([4,4]).",
      "yellowPlan": "Langsung rebut [4,5] (6×9 = 54) pada Giliran 2 untuk mengambil kotak tengah paling kuat sebelum Merah."
    },
    {
      "rank": 7,
      "id": "42_7x6_32",
      "name": "Kunci Prima 7 di 42 (Kiri Atas)",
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
      "whyBest": "Versi kiri atas dari Kunci Prima 7 di [4,3]. Ruang gerak Kuning turun menjadi 16 kotak dengan evaluasi taktis kedalaman 8 sebesar +1361.",
      "redPlan": "Batasi akses Kuning ke kelipatan 7 di tengah, lalu lanjut masuk ke [5,3] (24) atau [4,4] (8) begitu Kuning bergeser ke faktor genap.",
      "yellowPlan": "Balas tegas lewat 7×7 = 49 di [2,6] atau 7×9 = 63 di [6,6] untuk memutus diagonal tengah Merah."
    },
    {
      "rank": 8,
      "id": "63_7x9_55",
      "name": "Kunci Prima 7 di 63",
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
      "whyBest": "Menancap di inti kanan bawah [6,6] yang menempel langsung dengan 1, 35, 14, 42, 27, 12, dan 72. Faktor 7 membatasi balasan Kuning hanya 16 kotak.",
      "redPlan": "Pasangkan [6,6] dengan [5,6] (35) atau [6,5] (14), lalu bentuk kelompok deret tiga bersilang di baris 5 sampai 7.",
      "yellowPlan": "Mainkan 7×5 = 35 di [5,6] tepat di atas 63 milik Merah agar kolom 6 tertahan dan diagonal tengah pindah ke tangan Kuning."
    },
    {
      "rank": 9,
      "id": "54_6x9_34",
      "name": "Poros Komposit 6 di 54",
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
      "whyBest": "Menempati kotak tengah [4,5], tetapi Merah berdiri di faktor 6 sehingga Kuning mendapat 24 pilihan bebas (dibanding 18 kotak saat Merah di 9). Selisih skornya (59,4% vs 75,0%) memperlihatkan besarnya pengaruh urutan faktor di kotak yang sama.",
      "redPlan": "Bila ingin menguasai [4,5], pilih urutan 9×6 agar ruang gerak Kuning lebih sempit sejak Giliran 2.",
      "yellowPlan": "Manfaatkan longgarnya faktor 6 dengan 6×5 = 30 di [3,2] atau 6×4 = 24 di [5,3]."
    },
    {
      "rank": 10,
      "id": "1_1x1_44",
      "name": "Kunci Titik Tengah 1",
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
      "whyBest": "Mengambil tepat titik tengah [5,5] (16 jalur) sambil memaksa Kuning bergerak di kelipatan 1 (angka 2 sampai 9). Kontrol wilayahnya stabil, walau angka 1 hanya punya satu pasangan faktor.",
      "redPlan": "Pakai [5,5] sebagai sumbu utama untuk merangkai deret tiga dari arah mendatar, tegak, dan dua diagonal.",
      "yellowPlan": "Langsung klaim [4,4] (1×8 = 8) di sebelah titik tengah untuk memotong kedua diagonal Merah."
    },
    {
      "rank": 11,
      "id": "24_4x6_42",
      "name": "Poros Klasik 24 (Merah di 4)",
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
      "whyBest": "Pembukaan klasik di [5,3] yang masih seimbang (53,1%) bila Merah berdiri di 4. Menaruh Merah di 6 atau 8 hanya menghasilkan 37,5% karena Kuning lebih leluasa merebut tengah.",
      "redPlan": "Jadikan [5,3] jangkar untuk merambat ke kanan [5,4] (4) dan ke atas [4,3] (42). Selalu dahulukan 4×6 ketimbang 6×4 atau 8×3.",
      "yellowPlan": "Balas dengan 4×7 = 28 di [3,4] untuk mengembalikan kunci faktor prima 7 ke arah Merah."
    },
    {
      "rank": 12,
      "id": "35_5x7_45",
      "name": "Kunci Prima 5 di 35",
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
      "whyBest": "Pembukaan populer ini justru tumbang di uji tanding dalam (hanya 31,3% untuk Merah). Meski faktor 5 menahan Kuning di 14 kotak, balasan Kuning lewat 5×8 = 40 atau 5×5 = 25 membuat Kuning mengontrol paritas langkah terakhir di Giliran 20 sementara kotak 35 mudah terisolasi.",
      "redPlan": "Hindari membuka dengan 35 saat melawan pemain kuat. Bila menyukai kunci faktor 5, pilih 25 (5×5 di [6,4], 81,3%) atau 10 (5×2 di [6,3], 75,0%).",
      "yellowPlan": "Hukum 35 (5×7) dengan 5×8 = 40 di [7,2] atau 5×5 = 25 di [6,4]. Kuning unggul jauh di perebutan deret tiga Giliran 20."
    }
  ],
  "guide": [
    {
      "number": "01",
      "title": "Urutan faktor mengubah hasil pembukaan",
      "takeaway": "Pada Giliran 1, pion Merah diam di faktor pertama sementara Kuning wajib keluar dari faktor kedua.",
      "body": "Lihat bedanya membuka di kotak [4,5] angka 54 lewat 9×6 (menang 75,0%, evaluasi +1463) dibanding 6×9 (menang 59,4%, evaluasi +489). Kotaknya sama persis, tetapi skornya terpaut 15,6%. Menaruh pionmu di faktor yang kelipatannya sedikit (5, 7, 9, atau 1) memangkas pilihan Kuning pada Giliran 2 menjadi 14 sampai 18 kotak. Menaruh pion di 6 memberi lawan 24 sampai 25 kotak untuk menyerang balik.",
      "ruleOfThumb": "Saat satu kotak punya dua pasangan faktor (seperti 42 = 7×6 vs 6×7, atau 54 = 9×6 vs 6×9), simpan pionmu di angka yang lebih jarang (7, 5, atau 9) bila kamu ingin mengunci lawan."
    },
    {
      "number": "02",
      "title": "Hitung kotak yang kamu ambil dan faktor yang kamu beri",
      "takeaway": "Setiap kali kamu menggeser pion, angka itu menjadi pengali tetap milik lawan pada giliran berikutnya.",
      "body": "Sebelum menekan faktor F, cek dulu celah deret tiga milik lawan. Jika lawan mengancam menang di angka 54 (hanya 6×9) atau 49 (hanya 7×7), kamu bisa memindah pionmu ke 5 atau 4. Kedua angka ancaman itu mustahil dibentuk dari perkalian 5 atau 4. Dengan memutus jalur perkaliannya, kamu bebas menyerang di sektor lain tanpa membuang satu pion hanya untuk menutup kotak tersebut.",
      "ruleOfThumb": "Coret setiap faktor F yang habis membagi kotak menang lawan (dengan hasil bagi 1 sampai 9 yang berbeda dari pion lawan saat ini). Faktor seperti itu langsung kalah dalam satu giliran."
    },
    {
      "number": "03",
      "title": "Di level tinggi UNESA 2026, 86% laga berakhir lewat Giliran 20",
      "takeaway": "Dari 320 laga uji tanding Apex, 86% pemenang ditentukan hitungan deret tiga pada Babak 10.",
      "body": "Pemain kuat akan mematahkan jalur lurus empat yang berdiri sendiri. Apex memakai ancaman deret empat untuk menekan lawan ke pinggir papan sambil membangun kelompok persimpangan (+, T, V, X) di tengah. Satu pion yang menjadi titik temu jalur mendatar dan tegak bernilai dua deret tiga saat hitungan akhir, persis seperti penutup 2 lawan 1 di video demonstrasi UNESA 2026.",
      "ruleOfThumb": "Mulai Babak 6 (Giliran 12), hitung terus jumlah deret tiga beruntun dan pasangan dua pion yang masih terbuka. Kuning mendapat langkah terakhir pada Giliran 20, jadi Merah perlu masuk Giliran 19 dalam posisi unggul minimal satu deret tiga."
    },
    {
      "number": "04",
      "title": "Kelompok rapat di pusat menang atas pion yang menyebar",
      "takeaway": "Gambit Tengah 4 (4×1 di [5,4], 93,8%) mendominasi karena kepadatan garis papan.",
      "body": "Kotak di area inti 3×3 (baris 4 sampai 6, kolom 4 sampai 6) dilalui hingga 16 garis deret empat, lima kali lipat dibanding sudut papan yang cuma punya 3 garis. Saat Merah mengambil [5,4] lalu menyambung ke [4,3] dan [4,4] pada Giliran 5, setiap kotak tetangganya membuka ancaman mendatar, tegak, dan diagonal secara bersamaan.",
      "ruleOfThumb": "Taruh 3 sampai 4 pion pertamamu di dalam kotak 5×5 tengah (baris 3 sampai 7, kolom 3 sampai 7) dalam bentuk huruf L atau segitiga rapat."
    },
    {
      "number": "05",
      "title": "Gabungkan celah komposit dan prima untuk garpu tak terhentikan",
      "takeaway": "Dua ancaman dengan faktor yang saling lepas menutup hampir seluruh papan faktor lawan.",
      "body": "Jika satu-satunya ancaman menangmu berada di angka 49 (hanya faktor 7), lawan tinggal menghindari angka 7 terus-menerus. Bandingkan bila kamu punya dua celah menang sekaligus: satu angka komposit seperti 24 (faktor 3, 4, 6, 8) dan satu angka prima seperti 35 (faktor 5, 7). Gabungan keduanya mencakup faktor 3, 4, 5, 6, 7, dan 8. Ke mana pun lawan kabur, salah satu jalur menangmu tetap hidup.",
      "ruleOfThumb": "Saat menyusun garpu dua arah, pasangkan celah genap/komposit (12, 18, 24, 36) dengan celah kelipatan 5 atau 7 (15, 21, 28, 35, 42)."
    },
    {
      "number": "06",
      "title": "Simpan hak diam di tempat untuk kondisi darurat",
      "takeaway": "Menahan pion memakan 2 bobot pelanggaran dan 1 pion, jadi kamu hanya boleh memakainya sekali per laga.",
      "body": "Dalam aturan UNESA 2026, tidak menggeser pion membuat pengawas memberi bobot pelanggaran 2 dan mengambil 1 pion belum terpakai, sedangkan posisi faktor tetap diam. Pelanggaran kedua langsung membawa bobot ke 3 atau lebih dan dinyatakan kalah. Apex hanya menahan pion bila semua pilihan geser kalah paksa oleh deret empat lawan, sementara diam di posisi sekarang menutup akses perkalian mereka.",
      "ruleOfThumb": "Jaga bobot pelanggaran tetap 0 sepanjang pertandingan agar kamu masih memegang satu kartu darurat saat terjebak garpu."
    }
  ]
};
