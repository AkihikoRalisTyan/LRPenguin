/**
 * Akademi LRPenguin: 5 Bagian, 20 Bab, 40 Soal Latihan (Aturan UNESA 2026)
 * Bahasa sederhana, singkat, dan ramah untuk anak SD.
 */
window.LRPAcademy = {
  modules: [
    {
      id: 'mod_1',
      num: 1,
      title: 'Kenalan dengan Papan dan Angka',
      level: 'Dasar',
      eloRange: '800-1200',
      targetElo: 1100,
      desc: 'Belajar cara menggeser pion, mengenal area tengah papan, dan menghafal angka yang paling sering dipakai.'
    },
    {
      id: 'mod_2',
      num: 2,
      title: 'Cara Menyerang dan Bikin Jebakan',
      level: 'Menyerang',
      eloRange: '1200-1600',
      targetElo: 1400,
      desc: 'Bikin garis 3 berbaris yang keren, jebakan 2 jalan, dan bentuk huruf T supaya cepat menang!'
    },
    {
      id: 'mod_3',
      num: 3,
      title: 'Cara Bertahan dan Jaga Diri',
      level: 'Bertahan',
      eloRange: '1600-1800',
      targetElo: 1700,
      desc: 'Belajar memutus jalan lawan supaya lawan tidak bisa menang 4 berbaris, plus cara cek cepat dalam 7 detik.'
    },
    {
      id: 'mod_4',
      num: 4,
      title: 'Langkah Pertama yang Keren',
      level: 'Pembukaan',
      eloRange: '1800-2000',
      targetElo: 1900,
      desc: 'Pilih langkah awal terbaik saat main Merah, dan tahu cara membalas saat main Kuning.'
    },
    {
      id: 'mod_5',
      num: 5,
      title: 'Menang di Akhir Permainan',
      level: 'Siap Lomba',
      eloRange: '2100+',
      targetElo: 2200,
      desc: 'Pahami hitungan Giliran 20, taktik diam saat terdesak, dan lihat contoh seru dari laga Final UNESA!'
    }
  ],

  lessons: [
    // ═══════════════════════════════════════════════════════════════════════
    // BAGIAN 1: KENALAN DENGAN PAPAN DAN ANGKA
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: 'm1_l1',
      moduleId: 'mod_1',
      num: 1,
      title: 'Aturan Geser Pion dan Angka Patokan',
      readTime: '2 mnt',
      coreIdea: 'Di Rumah Perkalian, kamu tidak boleh memilih kotak sembarangan. Setelah giliran 1, pion lawan DIAM jadi patokan, lalu kamu geser pionmu sendiri ke angka baru (1 sampai 9).',
      keyPoints: [
        'Pion lawan = angka patokan. Kotak yang kamu isi harus hasil perkalian dengan angka patokan itu.',
        'Pionmu sendiri wajib pindah ke angka lain (tidak boleh diam di angka yang sama).',
        'Setelah kamu pindah, angka barumu berubah jadi patokan untuk lawan!',
        'Jadi sebelum klik kotak, selalu pikirkan: "Apakah angkaku aman kalau dipakai lawan nanti?"'
      ],
      commonMistake: 'Asyik memilih kotak yang bagus, tapi lupa cek apakah angkanya bikin lawan langsung menang.',
      takeaway: 'Satu langkah punya 2 tugas: isi kotak bagus DAN kasih patokan yang aman buat lawan!',
      demo: [
        {
          caption: 'Merah mulai dengan 35 (5×7) di [5,6]. Pion Merah di 5, pion Kuning di 7.',
          rf: 5, yf: 7, red: [[4, 5]], yel: [],
          highlights: [{ r: 4, c: 5, kind: 'good' }]
        },
        {
          caption: 'Sekarang giliran Kuning! Pion Merah (5) diam jadi patokan. Kuning harus geser dari 7 ke angka lain, jadi hanya boleh isi hasil kali 5.',
          rf: 5, yf: 7, red: [[4, 5]], yel: [],
          highlights: [{ r: 4, c: 6, kind: 'good' }, { r: 5, c: 2, kind: 'good' }, { r: 5, c: 3, kind: 'good' }, { r: 4, c: 5, kind: 'bad' }]
        },
        {
          caption: 'Kuning geser 7 ke 5 dan isi 25 (5×5) di [6,4]. Sekarang 5 jadi patokan baru buat Merah!',
          rf: 5, yf: 5, red: [[4, 5]], yel: [[5, 3]],
          highlights: [{ r: 5, c: 3, kind: 'good' }],
          arrows: [{ from: [4, 5], to: [5, 3], color: 'green' }]
        }
      ],
      challenges: [
        {
          id: 'm1_l1_c1',
          type: 'move',
          prompt: 'Patokan Kuning ada di 4. Pionmu (Merah) di 1. Ayo isi kotak 24 (6×4) di tengah [5,3]!',
          hint: 'Cari angka 24 di baris 5 kolom 3 (tepat di kiri angka 4).',
          player: 1, rf: 1, yf: 4, turn: 3,
          red: [[4, 3]], yel: [[0, 7]],
          solution: { factor: 6, r: 4, c: 2 },
          ok: 'Hebat! 6×4=24 di [5,3]. Sekarang pion Merah pindah ke 6 dan jadi patokan buat Kuning.',
          fail: 'Belum pas. Cari kotak 24 di baris 5 kolom 3 (sebelah kiri angka 4).'
        },
        {
          id: 'm1_l1_c2',
          type: 'quiz',
          prompt: 'Pion Merah di 6 dan pion Kuning di 4. Sekarang giliran Merah. Langkah mana yang TIDAK boleh?',
          hint: 'Ingat ya, pionmu sendiri tidak boleh diam di angka 6.',
          red: [[4, 3]], yel: [[2, 5]], rf: 6, yf: 4,
          options: [
            { text: 'Merah pindah 6 ke 7 (7×4 = 28)', correct: false },
            { text: 'Merah tetap diam di 6 (6×4 = 24)', correct: true },
            { text: 'Merah pindah 6 ke 2 (2×4 = 8)', correct: false },
            { text: 'Merah pindah 6 ke 9 (9×4 = 36)', correct: false }
          ],
          ok: 'Betul! Pionmu sendiri wajib pindah ke angka lain di setiap giliran.',
          fail: 'Coba lagi ya. Pion sendiri tidak boleh diam di angka yang sama.'
        }
      ]
    },
    {
      id: 'm1_l2',
      moduleId: 'mod_1',
      num: 2,
      title: 'Kuasai Bagian Tengah Papan',
      readTime: '3 mnt',
      coreIdea: 'Kotak di tengah papan jauh lebih seru daripada di pojok! Dari tengah, pionmu bisa disambung ke kiri, kanan, atas, bawah, dan miring sekaligus.',
      keyPoints: [
        'Area tengah (baris 3 sampai 7, kolom 3 sampai 7) adalah tempat terbaik di awal permainan.',
        'Angka 1 di [5,5] ada di paling tengah papan, dikelilingi banyak angka penting.',
        'Kotak pojok seperti 64 [1,1], 8 [1,9], 10 [9,1], dan 12 [9,9] susah dipakai bikin garis panjang.',
        'Kalau pionmu banyak di tengah, kamu lebih gampang menang di Giliran 20!'
      ],
      commonMistake: 'Memilih angka 24 di pinggir [1,2] padahal angka 24 di tengah ([5,3] atau [3,6]) masih kosong.',
      takeaway: 'Kalau ada beberapa kotak dengan angka sama, pilih yang paling dekat ke tengah!',
      demo: [
        {
          caption: 'Lihat! Ada 4 kotak angka 24 di papan: [1,2], [3,6], [3,9], dan [5,3].',
          rf: 6, yf: 4, red: [], yel: [],
          highlights: [{ r: 0, c: 1, kind: 'bad' }, { r: 2, c: 8, kind: 'bad' }, { r: 2, c: 5, kind: 'good' }, { r: 4, c: 2, kind: 'good' }]
        },
        {
          caption: 'Kotak [5,3] dan [3,6] ada di tengah papan. Keduanya paling gampang disambung jadi 4 berbaris!',
          rf: 6, yf: 4, red: [[4, 2]], yel: [[2, 5]],
          highlights: [{ r: 4, c: 2, kind: 'good' }, { r: 2, c: 5, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm1_l2_c1',
          type: 'move',
          prompt: 'Ada 4 kotak angka 18 di papan. Giliran Kuning (patokan Merah 9, pionmu 1). Pilih kotak 18 (2×9) yang PALING dekat ke tengah!',
          hint: 'Lihat [5,2] atau [2,3]. Lebih dekat ke tengah daripada [1,6] atau [8,7].',
          player: 2, rf: 9, yf: 1, turn: 2,
          red: [[3, 4]], yel: [],
          acceptCoords: [[4, 1], [1, 2]],
          solution: { factor: 2, r: 4, c: 1 },
          ok: 'Keren! Kotak di dekat tengah jauh lebih mudah disambung ke mana-mana.',
          fail: 'Itu masih di pinggir atau bukan 18. Coba klik [5,2] atau [2,3] ya.'
        },
        {
          id: 'm1_l2_c2',
          type: 'quiz',
          prompt: 'Ada berapa banyak kotak angka 20 di seluruh papan?',
          hint: 'Coba lihat baris 2 kolom 5. Ada lagi tidak di tempat lain?',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: 'Cuma 1 (di [2,5])', correct: true },
            { text: '2 kotak', correct: false },
            { text: '3 kotak', correct: false },
            { text: '4 kotak', correct: false }
          ],
          ok: 'Benar! Cuma ada 6 angka yang tidak punya kembaran: 1, 20, 25, 49, 64, dan 81.',
          fail: 'Ternyata angka 20 cuma ada 1 di seluruh papan, yaitu di [2,5]!'
        }
      ]
    },
    {
      id: 'm1_l3',
      moduleId: 'mod_1',
      num: 3,
      title: 'Angka Ajaib yang Banyak Kembarannya',
      readTime: '3 mnt',
      coreIdea: 'Ada 5 angka yang muncul 4 kali di papan: 6, 8, 12, 18, dan 24. Angka 12, 18, dan 24 juga bisa dibuat dari 4 angka perkalian berbeda, jadi paling gampang buat menang!',
      keyPoints: [
        '12 bisa dibuat dari 2, 3, 4, dan 6 (karena 2×6=12 dan 3×4=12).',
        '18 bisa dibuat dari 2, 3, 6, dan 9 (karena 2×9=18 dan 3×6=18).',
        '24 bisa dibuat dari 3, 4, 6, dan 8 (karena 3×8=24 dan 4×6=24).',
        'Karena cara bikinnya banyak, lubang angka 12 atau 24 bikin lawan susah kabur!'
      ],
      commonMistake: 'Mengira patokan 3 aman saat lawan butuh 12. Padahal 3×4 = 12!',
      takeaway: 'Lubang 12, 18, dan 24 itu bahaya banget karena banyak perkaliannya!',
      demo: [
        {
          caption: 'Lihat lubang 12 [5,1]. Merah bisa menang kalau Kuning pindah ke 2, 3, 4, atau 6!',
          rf: 4, yf: 1, red: [[4, 1], [4, 2], [4, 3]], yel: [],
          highlights: [{ r: 4, c: 0, kind: 'gap' }, { r: 4, c: 1, kind: 'good' }, { r: 4, c: 2, kind: 'good' }, { r: 4, c: 3, kind: 'good' }]
        },
        {
          caption: 'Karena ada 4 angka berbahaya, Kuning harus jauh-jauh dari 2, 3, 4, dan 6.',
          rf: 4, yf: 1, red: [[4, 1], [4, 2], [4, 3]], yel: [],
          highlights: [{ r: 4, c: 0, kind: 'gap' }]
        }
      ],
      challenges: [
        {
          id: 'm1_l3_c1',
          type: 'quiz',
          prompt: 'Angka mana saja (1 sampai 9) yang bisa dikalikan supaya hasilnya 12?',
          hint: 'Cari semua pasangan a × b = 12 memakai angka 1 sampai 9.',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: '2, 3, 4, dan 6', correct: true },
            { text: '1, 2, 3, 4, dan 6', correct: false },
            { text: '3, 4, dan 6 saja', correct: false },
            { text: '2, 4, 6, dan 8', correct: false }
          ],
          ok: 'Pintar! Angka 1 tidak ikut karena 1×12=12, sedangkan di jalur hanya ada sampai 9.',
          fail: 'Ingat ya, jalur angka cuma sampai 9. Jadi hanya 2×6 dan 3×4.'
        },
        {
          id: 'm1_l3_c2',
          type: 'move',
          prompt: 'Merah hampir menang di 12 [5,1]! Giliran Kuning (patokan Merah 3, pionmu 2). Ayo tutup langsung kotak 12 dengan 4×3=12!',
          hint: 'Klik kotak 12 di baris 5 kolom 1.',
          player: 2, rf: 3, yf: 2, turn: 6,
          red: [[4, 1], [4, 2], [4, 3]], yel: [[0, 0], [8, 8]],
          solution: { factor: 4, r: 4, c: 0 },
          ok: 'Bagus! Lubang 12 langsung tertutup rapat!',
          fail: 'Klik kotak 12 di baris 5 kolom 1 untuk menghalangi Merah menang.'
        }
      ]
    },
    {
      id: 'm1_l4',
      moduleId: 'mod_1',
      num: 4,
      title: 'Angka Aman: 5, 7, dan Angka Kembar',
      readTime: '3 mnt',
      coreIdea: 'Berbeda dengan 12, angka seperti 25 (5×5), 49 (7×7), dan 81 (9×9) cuma punya 1 cara perkalian. Jadi lebih susah diambil lawan! Angka 7 juga sangat aman buat bersembunyi.',
      keyPoints: [
        '1 (1×1), 25 (5×5), 49 (7×7), 64 (8×8), dan 81 (9×9) cuma bisa diambil kalau kamu kasih angka akarnya.',
        'Angka 7 itu seperti perisai: 7 tidak bisa bikin 1, 12, 18, 24, 30, atau 36!',
        'Angka 5 juga aman melawan 12, 18, 24, dan 36.',
        'Kalau lawan cuma butuh 25 atau 49, jangan panik! Asal kamu tidak pindah ke 5 atau 7, kamu aman.'
      ],
      commonMistake: 'Panik mau menutup 49 [2,6] padahal lawan butuh tepat angka 7 untuk mengambilnya.',
      takeaway: 'Lubang 12/24 = gampang diambil lawan. Lubang 25/49/81 = susah diambil lawan!',
      demo: [
        {
          caption: 'Ini 5 angka perkalian kembar: 1 [5,5], 25 [6,4], 49 [2,6], 64 [1,1], dan 81 [5,9].',
          rf: null, yf: null, red: [], yel: [],
          highlights: [{ r: 4, c: 4, kind: 'good' }, { r: 5, c: 3, kind: 'good' }, { r: 1, c: 5, kind: 'good' }, { r: 0, c: 0, kind: 'good' }, { r: 4, c: 8, kind: 'good' }]
        },
        {
          caption: 'Merah butuh 25 [6,4] (cuma 5×5!). Selama Kuning tidak pindah ke 5, Merah tidak bisa menang.',
          rf: 7, yf: 8, red: [[2, 3], [3, 3], [4, 3]], yel: [[1, 3]],
          highlights: [{ r: 5, c: 3, kind: 'gap' }]
        }
      ],
      challenges: [
        {
          id: 'm1_l4_c1',
          type: 'move',
          prompt: 'Merah butuh 24 [5,3] untuk menang. Patokan Merah 9, pionmu (Kuning) di 2. Pilih angka 7 (7×9=63) supaya Merah tidak bisa bikin 24!',
          hint: '7 tidak bisa bikin 24. Klik kotak 63 ([3,1] atau [6,6]).',
          player: 2, rf: 9, yf: 2, turn: 6,
          red: [[4, 3], [4, 4], [4, 5]], yel: [[0, 0], [8, 8]],
          acceptFactors: [7],
          solution: { factor: 7, r: 5, c: 5 },
          ok: 'Tepat! 24 tidak bisa dibagi 7, jadi kamu aman!',
          fail: 'Pilih angka 63 (7×9) di [6,6] atau [3,1] ya.'
        },
        {
          id: 'm1_l4_c2',
          type: 'quiz',
          prompt: 'Angka mana yang PALING aman (tidak bisa bikin 12, 18, 24, maupun 36)?',
          hint: 'Coba bagi 12, 18, 24, dan 36 dengan pilihan di bawah.',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: 'Angka 6', correct: false },
            { text: 'Angka 4', correct: false },
            { text: 'Angka 7', correct: true },
            { text: 'Angka 3', correct: false }
          ],
          ok: 'Hebat! Tidak ada satu pun dari 12, 18, 24, atau 36 yang bisa dibagi 7.',
          fail: 'Coba lagi ya. Angka 7 tidak bisa bikin 12, 18, 24, atau 36.'
        }
      ]
    },

    // ═══════════════════════════════════════════════════════════════════════
    // BAGIAN 2: CARA MENYERANG DAN BIKIN JEBAKAN
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: 'm2_l1',
      moduleId: 'mod_2',
      num: 5,
      title: '3 Berbaris: Terbuka vs Tertutup',
      readTime: '2 mnt',
      coreIdea: 'Kalau kedua ujung garis 3 berbarismu masih kosong (terbuka), kamu punya 2 jalan menang sekaligus! Kalau satu ujungnya tertutup, cuma ada 1 jalan.',
      keyPoints: [
        'Selalu lihat kedua ujung sebelum memanjangkan pion jadi 3 berbaris.',
        'Walau kedua ujungnya ditutup lawan, garis 3 berbaris tetap dapat +1 poin di Giliran 20!',
        'Garis 3 berbaris yang bolong di tengah (X-X-_-X) sering tidak kelihatan oleh lawan!'
      ],
      commonMistake: 'Bikin garis 3 yang nabrak pinggir papan di awal laga, padahal di tengah masih luas.',
      takeaway: 'Di awal laga cari 3 berbaris yang terbuka. Di akhir laga, yang tertutup pun tetap dapat poin!',
      demo: [
        {
          caption: 'Merah di [4,4] dan [5,4]. Kalau tambah [3,4]=28, ujung atas [2,4]=56 dan bawah [6,4]=25 sama-sama kosong!',
          rf: 3, yf: 4, red: [[3, 3], [4, 3]], yel: [[0, 7]],
          highlights: [{ r: 2, c: 3, kind: 'good' }, { r: 1, c: 3, kind: 'gap' }, { r: 5, c: 3, kind: 'gap' }],
          arrows: [{ from: [2, 3], to: [1, 3], color: 'green' }, { from: [2, 3], to: [5, 3], color: 'green' }]
        }
      ],
      challenges: [
        {
          id: 'm2_l1_c1',
          type: 'move',
          prompt: 'Bikin 3 berbaris tegak yang kedua ujungnya kosong! Patokan Kuning 4, pionmu (Merah) di 3.',
          hint: 'Klik kotak 28 tepat di atas [4,4] (baris 3 kolom 4).',
          player: 1, rf: 3, yf: 4, turn: 5,
          red: [[3, 3], [4, 3]], yel: [[0, 7], [7, 7]],
          solution: { factor: 7, r: 2, c: 3 },
          ok: 'Mantap! 7×4=28 di [3,4] langsung membuka 2 ujung menang: 56 dan 25!',
          fail: 'Klik kotak 28 di baris 3 kolom 4 ya.'
        },
        {
          id: 'm2_l1_c2',
          type: 'move',
          prompt: 'Bikin 3 berbaris mendatar di baris 5! Merah punya [5,2]=18 dan [5,3]=24. Patokan Kuning 4, pionmu di 6. Isi [5,1]=12!',
          hint: 'Klik kotak 12 (3×4) di baris 5 kolom 1.',
          player: 1, rf: 6, yf: 4, turn: 5,
          red: [[4, 1], [4, 2]], yel: [[0, 0], [8, 8]],
          solution: { factor: 3, r: 4, c: 0 },
          ok: 'Bagus! Sekarang Merah siap menang di angka 4 [5,4]!',
          fail: 'Klik kotak 12 (3×4) di baris 5 kolom 1.'
        }
      ]
    },
    {
      id: 'm2_l2',
      moduleId: 'mod_2',
      num: 6,
      title: 'Jebakan 2 Jalan Sekaligus',
      readTime: '3 mnt',
      coreIdea: 'Jebakan 2 jalan terjadi saat 1 langkahmu langsung bikin 2 lubang menang sekaligus! Karena lawan cuma bisa menutup 1 kotak, lawan bakal bingung.',
      keyPoints: [
        'Jebakan paling kuat memakai angka yang banyak perkaliannya (misalnya 12 dan 35).',
        'Lawan jadi harus menghindari banyak angka sekaligus.',
        'Tapi cek dulu ya, jangan sampai langkah jebakanmu malah bikin lawan langsung menang!'
      ],
      commonMistake: 'Bikin jebakan keren, tapi lupa kalau angka patokannya malah kasih lawan 4 berbaris.',
      takeaway: 'Sebelum memasang jebakan, pastikan lawan tidak bisa langsung menang duluan!',
      demo: [
        {
          caption: 'Kalau Merah menaruh pion di [3,4]=28, Merah langsung mengancam menang di 56 [2,4] dan 25 [6,4]!',
          rf: 3, yf: 4, red: [[3, 3], [4, 3], [4, 2]], yel: [[0, 7]],
          highlights: [{ r: 2, c: 3, kind: 'good' }, { r: 1, c: 3, kind: 'gap' }, { r: 5, c: 3, kind: 'gap' }]
        }
      ],
      challenges: [
        {
          id: 'm2_l2_c1',
          type: 'move',
          prompt: 'Bikin jebakan 2 jalan di baris 5! Merah punya [5,3]=24 dan [5,4]=4. Patokan Kuning 6, pionmu di 1. Isi 18 (3×6) di [5,2]!',
          hint: 'Klik 18 di baris 5 kolom 2 supaya [5,1]=12 dan [5,5]=1 sama-sama terancam.',
          player: 1, rf: 1, yf: 6, turn: 7,
          red: [[4, 2], [4, 3], [2, 5]], yel: [[0, 0], [8, 8], [7, 1]],
          solution: { factor: 3, r: 4, c: 1 },
          ok: 'Keren! Sekarang Merah punya 2 jalan menang: 12 [5,1] dan 1 [5,5]!',
          fail: 'Klik kotak 18 di baris 5 kolom 2 ya.'
        },
        {
          id: 'm2_l2_c2',
          type: 'quiz',
          prompt: 'Kalau jebakanmu butuh 12 (dari 2,3,4,6) dan 35 (dari 5,7), ada berapa angka yang harus dihindari lawan?',
          hint: 'Gabungkan 2, 3, 4, 6 dengan 5, 7 lalu hitung totalnya.',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: '4 angka', correct: false },
            { text: '5 angka', correct: false },
            { text: '6 angka (cuma 1, 8, 9 yang aman)', correct: true },
            { text: '7 angka', correct: false }
          ],
          ok: 'Betul! Lawan cuma bisa pakai 1, 8, atau 9 supaya tidak kalah!',
          fail: '2, 3, 4, 6 + 5, 7 = 6 angka berbahaya!'
        }
      ]
    },
    {
      id: 'm2_l3',
      moduleId: 'mod_2',
      num: 7,
      title: 'Bentuk Huruf T, +, dan L (Poin Ganda!)',
      readTime: '3 mnt',
      coreIdea: 'Di aturan lomba UNESA, satu pion boleh ikut di 2 garis 3 berbaris sekaligus! Jadi bentuk huruf T, +, atau L bikin poinmu langsung melompat!',
      keyPoints: [
        'Bentuk huruf T atau L cuma butuh 5 pion, tapi sudah dapat 2 poin (3 berbaris)!',
        'Kalau pionmu disusun berdekatan membentuk bintang, 1 pion bisa jadi 3 poin sekaligus!',
        'Lebih baik pionmu berkumpul rapat daripada terpencar jauh-jauh.'
      ],
      commonMistake: 'Menaruh pion sendirian di pojok, jadi tidak menyambung dengan pion lain.',
      takeaway: 'Kumpulkan pionmu jadi satu kelompok! Bentuk T dan L = poin ganda!',
      demo: [
        {
          caption: 'Lihat bentuk huruf L Merah ini! Ada 5 pion, tapi dapat 2 poin: 1 mendatar [5,2]-[5,3]-[5,4] dan 1 tegak [3,4]-[4,4]-[5,4].',
          rf: 4, yf: 1, red: [[4, 1], [4, 2], [4, 3], [2, 3], [3, 3]], yel: [],
          highlights: [{ r: 4, c: 3, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm2_l3_c1',
          type: 'quiz',
          prompt: 'Hitung ada berapa garis 3 berbaris milik Merah pada bentuk huruf L di papan!',
          hint: 'Satu pion pojok [5,4] boleh dipakai bareng oleh garis mendatar dan garis tegak.',
          red: [[4, 1], [4, 2], [4, 3], [2, 3], [3, 3]], yel: [], rf: 4, yf: 1,
          options: [
            { text: '1 garis', correct: false },
            { text: '2 garis', correct: true },
            { text: '3 garis', correct: false },
            { text: '4 garis', correct: false }
          ],
          ok: 'Pintar! 1 mendatar + 1 tegak = 2 garis 3 berbaris!',
          fail: 'Ingat ya, pion di sudut [5,4] boleh ikut di dua garis sekaligus, jadi totalnya 2!'
        },
        {
          id: 'm2_l3_c2',
          type: 'move',
          prompt: 'Lengkapi huruf L di [5,4]! Patokan Kuning 2, pionmu (Merah) di 6. Isi [5,4]=4 supaya langsung dapat 2 garis sekaligus!',
          hint: 'Klik angka 4 di baris 5 kolom 4 (2×2=4).',
          player: 1, rf: 6, yf: 2, turn: 11,
          red: [[4, 1], [4, 2], [2, 3], [3, 3]], yel: [[0, 0], [0, 7], [8, 8], [7, 1]],
          solution: { factor: 2, r: 4, c: 3 },
          ok: 'Keren banget! 1 pion di [5,4] langsung bikin 2 garis 3 berbaris sekaligus!',
          fail: 'Klik kotak 4 di baris 5 kolom 4 ya.'
        }
      ]
    },
    {
      id: 'm2_l4',
      moduleId: 'mod_2',
      num: 8,
      title: 'Terus Menyerang dan Langsung Menang!',
      readTime: '2 mnt',
      coreIdea: 'Kalau kamu terus bikin 3 berbaris, lawan jadi sibuk bertahan dan tidak sempat menyerang balik. Dan ingat: kalau kamu sudah bisa bikin 4 berbaris, langsung ambil saja!',
      keyPoints: [
        'Bikin lawan sibuk menutup atau menghindar dari ancamanmu.',
        'Kalau ada kesempatan menang 4 berbaris, tidak usah takut sama ancaman lawan. Langsung klik!',
        'Pemenangnya adalah siapa yang paling cepat bikin 4 berbaris duluan.'
      ],
      commonMistake: 'Terlalu takut sama ancaman lawan sampai lupa kalau kita sendiri sudah bisa langsung menang!',
      takeaway: 'Selalu cek dulu: "Bisa langsung menang sekarang tidak?"',
      demo: [
        {
          caption: 'Merah sudah punya 3 berbaris di [3,4], [4,4], [5,4]. Begitu lawan kasih angka 5, 7, atau 8, Merah langsung menang!',
          rf: 7, yf: 4, red: [[2, 3], [3, 3], [4, 3]], yel: [[0, 7], [2, 5]],
          highlights: [{ r: 1, c: 3, kind: 'gap' }, { r: 5, c: 3, kind: 'gap' }]
        }
      ],
      challenges: [
        {
          id: 'm2_l4_c1',
          type: 'move',
          prompt: 'Ayo menang 4 berbaris sekarang! Merah punya [3,4], [4,4], [5,4]. Patokan Kuning di 5, pionmu (Merah) di 7.',
          hint: '5×5=25 ada di baris 6 kolom 4!',
          player: 1, rf: 7, yf: 5, turn: 9,
          red: [[2, 3], [3, 3], [4, 3]], yel: [[0, 7], [2, 5], [4, 5]],
          solution: { factor: 5, r: 5, c: 3 },
          ok: 'Yey, menang! 5×5=25 langsung bikin 4 berbaris!',
          fail: 'Cari angka 25 di baris 6 kolom 4 untuk langsung menang!'
        },
        {
          id: 'm2_l4_c2',
          type: 'move',
          prompt: 'Kuning juga hampir menang di 45 [6,9]. Tapi Merah punya [1,2]=24, [2,2]=9, dan [4,2]=8. Patokan Kuning 6, pionmu di 2. Langsung menang di [3,2]=30!',
          hint: 'Jangan takut sama Kuning! Klik 30 (5×6) di baris 3 kolom 2.',
          player: 1, rf: 2, yf: 6, turn: 11,
          red: [[0, 1], [1, 1], [3, 1]], yel: [[2, 5], [3, 6], [4, 7]],
          solution: { factor: 5, r: 2, c: 1 },
          ok: 'Mantap! 5×6=30 langsung menang sebelum Kuning sempat jalan!',
          fail: 'Klik angka 30 di baris 3 kolom 2 untuk langsung menang!'
        }
      ]
    },

    // ═══════════════════════════════════════════════════════════════════════
    // BAGIAN 3: CARA BERTAHAN DAN JAGA DIRI
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: 'm3_l1',
      moduleId: 'mod_3',
      num: 9,
      title: 'Tutup Lubang vs Putus Jalan Lawan',
      readTime: '3 mnt',
      coreIdea: 'Ada 2 cara menghentikan lawan yang hampir menang: (1) Tutup langsung kotaknya, atau (2) Pindah ke angka yang tidak bisa dikalikan jadi kotak itu (putus jalan)!',
      keyPoints: [
        'Tutup langsung kalau bisa, apalagi kalau lubangnya 12, 18, atau 24.',
        'Kalau tidak bisa menjangkau kotaknya, jangan panik! Pindah saja ke angka yang aman.',
        'Memutus jalan lawan bikin lawan gagal menang di giliran berikutnya.'
      ],
      commonMistake: 'Panik mencari kotak lubang lawan padahal tidak bisa dibagi angka patokan, lalu kehabisan waktu.',
      takeaway: 'Tidak bisa tutup kotaknya? Putus saja jalan perkaliannya!',
      demo: [
        {
          caption: 'Merah mau menang di 12 [5,1] atau 1 [5,5]. Kuning (patokan Merah 9, pion 2) tidak bisa bikin 12 atau 1.',
          rf: 9, yf: 2, red: [[4, 1], [4, 2], [4, 3]], yel: [[0, 0]],
          highlights: [{ r: 4, c: 0, kind: 'gap' }, { r: 4, c: 4, kind: 'gap' }]
        },
        {
          caption: 'Caranya: putus jalan! Kuning pindah 2 ke 8 (8×9=72 di [7,7]). Karena 8 tidak bisa bikin 12 atau 1, Merah gagal menang!',
          rf: 9, yf: 8, red: [[4, 1], [4, 2], [4, 3]], yel: [[0, 0], [6, 6]],
          highlights: [{ r: 6, c: 6, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm3_l1_c1',
          type: 'move',
          prompt: 'Merah mau menang di 12 [5,1] atau 1 [5,5]. Patokan Merah 9, pionmu (Kuning) di 2. Pilih angka aman supaya Merah tidak bisa bikin 12 atau 1!',
          hint: 'Jangan pilih 1, 2, 3, 4, atau 6. Pilih 5, 7, 8, atau 9!',
          player: 2, rf: 9, yf: 2, turn: 6,
          red: [[4, 1], [4, 2], [4, 3]], yel: [[0, 0], [8, 8]],
          acceptFactors: [5, 7, 8, 9],
          solution: { factor: 8, r: 6, c: 6 },
          ok: 'Hebat! Merah tidak bisa bikin 12 maupun 1 dari angka pilihanmu.',
          fail: 'Wah bahaya! Angka itu masih bisa bikin 12 atau 1. Pilih 5, 7, 8, atau 9!'
        },
        {
          id: 'm3_l1_c2',
          type: 'move',
          prompt: 'Sekarang Kuning bisa TUTUP langsung lubang 24 [5,3]! Patokan Merah 6, pionmu di 1. Ayo isi 24 (4×6)!',
          hint: 'Klik kotak 24 di baris 5 kolom 3.',
          player: 2, rf: 6, yf: 1, turn: 6,
          red: [[4, 3], [4, 4], [4, 5]], yel: [[0, 0], [8, 8]],
          solution: { factor: 4, r: 4, c: 2 },
          ok: 'Bagus! Lubang 24 langsung tertutup selamanya!',
          fail: 'Klik kotak 24 di baris 5 kolom 3 ya.'
        }
      ],
      sparring: { humanColor: 'yellow', turnCount: 6, rf: 9, yf: 2, red: [[4, 1], [4, 2], [4, 3]], yel: [[0, 0], [8, 8]] }
    },
    {
      id: 'm3_l2',
      moduleId: 'mod_3',
      num: 10,
      title: 'Angka Persembunyian: 5, 7, 8, dan 9',
      readTime: '2 mnt',
      coreIdea: 'Saat waktu 7 detik hampir habis dan kamu bingung cari angka aman, cepat-cepat cek angka besar: 5, 7, 8, dan 9!',
      keyPoints: [
        'Lawan butuh angka kecil (1 sampai 18)? Coba sembunyi di 5, 7, atau 8.',
        'Lawan butuh 30 atau 12? Langsung pindah ke 7, 8, atau 9!',
        'Hati-hati sama angka 6: angka 6 paling sering bikin lawan menang (bisa bikin 12, 18, 24, 30, 36).'
      ],
      commonMistake: 'Pindah ke angka 6 saat panik. Angka 6 dan 4 adalah angka paling berbahaya buat bertahan!',
      takeaway: 'Kalau terancam, jauhi angka 4 dan 6. Cari aman di 5, 7, 8, atau 9!',
      demo: [
        {
          caption: 'Angka 7 cuma bisa bikin 7, 14, 21, 28, 35, 42, 49, 56, 63. Hampir semua angka berbahaya aman!',
          rf: 7, yf: 3, red: [], yel: [],
          highlights: [{ r: 3, c: 7, kind: 'good' }, { r: 2, c: 3, kind: 'good' }, { r: 4, c: 5, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm3_l2_c1',
          type: 'move',
          prompt: 'Merah butuh 30 [3,2] (5×6) atau 12 [5,1] (3×4, 2×6). Patokan Merah 9, pionmu (Kuning) di 1. Pilih angka yang aman dari 30 dan 12!',
          hint: 'Jangan pilih 2, 3, 4, 5, atau 6. Pilih 7, 8, atau 9!',
          player: 2, rf: 9, yf: 1, turn: 10,
          red: [[0, 1], [1, 1], [3, 1], [4, 1], [4, 2], [4, 3]], yel: [[4, 4], [0, 0], [8, 8], [7, 7]],
          acceptFactors: [7, 8, 9],
          solution: { factor: 7, r: 5, c: 5 },
          ok: 'Keren! Baik 30 maupun 12 tidak bisa dibagi angka pilihanmu!',
          fail: 'Angka itu masih bisa bikin 30 atau 12! Pilih 7, 8, atau 9.'
        },
        {
          id: 'm3_l2_c2',
          type: 'quiz',
          prompt: 'Angka mana yang PALING berbahaya kalau kamu sedang terancam lawan?',
          hint: 'Angka yang bisa bikin 12, 18, 24, 30, dan 36 sekaligus.',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: 'Angka 6', correct: true },
            { text: 'Angka 7', correct: false },
            { text: 'Angka 5', correct: false },
            { text: 'Angka 9', correct: false }
          ],
          ok: 'Betul! Angka 6 bisa bikin 12, 18, 24, 30, 36, 42, 48, dan 54!',
          fail: 'Coba lagi ya. Angka 6 punya paling banyak hasil kali berbahaya!'
        }
      ]
    },
    {
      id: 'm3_l3',
      moduleId: 'mod_3',
      num: 11,
      title: 'Lolos dari Jebakan 2 Jalan',
      readTime: '3 mnt',
      coreIdea: 'Kalau lawan bikin jebakan 2 jalan, jangan langsung menyerah! Kamu tetap bisa selamat dalam 1 langkah asal pilih angka yang tidak bisa bikin KEDUA lubang lawan.',
      keyPoints: [
        'Cek angka perkalian lubang pertama.',
        'Cek angka perkalian lubang kedua.',
        'Pilih angka lain (1 sampai 9) yang tidak ada di kedua daftar itu!'
      ],
      commonMistake: 'Langsung menyerah begitu melihat lawan punya 2 lubang menang.',
      takeaway: 'Cek dua lubangnya, lalu pilih angka yang bukan perkalian keduanya!',
      demo: [
        {
          caption: 'Merah mau menang di 56 [2,4] (7×8) atau 25 [6,4] (5×5). Kuning cukup jauhi 5, 7, dan 8!',
          rf: 7, yf: 4, red: [[2, 3], [3, 3], [4, 3]], yel: [[0, 7], [2, 5]],
          highlights: [{ r: 1, c: 3, kind: 'gap' }, { r: 5, c: 3, kind: 'gap' }]
        }
      ],
      challenges: [
        {
          id: 'm3_l3_c1',
          type: 'move',
          prompt: 'Merah mau menang di 56 [2,4] atau 25 [6,4]. Patokan Merah 7, pionmu (Kuning) di 4. Pilih angka aman (bukan 5, 7, atau 8)!',
          hint: 'Hindari 5 (25), 7 (56), dan 8 (56). Coba 1, 2, 3, 6, atau 9!',
          player: 2, rf: 7, yf: 4, turn: 8,
          red: [[2, 3], [3, 3], [4, 3]], yel: [[0, 7], [2, 5], [7, 7]],
          acceptFactors: [1, 2, 3, 6, 9],
          solution: { factor: 3, r: 1, c: 7 },
          ok: 'Selamat! Merah tidak bisa ambil 56 maupun 25!',
          fail: 'Bahaya! Angka itu masih bisa bikin 56 (7×8) atau 25 (5×5).'
        },
        {
          id: 'm3_l3_c2',
          type: 'move',
          prompt: 'Merah mau menang di 20 [2,5] (4×5) atau 14 [6,5] (2×7). Patokan Merah 6, pionmu (Kuning) di 1. Pilih angka yang aman dari keduanya!',
          hint: 'Hindari 2, 4, 5, dan 7. Pilih 3, 6, 8, atau 9!',
          player: 2, rf: 6, yf: 1, turn: 8,
          red: [[2, 4], [3, 4], [4, 4]], yel: [[0, 0], [8, 8], [7, 1]],
          acceptFactors: [3, 6, 8, 9],
          solution: { factor: 8, r: 7, c: 2 },
          ok: 'Hebat! Kedua lubang 20 dan 14 gagal diambil Merah!',
          fail: 'Angka itu masih bisa bikin 20 atau 14! Hindari 2, 4, 5, dan 7.'
        }
      ]
    },
    {
      id: 'm3_l4',
      moduleId: 'mod_3',
      num: 12,
      title: 'Cek Cepat 3 Langkah Supaya Tidak Salah',
      readTime: '2 mnt',
      coreIdea: 'Saat lomba asli, banyak pemain kalah karena buru-buru klik kotak. Sebelum klik, biasakan cek 3 hal ini secara berurutan ya!',
      keyPoints: [
        'Cek 1: Apakah AKU bisa langsung menang 4 berbaris sekarang?',
        'Cek 2: Apakah LAWAN punya 3 berbaris? Lihat lubang mana yang dia butuhkan!',
        'Cek 3: Apakah angka baruku aman dan tidak bikin lawan langsung menang?'
      ],
      commonMistake: 'Langsung klik kotak tanpa mengecek apakah lawan sudah punya 3 berbaris.',
      takeaway: 'Menang sendiri? -> Lawan 3 berbaris? -> Angkaku aman? Ulangi terus ya!',
      demo: [
        {
          caption: 'Saat waktu berpikir 23 detik, selesaikan 3 cek itu SEBELUM menekan "Siap Gerak".',
          rf: 5, yf: 7, red: [[4, 5]], yel: [[5, 3]],
          highlights: [{ r: 4, c: 5, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm3_l4_c1',
          type: 'move',
          prompt: 'Ujian cek cepat! Kuning punya 3 berbaris di [3,6], [4,7], [5,8] (butuh 20 [2,5] atau 45 [6,9]). Patokan Kuning 3, pionmu (Merah) di 1. Pilih angka yang aman!',
          hint: '20 = 4×5, 45 = 5×9. Jadi jangan pilih 4, 5, atau 9!',
          player: 1, rf: 1, yf: 3, turn: 11,
          red: [[4, 1], [4, 2], [3, 3], [0, 0]], yel: [[2, 5], [3, 6], [4, 7]],
          acceptFactors: [2, 3, 6, 7, 8],
          solution: { factor: 7, r: 3, c: 5 },
          ok: 'Lulus! Kamu selamat dari 20 dan 45!',
          fail: 'Hati-hati! Angka itu masih bisa bikin 20 (4×5) atau 45 (5×9).'
        },
        {
          id: 'm3_l4_c2',
          type: 'quiz',
          prompt: 'Apa hal PERTAMA yang harus kamu cek saat giliranmu tiba?',
          hint: 'Kalau kamu bisa langsung menang, kamu tidak perlu pusing bertahan.',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: 'Hitung jumlah 3 berbaris', correct: false },
            { text: 'Apakah aku bisa langsung menang 4 berbaris sekarang', correct: true },
            { text: 'Cari kotak di pojok', correct: false },
            { text: 'Pindah ke angka 9', correct: false }
          ],
          ok: 'Betul! Selalu cek apakah kamu bisa langsung menang dulu!',
          fail: 'Yang pertama harus dicek adalah: apakah kamu bisa langsung menang!'
        }
      ]
    },

    // ═══════════════════════════════════════════════════════════════════════
    // BAGIAN 4: LANGKAH PERTAMA YANG KEREN
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: 'm4_l1',
      moduleId: 'mod_4',
      num: 13,
      title: 'Langkah Pertama Terbaik untuk Merah',
      readTime: '3 mnt',
      coreIdea: 'Merah jalan pertama dan bebas menaruh kedua pion! Langkah awal terbaik mengambil kotak di tengah papan sambil memberi patokan yang enak buat Merah.',
      keyPoints: [
        '5×7 = 35 di [5,6]: langkah paling jago! Pilihan Kuning jadi sedikit (hanya hasil kali 5).',
        '4×1 = 4 di [5,4]: sering dipakai di Final UNESA! Langsung kuat di tengah.',
        '5×5 = 25 di [6,4]: langkah paling populer di lomba!',
        '6×4 = 24 di [5,3] dan 9×6 = 54 di [4,5]: juga sangat kuat di tengah.'
      ],
      commonMistake: 'Mengira 4×1 dan 1×4 sama saja karena kotaknya sama-sama [5,4]. Padahal patokan untuk Kuning jadi beda (4 vs 1)!',
      takeaway: 'Di giliran 1, selalu pilih kotak di tengah dan perhatikan angka pion Merahmu!',
      demo: [
        {
          caption: 'Beda 4×1 dan 1×4 di [5,4]: pion Merah yang menentukan angka patokan Kuning di giliran 2!',
          rf: 4, yf: 1, red: [[4, 3]], yel: [],
          highlights: [{ r: 4, c: 3, kind: 'good' }]
        },
        {
          caption: 'Ini 5 langkah pertama favorit para juara: 35 [5,6], 4 [5,4], 25 [6,4], 24 [5,3], dan 54 [4,5].',
          rf: null, yf: null, red: [], yel: [],
          highlights: [{ r: 4, c: 5, kind: 'good' }, { r: 4, c: 3, kind: 'good' }, { r: 5, c: 3, kind: 'good' }, { r: 4, c: 2, kind: 'good' }, { r: 3, c: 4, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm4_l1_c1',
          type: 'quiz',
          prompt: 'Kenapa 4×1=4 dan 1×4=4 di [5,4] hasilnya berbeda untuk permainan?',
          hint: 'Di giliran 2, pion siapa yang diam jadi patokan?',
          red: [[4, 3]], yel: [], rf: 4, yf: 1,
          options: [
            { text: 'Sama saja, tidak ada bedanya', correct: false },
            { text: 'Angka patokan Kuning di giliran 2 jadi beda (4 atau 1)', correct: true },
            { text: 'Kotaknya pindah tempat', correct: false },
            { text: 'Poinnya berubah', correct: false }
          ],
          ok: 'Pintar! 4×1 bikin Kuning pakai patokan 4, sedangkan 1×4 pakai patokan 1.',
          fail: 'Bedanya ada di angka pion Merah yang jadi patokan untuk Kuning di giliran 2!'
        },
        {
          id: 'm4_l1_c2',
          type: 'move',
          prompt: 'Kuning salah jalan ke pinggir 36 [1,8] (4×9). Sekarang giliran Merah (patokan Kuning 9, pionmu 4). Ayo rebut tengah di 54 [4,5]!',
          hint: '6×9=54 ada di baris 4 kolom 5.',
          player: 1, rf: 4, yf: 9, turn: 3,
          red: [[4, 3]], yel: [[0, 7]],
          solution: { factor: 6, r: 3, c: 4 },
          ok: 'Keren! 6×9=54 di [4,5] langsung bikin Merah menguasai tengah!',
          fail: 'Klik kotak 54 di baris 4 kolom 5 ya.'
        }
      ]
    },
    {
      id: 'm4_l2',
      moduleId: 'mod_4',
      num: 14,
      title: 'Cara Membalas saat Main Kuning',
      readTime: '3 mnt',
      coreIdea: 'Main Kuning memang jalan kedua, tapi kamu bisa tetap jago! Kuncinya: jangan biarkan Merah sendirian di tengah. Ikut ambil kotak tengah sejak giliran 2!',
      keyPoints: [
        'Kalau Merah mulai 5×7=35 [5,6] -> balas 5×5=25 di [6,4]!',
        'Kalau Merah mulai 5×5=25 [6,4] -> balas 7×5=35 di [5,6]!',
        'Jangan buang giliran 2 ke pojok papan ya.'
      ],
      commonMistake: 'Taruh pion jauh di pinggir karena takut dekat sama pion Merah.',
      takeaway: 'Ikut rebut tengah sejak giliran 2! Jangan takut dekat sama lawan!',
      demo: [
        {
          caption: 'Merah mulai 5×7=35 [5,6]. Balasan paling keren buat Kuning adalah 5×5=25 di [6,4]!',
          rf: 5, yf: 7, red: [[4, 5]], yel: [],
          highlights: [{ r: 5, c: 3, kind: 'good' }],
          arrows: [{ from: [4, 5], to: [5, 3], color: 'green' }]
        }
      ],
      challenges: [
        {
          id: 'm4_l2_c1',
          type: 'move',
          prompt: 'Merah mulai 5×7=35 [5,6]. Pilih balasan terbaik Kuning!',
          hint: 'Geser pion Kuning dari 7 ke 5 untuk isi 25 di [6,4].',
          player: 2, rf: 5, yf: 7, turn: 2,
          red: [[4, 5]], yel: [],
          solution: { factor: 5, r: 5, c: 3 },
          ok: 'Sempurna! 25 [6,4] adalah balasan paling kuat melawan 35!',
          fail: 'Klik kotak 25 di baris 6 kolom 4 ya.'
        },
        {
          id: 'm4_l2_c2',
          type: 'move',
          prompt: 'Merah mulai 5×5=25 [6,4]. Pilih balasan terbaik Kuning!',
          hint: 'Geser pion Kuning dari 5 ke 7 untuk isi 35 di [5,6].',
          player: 2, rf: 5, yf: 5, turn: 2,
          red: [[5, 3]], yel: [],
          solution: { factor: 7, r: 4, c: 5 },
          ok: 'Tepat! 35 [5,6] langsung ikut menguasai tengah!',
          fail: 'Klik kotak 35 di baris 5 kolom 6 ya.'
        }
      ],
      sparring: { humanColor: 'yellow', turnCount: 2, rf: 5, yf: 7, red: [[4, 5]], yel: [] }
    },
    {
      id: 'm4_l3',
      moduleId: 'mod_4',
      num: 15,
      title: 'Hafalan Cepat Balasan Kuning',
      readTime: '3 mnt',
      coreIdea: 'Banyak teman di lomba suka mulai dengan 4 [5,4], 24 [5,3], atau 54 [4,5]. Yuk hafalkan balasan gampang ini supaya kamu langsung siap!',
      keyPoints: [
        '4×1=4 [5,4] -> Kuning pindah ke 7, isi 28 di [3,4].',
        '1×4=4 [5,4] -> Kuning pindah ke 9, isi 9 di [4,7].',
        '6×4=24 [5,3] -> Kuning pindah ke 9, isi 54 di [4,5].',
        '9×6=54 [4,5] -> Kuning pindah ke 3, isi 27 di [7,5].'
      ],
      commonMistake: 'Mencoba menghafal semua 200+ langkah. Hafalkan 4 sampai 6 yang paling sering muncul saja!',
      takeaway: 'Cukup hafal 6 balasan ini, kamu sudah siap melawan hampir semua lawan!',
      demo: [
        {
          caption: 'Kalau Merah mulai 6×4=24 [5,3], Kuning pindah 4 ke 9 dan langsung ambil 54 di [4,5]!',
          rf: 6, yf: 4, red: [[4, 2]], yel: [],
          highlights: [{ r: 3, c: 4, kind: 'good' }],
          arrows: [{ from: [4, 2], to: [3, 4], color: 'green' }]
        }
      ],
      challenges: [
        {
          id: 'm4_l3_c1',
          type: 'move',
          prompt: 'Merah mulai 4×1=4 [5,4]. Pilih balasan terbaik Kuning!',
          hint: 'Pindah pion Kuning dari 1 ke 7 untuk isi 28 di [3,4].',
          player: 2, rf: 4, yf: 1, turn: 2,
          red: [[4, 3]], yel: [],
          solution: { factor: 7, r: 2, c: 3 },
          ok: 'Benar! 28 [3,4] langsung menghadang Merah di tengah!',
          fail: 'Klik kotak 28 di baris 3 kolom 4 ya.'
        },
        {
          id: 'm4_l3_c2',
          type: 'move',
          prompt: 'Merah mulai 6×4=24 [5,3]. Pilih balasan terbaik Kuning!',
          hint: 'Pindah pion Kuning dari 4 ke 9 untuk isi 54 di [4,5].',
          player: 2, rf: 6, yf: 4, turn: 2,
          red: [[4, 2]], yel: [],
          solution: { factor: 9, r: 3, c: 4 },
          ok: 'Mantap! 54 [4,5] tepat di tengah papan!',
          fail: 'Klik kotak 54 di baris 4 kolom 5 ya.'
        }
      ]
    },
    {
      id: 'm4_l4',
      moduleId: 'mod_4',
      num: 16,
      title: 'Kalau Lawan Mulai di Pojok',
      readTime: '2 mnt',
      coreIdea: 'Kalau lawan mulai di pojok (seperti 64 [1,1] atau 81 [5,9]), itu rezeki buat kamu! Langsung ambil kotak tengah papan!',
      keyPoints: [
        'Lawan mulai 8×8=64 [1,1]? Langsung ambil 24 di [5,3] atau [3,6] (3×8)!',
        'Lawan mulai 7×6=42 [6,7]? Balas 35 di [5,6] (5×7)!',
        'Jangan ikut-ikutan taruh pion di pojok ya.'
      ],
      commonMistake: 'Ikut menaruh pion di pinggir hanya karena lawan main di pinggir.',
      takeaway: 'Lawan ke pojok -> kita serang ke tengah!',
      demo: [
        {
          caption: 'Kalau Merah mulai 8×8=64 di pojok [1,1], Kuning langsung ambil 24 di [3,6] atau [5,3]!',
          rf: 8, yf: 8, red: [[0, 0]], yel: [],
          highlights: [{ r: 0, c: 0, kind: 'bad' }, { r: 2, c: 5, kind: 'good' }, { r: 4, c: 2, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm4_l4_c1',
          type: 'move',
          prompt: 'Merah mulai 7×6=42 [6,7]. Pilih balasan Kuning yang langsung ke tengah!',
          hint: 'Pindah 6 ke 5 untuk isi 35 di [5,6].',
          player: 2, rf: 7, yf: 6, turn: 2,
          red: [[5, 6]], yel: [],
          solution: { factor: 5, r: 4, c: 5 },
          ok: 'Tepat! 35 [5,6] langsung menguasai tengah!',
          fail: 'Klik kotak 35 di baris 5 kolom 6 ya.'
        },
        {
          id: 'm4_l4_c2',
          type: 'move',
          prompt: 'Merah mulai di pojok 8×8=64 [1,1]. Sebagai Kuning, ambil salah satu kotak 24 di tengah ([3,6] atau [5,3])!',
          hint: '3×8=24 ada di [3,6] atau [5,3].',
          player: 2, rf: 8, yf: 8, turn: 2,
          red: [[0, 0]], yel: [],
          acceptCoords: [[2, 5], [4, 2]],
          solution: { factor: 3, r: 4, c: 2 },
          ok: 'Bagus! Kamu langsung menang posisi di tengah!',
          fail: 'Pilih kotak 24 di [5,3] atau [3,6] (3×8) ya.'
        }
      ]
    },

    // ═══════════════════════════════════════════════════════════════════════
    // BAGIAN 5: MENANG DI AKHIR PERMAINAN
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: 'm5_l1',
      moduleId: 'mod_5',
      num: 17,
      title: 'Aturan Hitungan Giliran 20',
      readTime: '3 mnt',
      coreIdea: 'Di lomba UNESA, kalau sampai Giliran 20 belum ada yang bikin 4 berbaris, permainan berhenti dan dihitung siapa yang punya garis 3 berbaris PALING BANYAK!',
      keyPoints: [
        'Bentuk T, +, atau L dihitung terpisah (1 pion boleh ikut 2 garis!).',
        'Garis 3 berbaris yang terhalang lawan tetap dapat +1 poin!',
        'Kalau skornya masih seri (sama banyak), permainan lanjut terus sampai ada 4 berbaris atau semua pion habis.'
      ],
      commonMistake: 'Baru menghitung 3 berbaris di Giliran 19. Mulai hitung dari Giliran 14 ya!',
      takeaway: 'Coba nyalakan tombol "3-Deret" saat latihan supaya gampang melihat garis miring!',
      demo: [
        {
          caption: 'Garis miring sering tidak kelihatan! Kuning punya [3,6]-[4,7]-[5,8] (1 poin). Kalau tambah [6,7], jadi 2 poin!',
          rf: 7, yf: 8, red: [[4, 1], [4, 2], [4, 3]], yel: [[2, 5], [3, 6], [4, 7], [3, 8]],
          highlights: [{ r: 5, c: 6, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm5_l1_c1',
          type: 'quiz',
          prompt: 'Setelah Giliran 20 selesai, Merah punya 2 garis 3 berbaris dan Kuning punya 3 (belum ada 4 berbaris). Apa yang terjadi?',
          hint: 'Apakah skornya sama atau beda?',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: 'Lanjut ke Giliran 21 karena pion masih sisa', correct: false },
            { text: 'Kuning langsung menang 3 lawan 2!', correct: true },
            { text: 'Hasilnya seri', correct: false },
            { text: 'Merah dapat 1 giliran lagi', correct: false }
          ],
          ok: 'Betul! Kalau skornya beda setelah Giliran 20, permainan langsung selesai!',
          fail: 'Tidak lanjut ya! Permainan cuma lanjut kalau skornya masih SERI.'
        },
        {
          id: 'm5_l1_c2',
          type: 'quiz',
          prompt: 'Mulai giliran berapa sebaiknya kamu mulai menghitung skor 3 berbaris?',
          hint: 'Kira-kira 6 giliran sebelum Giliran 20.',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: 'Giliran 20 saja', correct: false },
            { text: 'Mulai Giliran 14', correct: true },
            { text: 'Giliran 1', correct: false },
            { text: 'Tidak usah dihitung', correct: false }
          ],
          ok: 'Pintar! Mulai Giliran 14 kamu masih punya cukup waktu untuk mengejar skor.',
          fail: 'Mulailah dari Giliran 14 supaya tidak terlambat ya!'
        }
      ]
    },
    {
      id: 'm5_l2',
      moduleId: 'mod_5',
      num: 18,
      title: 'Langkah Penentu di Giliran 20',
      readTime: '3 mnt',
      coreIdea: 'Kuning jalan terakhir di Giliran 20. Jadi di Giliran 20, Kuning tidak usah takut memberi angka berbahaya ke Merah, ASALKAN langkah Kuning bikin skor 3 berbaris jadi unggul. Karena permainan langsung selesai!',
      keyPoints: [
        'Di Giliran 19, Merah harus mencegah Kuning menambah 3 berbaris.',
        'Di Giliran 20, kalau Kuning unggul (misal 2 lawan 1), Merah tidak dapat Giliran 21!',
        'Sama juga di Giliran 32 (saat semua pion habis).'
      ],
      commonMistake: 'Takut ambil langkah menang di Giliran 20 karena takut lawan menang di Giliran 21 (padahal tidak ada Giliran 21!).',
      takeaway: 'Di Giliran 20, unggul 3 berbaris = langsung menang! Lawan tidak jalan lagi!',
      demo: [
        {
          caption: 'Contoh nyata! Giliran 20, skor seri 1-1. Merah butuh 12 [5,1] kalau Kuning pindah ke 6.',
          rf: 7, yf: 8,
          red: [[0, 1], [1, 1], [1, 3], [3, 1], [3, 3], [3, 4], [4, 1], [4, 2], [4, 3]],
          yel: [[0, 3], [0, 7], [2, 5], [3, 6], [3, 8], [4, 7], [7, 6], [7, 7], [8, 1]],
          highlights: [{ r: 4, c: 0, kind: 'bad' }, { r: 5, c: 6, kind: 'good' }]
        },
        {
          caption: 'Kuning tetap isi 42 (6×7) di [6,7]! Garis miring (4,9)-(5,8)-(6,7) bikin skor jadi 2-1. Kuning langsung menang!',
          rf: 7, yf: 6,
          red: [[0, 1], [1, 1], [1, 3], [3, 1], [3, 3], [3, 4], [4, 1], [4, 2], [4, 3]],
          yel: [[0, 3], [0, 7], [2, 5], [3, 6], [3, 8], [4, 7], [7, 6], [7, 7], [8, 1], [5, 6]],
          highlights: [{ r: 3, c: 8, kind: 'good' }, { r: 4, c: 7, kind: 'good' }, { r: 5, c: 6, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm5_l2_c1',
          type: 'move',
          prompt: 'Giliran 20 (terakhir)! Skor seri 1-1. Patokan Merah 7, kamu (Kuning) di 8. Ayo menang 2-1 dengan bikin garis miring baru! Jangan takut sama 12!',
          hint: 'Klik kotak 42 (6×7) di baris 6 kolom 7 yang menyambung miring dengan [4,9] dan [5,8].',
          player: 2, rf: 7, yf: 8, turn: 20,
          red: [[0, 1], [1, 1], [1, 3], [3, 1], [3, 3], [3, 4], [4, 1], [4, 2], [4, 3]],
          yel: [[0, 3], [0, 7], [2, 5], [3, 6], [3, 8], [4, 7], [7, 6], [7, 7], [8, 1]],
          solution: { factor: 6, r: 5, c: 6 },
          ok: 'Hebat banget! 42 di [6,7] bikin skor 2-1 dan permainan langsung selesai!',
          fail: 'Klik kotak 42 di baris 6 kolom 7 ya.'
        },
        {
          id: 'm5_l2_c2',
          type: 'move',
          prompt: 'Giliran 32 (pion terakhir habis)! Skor Merah 3 vs Kuning 2. Patokan Merah 2, kamu (Kuning) di 9. Ayo samakan skor jadi 3-3 di [2,1]!',
          hint: '2×2=4 di baris 2 kolom 1 menyambung [1,1] dan [3,1]!',
          player: 2, rf: 2, yf: 9, turn: 32,
          red: [[0, 1], [0, 8], [1, 1], [1, 2], [1, 3], [2, 4], [3, 1], [3, 3], [3, 4], [4, 1], [4, 2], [4, 3], [6, 2], [6, 6], [7, 2]],
          yel: [[0, 0], [0, 3], [0, 7], [1, 6], [2, 0], [2, 5], [2, 8], [3, 6], [3, 8], [4, 0], [4, 7], [6, 4], [7, 6], [7, 7], [8, 1]],
          solution: { factor: 2, r: 1, c: 0 },
          ok: 'Keren! 2×2=4 di [2,1] bikin skor seri 3-3!',
          fail: 'Klik angka 4 di baris 2 kolom 1 ya.'
        }
      ],
      sparring: { humanColor: 'yellow', turnCount: 20, rf: 7, yf: 8, red: [[0, 1], [1, 1], [1, 3], [3, 1], [3, 3], [3, 4], [4, 1], [4, 2], [4, 3]], yel: [[0, 3], [0, 7], [2, 5], [3, 6], [3, 8], [4, 7], [7, 6], [7, 7], [8, 1]] }
    },
    {
      id: 'm5_l3',
      moduleId: 'mod_5',
      num: 19,
      title: 'Taktik Diam (Tahan Pion)',
      readTime: '2 mnt',
      coreIdea: 'Kalau SEMUA angka lain bikin kamu langsung kalah 4 berbaris, dan pelanggaranmu masih 0, kamu boleh sengaja diam! Memang kena +2 pelanggaran dan 1 pion hangus, tapi kamu tidak langsung kalah!',
      keyPoints: [
        'Batas pelanggaran adalah 3 (kalau kena 3 langsung kalah).',
        'Jadi taktik diam cuma boleh dipakai SATU KALI dalam 1 laga (0 -> 2).',
        'Pakai cuma kalau benar-benar tidak ada jalan keluar lain!'
      ],
      commonMistake: 'Memakai diam padahal masih ada 1 angka aman yang bisa dipilih.',
      takeaway: 'Diam itu seperti tombol darurat: selamatkan diri dulu saat semua jalan buntu!',
      demo: [
        {
          caption: 'Semua jalan buntu! Merah butuh 1, 12, 40, atau 81. Pion Kuning di 7. Kalau Kuning pindah ke angka mana pun, langsung kalah!',
          rf: 7, yf: 7,
          red: [[4, 1], [4, 2], [4, 3], [5, 1], [7, 1], [8, 1], [5, 8], [6, 8], [7, 8]],
          yel: [[0, 0], [0, 4], [1, 6], [2, 2], [6, 4], [7, 3], [8, 5]],
          highlights: [{ r: 4, c: 0, kind: 'gap' }, { r: 4, c: 4, kind: 'gap' }, { r: 6, c: 1, kind: 'gap' }, { r: 4, c: 8, kind: 'gap' }]
        }
      ],
      challenges: [
        {
          id: 'm5_l3_c1',
          type: 'standstill',
          prompt: 'Merah butuh 1, 12, 40, atau 81! Patokan Merah 7, pionmu (Kuning) di 7. Apa keputusan terbaikmu?',
          hint: 'Semua angka 1-9 selain 7 bikin Merah langsung menang! Pakai tombol Pilih Diam.',
          player: 2, rf: 7, yf: 7, turn: 14,
          red: [[4, 1], [4, 2], [4, 3], [5, 1], [7, 1], [8, 1], [5, 8], [6, 8], [7, 8]],
          yel: [[0, 0], [0, 4], [1, 6], [2, 2], [6, 4], [7, 3], [8, 5]],
          ok: 'Brilian! Tetap diam di 7 adalah satu-satunya cara supaya tidak langsung kalah!',
          fail: 'Setiap angka lain bikin Merah langsung menang! Tekan tombol Pilih Diam ya.'
        },
        {
          id: 'm5_l3_c2',
          type: 'quiz',
          prompt: 'Kalau pelanggaranmu sudah 2, bolehkah kamu diam lagi?',
          hint: 'Batas pelanggaran maksimal adalah 3.',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: 'Boleh, tidak ada batas', correct: false },
            { text: 'Tidak boleh! 2 + 2 = 4, kamu langsung kalah', correct: true },
            { text: 'Boleh kalau pion masih banyak', correct: false },
            { text: 'Boleh di akhir laga', correct: false }
          ],
          ok: 'Betul! Kalau pelanggaran sudah 3 atau lebih, langsung kalah!',
          fail: 'Diam menambah +2 pelanggaran. Kalau sudah 2, jadi 4 dan langsung kalah!'
        }
      ]
    },
    {
      id: 'm5_l4',
      moduleId: 'mod_5',
      num: 20,
      title: 'Cerita Laga Final UNESA 2026',
      readTime: '3 mnt',
      coreIdea: 'Ayo lihat momen seru dari Final UNESA 2026! Merah cepat bikin 3 berbaris di baris 5 (4, 24, 18). Di Giliran 6, Kuning salah pilih karena pindah ke angka 6!',
      keyPoints: [
        'Di Giliran 6, Merah mau menang di 12 [5,1] atau 1 [5,5].',
        'Di laga asli, Kuning pindah ke 6 (6×9=54), jadi Merah langsung menang 2×6=12 di [5,1]!',
        'Harusnya Kuning pindah ke 8 (8×9=72) atau 7 (7×9=63) supaya 12 dan 1 aman!'
      ],
      commonMistake: 'Tergoda mengambil kotak bagus di tengah (54 [4,5]), padahal angkanya (6) bikin lawan langsung menang.',
      takeaway: 'Selamat! Kamu sudah tamat semua 20 bab! Ayo terus berlatih dan ikut lomba dengan percaya diri!',
      demo: [
        {
          caption: 'Posisi Final UNESA 2026 setelah Giliran 5. Merah butuh 12 [5,1] atau 1 [5,5].',
          rf: 9, yf: 2,
          red: [[4, 3], [4, 2], [4, 1]],
          yel: [[0, 7], [2, 5]],
          highlights: [{ r: 4, c: 0, kind: 'gap' }, { r: 4, c: 4, kind: 'gap' }]
        },
        {
          caption: 'Di laga asli, Kuning pilih 54 (6×9) di [4,5]. Salah! Angka 6 bikin Merah bisa ambil 12 (2×6).',
          rf: 9, yf: 6,
          red: [[4, 3], [4, 2], [4, 1]],
          yel: [[0, 7], [2, 5], [3, 4]],
          highlights: [{ r: 3, c: 4, kind: 'bad' }, { r: 4, c: 0, kind: 'gap' }],
          arrows: [{ from: [3, 4], to: [4, 0], color: 'red' }]
        },
        {
          caption: 'Harusnya Kuning pindah ke 8 (8×9=72 di [7,7]) supaya selamat!',
          rf: 9, yf: 8,
          red: [[4, 3], [4, 2], [4, 1]],
          yel: [[0, 7], [2, 5], [6, 6]],
          highlights: [{ r: 6, c: 6, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm5_l4_c1',
          type: 'move',
          prompt: 'Ubah cerita Final UNESA 2026! Kamu Kuning (patokan Merah 9, pionmu 2). Jangan main 54! Pilih angka aman dari 12 dan 1.',
          hint: 'Pilih 5, 7, 8, atau 9 (misalnya 8×9=72 di [7,7]).',
          player: 2, rf: 9, yf: 2, turn: 6,
          red: [[4, 3], [4, 2], [4, 1]],
          yel: [[0, 7], [2, 5]],
          acceptFactors: [5, 7, 8, 9],
          solution: { factor: 8, r: 6, c: 6 },
          ok: 'Hebat! Kamu berhasil menyelamatkan Final UNESA 2026!',
          fail: 'Ups, salah seperti di laga asli! Angka itu masih bisa bikin 12 atau 1.'
        },
        {
          id: 'm5_l4_c2',
          type: 'move',
          prompt: 'Sekarang kamu jadi Merah! Kuning baru saja pindah ke angka 6. Ayo langsung menang Final UNESA 2026!',
          hint: '2×6=12 ada di baris 5 kolom 1!',
          player: 1, rf: 9, yf: 6, turn: 7,
          red: [[4, 3], [4, 2], [4, 1]],
          yel: [[0, 7], [2, 5], [3, 4]],
          solution: { factor: 2, r: 4, c: 0 },
          ok: 'Juara! 2×6=12 di [5,1] langsung menang Final UNESA 2026!',
          fail: 'Klik kotak 12 di baris 5 kolom 1 untuk menang!'
        }
      ],
      sparring: { humanColor: 'yellow', turnCount: 6, rf: 9, yf: 2, red: [[4, 3], [4, 2], [4, 1]], yel: [[0, 7], [2, 5]] }
    }
  ]
};
