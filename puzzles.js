/**
 * LRPenguin: Puzzle Taktis Terverifikasi Mesin Apex v2
 * Setiap puzzle punya satu langkah pemenang atau penyelamat tunggal.
 */
window.LRPPuzzles = [
  {
    id: 'p1',
    title: 'Penutup Diagonal',
    category: 'Menang 1 Langkah',
    player: 1,
    redFactor: 3,
    yellowFactor: 7,
    turnCount: 9,
    redMarksLeft: 12,
    yellowMarksLeft: 12,
    prompt: 'Giliran Merah. Cari langkah yang langsung membentuk deret empat.',
    hint: 'Ikuti garis diagonal tengah yang melewati 28, 54, dan 35.',
    explanation: 'Merah menggeser pion ke faktor 6 untuk mendapat 6×7 = 42 di kotak [6,7]. Garis diagonal empat langsung selesai.',
    red: [[2, 3], [3, 4], [4, 5], [4, 2]],
    yel: [[3, 2], [5, 3], [2, 5], [6, 4]],
    solution: { f: 6, r: 5, c: 6, prod: 42 }
  },
  {
    id: 'p2',
    title: 'Celah Deret Putus',
    category: 'Menang 1 Langkah',
    player: 1,
    redFactor: 2,
    yellowFactor: 6,
    turnCount: 9,
    redMarksLeft: 12,
    yellowMarksLeft: 12,
    prompt: 'Giliran Merah. Temukan celah kosong yang menyelesaikan deret empat.',
    hint: 'Periksa baris 5. Ada tiga pion Merah yang terpisah satu kotak kosong.',
    explanation: 'Merah bergeser dari 2 ke 4 (4×6 = 24) untuk mengisi kotak [5,3] dan melengkapi empat deret mendatar di baris 5.',
    red: [[4, 0], [4, 1], [4, 3], [2, 5]],
    yel: [[1, 2], [3, 3], [5, 4], [6, 5]],
    solution: { f: 4, r: 4, c: 2, prod: 24 }
  },
  {
    id: 'p3',
    title: 'Putus Jalur Faktor Prima',
    category: 'Satu-Satunya Pertahanan',
    player: 2,
    redFactor: 7,
    yellowFactor: 3,
    turnCount: 10,
    redMarksLeft: 11,
    yellowMarksLeft: 12,
    prompt: 'Merah mengancam menang lewat dua kotak sekaligus di baris 4: angka 8 ([4,2]) dan 54 ([4,5]). Cari satu-satunya langkah Kuning agar selamat.',
    hint: 'Kamu tidak bisa menutup dua kotak sekaligus. Geser pion Kuning ke faktor prima yang tidak bisa dikalikan menjadi 8 atau 54.',
    explanation: 'Kuning bergeser ke 5 (5×7 = 35 di [6,1]). Merah dipaksa bermain di kelipatan 5, jadi angka 8 dan 54 sama sekali mustahil dijangkau pada giliran berikutnya.',
    red: [[3, 0], [3, 2], [3, 3], [3, 5], [5, 3]],
    yel: [[1, 4], [2, 4], [2, 6], [4, 5]],
    solution: { f: 5, r: 5, c: 0, prod: 35 }
  },
  {
    id: 'p4',
    title: 'Persimpangan Plus Giliran 20',
    category: 'Tiebreak UNESA',
    player: 2,
    redFactor: 5,
    yellowFactor: 3,
    turnCount: 20,
    redMarksLeft: 7,
    yellowMarksLeft: 7,
    prompt: 'Langkah terakhir waktu tambahan (Giliran 20). Kuning tertinggal 0 lawan 1 dalam hitungan deret tiga. Taruh satu pion agar menang 2 lawan 1.',
    hint: 'Satu kotak tengah menyambung pasangan mendatar dan tegak sekaligus.',
    explanation: 'Kuning pindah ke 7 (5×7 = 35) di [5,6]. Kotak ini membentuk persimpangan plus yang dihitung sebagai dua deret tiga terpisah, membalik skor menjadi 2 lawan 1.',
    red: [[0, 0], [0, 1], [0, 2], [5, 3], [2, 1], [6, 1], [7, 2], [8, 6], [3, 0]],
    yel: [[4, 4], [4, 6], [3, 5], [5, 5], [1, 7], [7, 7], [6, 0], [2, 8], [8, 1]],
    solution: { f: 7, r: 4, c: 5, prod: 35 }
  },
  {
    id: 'p5',
    title: 'Pola V Final UNESA',
    category: 'Tiebreak UNESA',
    player: 2,
    redFactor: 3,
    yellowFactor: 5,
    turnCount: 20,
    redMarksLeft: 7,
    yellowMarksLeft: 7,
    prompt: 'Langkah terakhir Giliran 20. Merah unggul 1 lawan 0. Cari satu titik temu yang mencetak dua deret tiga sekaligus.',
    hint: 'Cari titik puncak yang menyambung kolom 5 dengan diagonal kiri bawah.',
    explanation: 'Kuning pindah ke 9 (3×9 = 27) di [7,5]. Satu pion ini mencetak deret tiga tegak dan deret tiga diagonal sekaligus untuk menang 2 lawan 1.',
    red: [[0, 3], [0, 4], [0, 5], [2, 2], [3, 1], [4, 7], [5, 8], [1, 6], [6, 7]],
    yel: [[7, 4], [8, 4], [7, 3], [8, 2], [1, 1], [2, 7], [3, 8], [5, 0], [4, 0]],
    solution: { f: 9, r: 6, c: 4, prod: 27 }
  },
  {
    id: 'p6',
    title: 'Garpu Angka 8 Tengah',
    category: 'Menang 2 Langkah',
    player: 2,
    redFactor: 4,
    yellowFactor: 4,
    turnCount: 12,
    redMarksLeft: 10,
    yellowMarksLeft: 11,
    prompt: 'Giliran Kuning. Temukan satu langkah paksa yang menjamin deret empat pada giliran berikutnya.',
    hint: 'Sambungkan pion di baris 4 memakai faktor 2 sambil mempersempit balasan Merah.',
    explanation: 'Kuning memainkan 2×4 = 8 di [4,4]. Langkah ini membuka ancaman dua arah yang mustahil ditutup Merah dalam satu giliran.',
    red: [[0, 7], [1, 2], [1, 6], [3, 8], [5, 5], [6, 5]],
    yel: [[1, 0], [3, 2], [3, 4], [4, 3], [7, 5]],
    solution: { f: 2, r: 3, c: 3, prod: 8 }
  },
  {
    id: 'p7',
    title: 'Jepitan Faktor 7',
    category: 'Menang 2 Langkah',
    player: 1,
    redFactor: 6,
    yellowFactor: 3,
    turnCount: 13,
    redMarksLeft: 10,
    yellowMarksLeft: 10,
    prompt: 'Giliran Merah. Cari langkah tunggal yang mengunci Kuning dan memaksa menang di giliran selanjutnya.',
    hint: 'Pindah ke faktor prima 7 untuk membangun kelompok di kolom 6 dan 7 sambil membatasi gerak Kuning.',
    explanation: 'Merah memainkan 7×3 = 21 di [4,6]. Kuning terkunci di kelipatan 7 dan tidak punya jalan keluar dari garpu deret empat Merah.',
    red: [[2, 5], [2, 6], [3, 6], [4, 6], [4, 7], [6, 8]],
    yel: [[4, 1], [5, 2], [6, 3], [6, 5], [7, 6], [8, 5]],
    solution: { f: 7, r: 3, c: 5, prod: 21 }
  },
  {
    id: 'p8',
    title: 'Serangan Sayap Atas',
    category: 'Menang 2 Langkah',
    player: 1,
    redFactor: 9,
    yellowFactor: 6,
    turnCount: 13,
    redMarksLeft: 10,
    yellowMarksLeft: 10,
    prompt: 'Giliran Merah. Temukan satu-satunya langkah yang memaksa kemenangan dalam 2 giliran.',
    hint: 'Pakai faktor prima 5 untuk memanjangkan baris 3 dan menyilangkan jalur menang.',
    explanation: 'Merah pindah dari 9 ke 5 (5×6 = 30) di [3,8]. Garpu di baris 3 dan kolom 7/8 langsung mematikan ruang balas Kuning yang kini terjebak di kelipatan 5.',
    red: [[0, 6], [0, 8], [2, 5], [2, 6], [3, 6], [4, 5]],
    yel: [[0, 4], [1, 3], [1, 4], [5, 1], [6, 2], [8, 7]],
    solution: { f: 5, r: 2, c: 7, prod: 30 }
  }
];

/**
 * Skenario Sparring Turnamen UNESA 2026:
 * 1) Latihan Bertahan sebagai Pemain 2 (Kuning) melawan pembukaan populer Merah.
 * 2) Latihan Endgame Giliran 15-16 (5 langkah terakhir menuju tiebreak Giliran 20).
 */
window.LRPScenarios = {
  yellowDefenseOpenings: [
    { id: 'yd1', label: '35 (5×7) di [5,6]', desc: 'Pembukaan klasik paling sering dipakai lawan', f1: 5, f2: 7, r: 4, c: 5 },
    { id: 'yd2', label: '4 (4×1) di [5,4]', desc: 'Pembukaan peringkat 1 uji tanding Apex (93,8%)', f1: 4, f2: 1, r: 4, c: 3 },
    { id: 'yd3', label: '42 (7×6) di [6,7]', desc: 'Kunci faktor prima 7 di sayap kanan tengah', f1: 7, f2: 6, r: 5, c: 6 },
    { id: 'yd4', label: '54 (9×6) di [4,5]', desc: 'Evaluasi awal tertinggi dengan ancaman 4 cepat', f1: 9, f2: 6, r: 3, c: 4 },
    { id: 'yd5', label: '25 (5×5) di [6,4]', desc: 'Tumpuk faktor 5 untuk mengontrol tengah', f1: 5, f2: 5, r: 5, c: 3 },
    { id: 'yd6', label: '24 (6×4) di [5,3]', desc: 'Poros komposit padat di baris 5', f1: 6, f2: 4, r: 4, c: 2 },
    { id: 'yd7', label: '10 (5×2) di [6,3]', desc: 'Mempersempit gerak Kuning ke 14 kotak', f1: 5, f2: 2, r: 5, c: 2 },
    { id: 'yd8', label: '18 (6×3) di [5,2]', desc: 'Pembukaan fleksibel dengan banyak duplikat', f1: 6, f2: 3, r: 4, c: 1 }
  ],
  endgames: [
    {
      id: 'eg1',
      title: 'Kejar Tiebreak sebagai Kuning',
      desc: 'Giliran 16. Kamu (Kuning) tertinggal 1 lawan 2 deret tiga, tetapi memegang langkah terakhir Giliran 20.',
      humanColor: 'yellow',
      turnCount: 16,
      redFactor: 8,
      yellowFactor: 1,
      red: [[0, 6], [3, 6], [3, 7], [3, 8], [4, 5], [4, 6], [4, 7], [8, 1]],
      yel: [[4, 4], [5, 3], [5, 4], [5, 7], [6, 3], [6, 6], [7, 2]]
    },
    {
      id: 'eg2',
      title: 'Jaga Keunggulan Merah',
      desc: 'Giliran 15. Kamu (Merah) unggul 1 lawan 0 deret tiga. Bangun persimpangan baru sebelum Kuning menyusul di Giliran 20.',
      humanColor: 'red',
      turnCount: 15,
      redFactor: 9,
      yellowFactor: 9,
      red: [[0, 6], [1, 2], [3, 1], [3, 2], [4, 1], [4, 2], [4, 3]],
      yel: [[0, 3], [2, 3], [3, 3], [3, 4], [3, 6], [4, 8], [7, 2]]
    },
    {
      id: 'eg3',
      title: 'Persimpangan Tengah Kuning',
      desc: 'Giliran 16. Merah unggul 2 lawan 1, tetapi struktur Kuning di baris 4 sampai 7 siap membalik skor lewat pola V dan T.',
      humanColor: 'yellow',
      turnCount: 16,
      redFactor: 6,
      yellowFactor: 3,
      red: [[0, 6], [1, 2], [2, 5], [3, 4], [3, 6], [4, 3], [4, 7], [7, 2]],
      yel: [[3, 1], [3, 3], [4, 2], [5, 7], [6, 4], [6, 6], [7, 5]]
    },
    {
      id: 'eg4',
      title: 'Kunci Faktor Babak Akhir',
      desc: 'Giliran 15. Kamu (Merah) memimpin 1 lawan 0 dengan faktor 5 dan 6. Putus potensi deret tiga Kuning sambil tambah poin.',
      humanColor: 'red',
      turnCount: 15,
      redFactor: 5,
      yellowFactor: 6,
      red: [[3, 6], [3, 8], [4, 6], [5, 0], [5, 3], [5, 6], [6, 5]],
      yel: [[1, 4], [2, 1], [2, 4], [2, 6], [4, 5], [4, 7], [5, 4]]
    },
    {
      id: 'eg5',
      title: 'Skor Imbang 1-1 Menuju Giliran 20',
      desc: 'Giliran 16. Skor imbang 1 lawan 1 dengan papan penuh. Satu persimpangan bersih akan menentukan pemenang.',
      humanColor: 'yellow',
      turnCount: 16,
      redFactor: 9,
      yellowFactor: 7,
      red: [[1, 8], [2, 0], [2, 8], [3, 0], [4, 1], [4, 2], [4, 8], [5, 2]],
      yel: [[0, 4], [3, 4], [4, 3], [5, 6], [5, 7], [5, 8], [6, 6]]
    }
  ]
};
