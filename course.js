/**
 * Akademi LRPenguin: Kurikulum Interaktif 5 Modul, 20 Bab (Aturan UNESA 2026)
 * Dirancang mengikuti 5 pilar kursus catur modern (Chess.com Lessons, Lichess Study, Chessable):
 * 1. Peta tingkat keterampilan (Pemula -> Master)
 * 2. Konsep ringkas bertahap + demo papan interaktif (Belajar)
 * 3. Latihan aktif dengan umpan balik seketika (Praktik: move, quiz, standstill)
 * 4. Pengulangan berjarak / Spaced Repetition (SRS: 1 -> 3 -> 7 -> 21 hari)
 * 5. Transisi langsung ke sparring lawan Apex
 */
window.LRPAcademy = {
  modules: [
    {
      id: 'mod_1',
      num: 1,
      title: 'Peta Papan 9×9 dan Pondasi',
      level: 'Pemula',
      eloRange: '800-1200',
      targetElo: 1100,
      desc: 'Pahami hukum faktor, letak angka strategis, kepadatan pusat 5×5, dan perbedaan angka multi-faktor dengan angka jangkar aman.'
    },
    {
      id: 'mod_2',
      num: 2,
      title: 'Taktik Serangan dan Garpu',
      level: 'Klub',
      eloRange: '1200-1600',
      targetElo: 1400,
      desc: 'Bangun ancaman deret tiga terbuka, garpu dua celah, persimpangan (+, T, V, L), dan langkah paksa untuk mengendalikan tempo.'
    },
    {
      id: 'mod_3',
      num: 3,
      title: 'Pertahanan dan Putus Faktor',
      level: 'Semifinalis',
      eloRange: '1600-1800',
      targetElo: 1700,
      desc: 'Kuasai seni memutus jalur faktor lawan menggunakan angka prima dan besar, menjinakkan garpu ganda, dan kebiasaan anti-blunder 7 detik.'
    },
    {
      id: 'mod_4',
      num: 4,
      title: 'Strategi Pembukaan Merah dan Kuning',
      level: 'Finalis UNESA',
      eloRange: '1800-2000',
      targetElo: 1900,
      desc: 'Pelajari pembukaan teratas hasil uji tanding Apex, cara bertahan sebagai Pemain 2 (Kuning), dan jebakan pasangan faktor di Giliran 1.'
    },
    {
      id: 'mod_5',
      num: 5,
      title: 'Babak Akhir, Tiebreak G20, dan Pro',
      level: 'Master',
      eloRange: '2100+',
      targetElo: 2200,
      desc: 'Menangkan perhitungan tiebreak Giliran 20, kuasai paritas langkah 19-20, pahami pengorbanan pion (diam), dan bedah partai Final UNESA.'
    }
  ],

  lessons: [
    // ═══════════════════════════════════════════════════════════════════════
    // MODUL 1: PETA PAPAN 9x9 & PONDASI
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: 'm1_l1',
      moduleId: 'mod_1',
      num: 1,
      title: 'Hukum Faktor dan Pion Kunci',
      readTime: '3 mnt',
      coreIdea: 'Di Rumah Perkalian, kamu tidak bebas memilih sembarang kotak kosong. Setelah Giliran 1, pion lawan menjadi angka kunci yang diam, dan kamu wajib menggeser pionmu sendiri ke angka baru (1 sampai 9).',
      keyPoints: [
        'Pion lawan = angka kunci. Setiap kotak yang boleh kamu isi wajib habis dibagi angka kunci tersebut.',
        'Pionmu sendiri wajib berpindah ke angka lain (tidak boleh diam di angka yang sama).',
        'Saat kamu memindahkan pionmu ke angka baru, angka itu otomatis menjadi kunci untuk giliran lawan berikutnya.',
        'Karena itu, setiap langkah selalu punya dua tugas: mengisi kotak yang bagus DAN memberi angka kunci yang aman.'
      ],
      commonMistake: 'Hanya melihat kotak mana yang ingin diisi, lalu lupa memeriksa angka kunci yang ditinggalkan untuk lawan.',
      takeaway: 'Sebelum mengklik kotak, selalu tanyakan: "Jika aku pindah ke faktor X, angka berbahaya apa yang habis dibagi X?"',
      demo: [
        {
          caption: 'Merah membuka dengan 35 (5×7) di [5,6]. Pion Merah di 5, pion Kuning di 7.',
          rf: 5, yf: 7, red: [[4, 5]], yel: [],
          highlights: [{ r: 4, c: 5, kind: 'good' }]
        },
        {
          caption: 'Sekarang giliran Kuning. Pion Merah (5) terkunci! Kuning wajib menggeser pionnya dari 7 ke angka lain, sehingga hanya kelipatan 5 yang sah.',
          rf: 5, yf: 7, red: [[4, 5]], yel: [],
          highlights: [{ r: 4, c: 6, kind: 'good' }, { r: 5, c: 2, kind: 'good' }, { r: 5, c: 3, kind: 'good' }, { r: 4, c: 5, kind: 'bad' }]
        },
        {
          caption: 'Kuning geser 7 ke 5 dan mengisi 25 (5×5) di [6,4]. Kini 5 menjadi kunci baru untuk Merah.',
          rf: 5, yf: 5, red: [[4, 5]], yel: [[5, 3]],
          highlights: [{ r: 5, c: 3, kind: 'good' }],
          arrows: [{ from: [4, 5], to: [5, 3], color: 'green' }]
        }
      ],
      challenges: [
        {
          id: 'm1_l1_c1',
          type: 'move',
          prompt: 'Kunci Kuning di 4. Pionmu (Merah) di 1. Pilih kotak 24 (6×4) di tengah [5,3].',
          hint: 'Cari angka 24 pada baris 5 kolom 3. Pion Merah akan geser dari 1 ke 6.',
          player: 1, rf: 1, yf: 4, turn: 3,
          red: [[4, 3]], yel: [[0, 7]],
          solution: { factor: 6, r: 4, c: 2 },
          ok: 'Tepat! 6×4=24 di [5,3]. Kini pion Merah berada di 6 dan mengunci giliran Kuning.',
          fail: 'Coba lagi. Cari kotak 24 di baris 5 kolom 3 (tepat di kiri angka 4).'
        },
        {
          id: 'm1_l1_c2',
          type: 'quiz',
          prompt: 'Jika Merah berada di faktor 6 dan Kuning di faktor 4 (giliran Merah), manakah langkah yang TIDAK sah?',
          hint: 'Ingat: pion sendiri tidak boleh tetap di angka 6.',
          red: [[4, 3]], yel: [[2, 5]], rf: 6, yf: 4,
          options: [
            { text: 'Merah geser 6 ke 7 (7×4 = 28)', correct: false },
            { text: 'Merah tetap di 6 (6×4 = 24)', correct: true },
            { text: 'Merah geser 6 ke 2 (2×4 = 8)', correct: false },
            { text: 'Merah geser 6 ke 9 (9×4 = 36)', correct: false }
          ],
          ok: 'Benar! Kamu wajib memindahkan pion faktormu sendiri ke angka berbeda setiap giliran.',
          fail: 'Belum tepat. Periksa lagi aturan bahwa pion sendiri tidak boleh diam di angka yang sama.'
        }
      ]
    },
    {
      id: 'm1_l2',
      moduleId: 'mod_1',
      num: 2,
      title: 'Jantung 5×5 dan Kepadatan Papan',
      readTime: '4 mnt',
      coreIdea: 'Tidak semua kotak 9×9 bernilai sama. Satu pion di area tengah 5×5 (baris 3-7, kolom 3-7) bisa membentuk deret empat ke 4 arah sekaligus, sedangkan pion di pojok hanya punya sedikit jalur.',
      keyPoints: [
        'Area 5×5 tengah (baris 3-7, kolom 3-7) adalah medan perang utama di 10 giliran pertama.',
        'Angka 1 di [5,5] adalah tepat titik pusat papan, dikelilingi 4, 35, 8, 54, 21, 25, 14, dan 42.',
        'Kotak pojok seperti 64 [1,1], 8 [1,9], 10 [9,1], dan 12 [9,9] sangat lambat untuk membuat garpu.',
        'Menguasai 4 sampai 5 kotak di pusat 5×5 hampir selalu menjamin keunggulan deret tiga di Giliran 20.'
      ],
      commonMistake: 'Terburu-buru mengisi angka yang sama di pinggir papan (misal 24 di [1,2]) padahal salinan 24 di tengah ([5,3] atau [3,6]) masih kosong.',
      takeaway: 'Ketika sebuah hasil kali punya beberapa kotak kosong, selalu pilih salinan yang paling dekat ke pusat 5×5.',
      demo: [
        {
          caption: 'Lihat 4 salinan angka 24 di papan: [1,2], [3,6], [3,9], dan [5,3].',
          rf: 6, yf: 4, red: [], yel: [],
          highlights: [{ r: 0, c: 1, kind: 'bad' }, { r: 2, c: 8, kind: 'bad' }, { r: 2, c: 5, kind: 'good' }, { r: 4, c: 2, kind: 'good' }]
        },
        {
          caption: '[5,3] dan [3,6] berada di dalam jantung 5×5. Keduanya langsung membuka 12+ jalur deret empat.',
          rf: 6, yf: 4, red: [[4, 2]], yel: [[2, 5]],
          highlights: [{ r: 4, c: 2, kind: 'good' }, { r: 2, c: 5, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm1_l2_c1',
          type: 'move',
          prompt: 'Ada 4 kotak angka 18 di papan. Kuning (kunci Merah di 9, pionmu di 1) bisa main 2×9=18. Pilih salinan 18 yang PALING dekat ke tengah (baris 3-7, kolom 2-7).',
          hint: 'Bandingkan [1,6], [2,3], [5,2], dan [8,7]. Salinan di baris 5 kolom 2 paling dekat dengan pusat 5×5.',
          player: 2, rf: 9, yf: 1, turn: 2,
          red: [[3, 4]], yel: [],
          acceptCoords: [[4, 1], [1, 2]],
          solution: { factor: 2, r: 4, c: 1 },
          ok: 'Tepat! Salinan di dekat pusat jauh lebih fleksibel daripada [1,6] atau [8,7] di tepi.',
          fail: 'Itu masih di pinggir atau bukan 18. Coba [5,2] atau [2,3].'
        },
        {
          id: 'm1_l2_c2',
          type: 'quiz',
          prompt: 'Berapa banyak salinan angka 20 yang ada di seluruh papan UNESA 9×9?',
          hint: 'Periksa baris 2 kolom 5. Apakah ada 20 di tempat lain?',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: 'Hanya 1 (di [2,5])', correct: true },
            { text: '2 salinan', correct: false },
            { text: '3 salinan', correct: false },
            { text: '4 salinan', correct: false }
          ],
          ok: 'Benar! Hanya ada 6 angka tunggal di papan: 1, 20, 25, 49, 64, dan 81.',
          fail: 'Ternyata 20 hanya muncul 1 kali, tepat di [2,5]!'
        }
      ]
    },
    {
      id: 'm1_l3',
      moduleId: 'mod_1',
      num: 3,
      title: 'Angka Emas: 6, 8, 12, 18, dan 24',
      readTime: '4 mnt',
      coreIdea: 'Lima angka muncul tepat 4 kali di papan UNESA: 6, 8, 12, 18, dan 24. Angka 12, 18, dan 24 juga punya empat faktor pembentuk berbeda, sehingga paling mudah dicapai untuk menang.',
      keyPoints: [
        '12 bisa dibentuk dari faktor {2, 3, 4, 6} (4 kotak: [5,1], [5,8], [7,6], [9,9]).',
        '18 bisa dibentuk dari faktor {2, 3, 6, 9} (4 kotak: [1,6], [2,3], [5,2], [8,7]).',
        '24 bisa dibentuk dari faktor {3, 4, 6, 8} (4 kotak: [1,2], [3,6], [3,9], [5,3]).',
        'Karena faktor pembentuknya banyak, celah 12 atau 24 sangat sulit diputus dan jadi senjata serangan terbaik.'
      ],
      commonMistake: 'Meninggalkan ancaman lawan di celah 12 lalu mengira faktor 3 atau 4 aman. Padahal 12 = 2×6 = 3×4!',
      takeaway: 'Hafalkan: celah 12, 18, dan 24 mengunci hampir separuh jalur faktor (4 dari 9 angka).',
      demo: [
        {
          caption: 'Perhatikan 12 [5,1]. Faktor yang bisa membentuk 12 adalah 2, 3, 4, dan 6.',
          rf: 4, yf: 1, red: [[4, 1], [4, 2], [4, 3]], yel: [],
          highlights: [{ r: 4, c: 0, kind: 'gap' }, { r: 4, c: 1, kind: 'good' }, { r: 4, c: 2, kind: 'good' }, { r: 4, c: 3, kind: 'good' }]
        },
        {
          caption: 'Jika celahmu adalah 12, lawan terpaksa menghindari 2, 3, 4, dan 6 sekaligus!',
          rf: 4, yf: 1, red: [[4, 1], [4, 2], [4, 3]], yel: [],
          highlights: [{ r: 4, c: 0, kind: 'gap' }]
        }
      ],
      challenges: [
        {
          id: 'm1_l3_c1',
          type: 'quiz',
          prompt: 'Faktor mana saja yang bisa membentuk angka 12 (dengan angka 1 sampai 9)?',
          hint: 'Cari semua pasangan a × b = 12 dengan a, b antara 1 dan 9.',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: '2, 3, 4, dan 6', correct: true },
            { text: '1, 2, 3, 4, dan 6', correct: false },
            { text: '3, 4, dan 6 saja', correct: false },
            { text: '2, 4, 6, dan 8', correct: false }
          ],
          ok: 'Tepat! 1 tidak termasuk karena 1×12=12 dan 12 tidak ada di jalur faktor.',
          fail: 'Ingat jalur faktor hanya 1 sampai 9, jadi hanya 2×6 dan 3×4.'
        },
        {
          id: 'm1_l3_c2',
          type: 'move',
          prompt: 'Merah mengancam 12 [5,1]. Giliran Kuning (kunci Merah di 3, pionmu di 2). Tutup langsung celah 12 dengan 4×3=12!',
          hint: 'Klik kotak 12 di baris 5 kolom 1.',
          player: 2, rf: 3, yf: 2, turn: 6,
          red: [[4, 1], [4, 2], [4, 3]], yel: [[0, 0], [8, 8]],
          solution: { factor: 4, r: 4, c: 0 },
          ok: 'Bagus! Celah 12 langsung tertutup rapat oleh pion Kuning.',
          fail: 'Klik kotak 12 di baris 5 kolom 1 untuk menutup ancaman deret empat Merah.'
        }
      ]
    },
    {
      id: 'm1_l4',
      moduleId: 'mod_1',
      num: 4,
      title: 'Angka Jangkar Aman: Kuadrat dan Prima',
      readTime: '4 mnt',
      coreIdea: 'Berbeda dengan 12 dan 24, angka kuadrat (1, 25, 49, 64, 81) dan bilangan prima (5, 7) hanya punya 1 pasangan faktor. Ini menjadikannya celah yang sulit dijangkau lawan, sekaligus faktor kunci yang aman.',
      keyPoints: [
        '1 (1×1), 25 (5×5), 49 (7×7), 64 (8×8), dan 81 (9×9) hanya bisa diisi jika lawan memberimu tepat faktor akarnya.',
        'Angka 7 adalah "tameng pertahanan" terbaik: 7 tidak bisa membagi 1, 12, 18, 24, 30, maupun 36.',
        'Angka 5 juga sangat aman melawan celah genap (12, 18, 24, 36), meski bisa membentuk 10, 15, 20, 25, 30, 35, 40, 45.',
        'Saat lawan punya ancaman di 25 atau 49, kamu tidak perlu panik menutupnya selama kamu menjauhi faktor 5 atau 7.'
      ],
      commonMistake: 'Membuang giliran menutup 49 [2,6] padahal lawan butuh tepat faktor 7 untuk mengambilnya.',
      takeaway: 'Celah 12/24 = bahaya tinggi (4 faktor). Celah 25/49/81 = bahaya rendah (1 faktor).',
      demo: [
        {
          caption: 'Lima angka kuadrat tunggal di papan: 1 [5,5], 25 [6,4], 49 [2,6], 64 [1,1], 81 [5,9].',
          rf: null, yf: null, red: [], yel: [],
          highlights: [{ r: 4, c: 4, kind: 'good' }, { r: 5, c: 3, kind: 'good' }, { r: 1, c: 5, kind: 'good' }, { r: 0, c: 0, kind: 'good' }, { r: 4, c: 8, kind: 'good' }]
        },
        {
          caption: 'Di [2,4]=56, [3,4]=28, [4,4]=8, [5,4]=4, Merah mengancam 25 [6,4] (hanya faktor 5!). Selama Kuning tidak ke 5, Merah tidak bisa menang di 25.',
          rf: 7, yf: 8, red: [[2, 3], [3, 3], [4, 3]], yel: [[1, 3]],
          highlights: [{ r: 5, c: 3, kind: 'gap' }]
        }
      ],
      challenges: [
        {
          id: 'm1_l4_c1',
          type: 'move',
          prompt: 'Merah mengancam 24 [5,3]. Kunci Merah di 9, pionmu (Kuning) di 2. Pilih faktor 7 (7×9=63) agar 24 benar-benar aman dari Merah.',
          hint: '7 tidak bisa membagi 24. Klik salah satu kotak 63 ([3,1] atau [6,6]).',
          player: 2, rf: 9, yf: 2, turn: 6,
          red: [[4, 3], [4, 4], [4, 5]], yel: [[0, 0], [8, 8]],
          acceptFactors: [7],
          solution: { factor: 7, r: 5, c: 5 },
          ok: 'Tepat! 24 tidak habis dibagi 7. Faktor 7 memutus ancaman 24 dengan bersih.',
          fail: 'Pilih angka 63 (7×9) di [6,6] atau [3,1] untuk mengunci Merah di faktor 7.'
        },
        {
          id: 'm1_l4_c2',
          type: 'quiz',
          prompt: 'Manakah faktor yang PALING banyak tidak bisa membagi angka 12, 18, 24, dan 36?',
          hint: 'Coba bagi 12, 18, 24, dan 36 dengan masing-masing pilihan.',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: 'Faktor 6', correct: false },
            { text: 'Faktor 4', correct: false },
            { text: 'Faktor 7', correct: true },
            { text: 'Faktor 3', correct: false }
          ],
          ok: 'Benar! Tidak satu pun dari 12, 18, 24, atau 36 yang habis dibagi 7.',
          fail: 'Angka 7 tidak membagi 12, 18, 24, maupun 36. Faktor 6 dan 3 justru membagi keempatnya.'
        }
      ]
    },

    // ═══════════════════════════════════════════════════════════════════════
    // MODUL 2: TAKTIK SERANGAN & GARPU
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: 'm2_l1',
      moduleId: 'mod_2',
      num: 5,
      title: 'Deret Tiga Terbuka vs Tertutup',
      readTime: '3 mnt',
      coreIdea: 'Deret tiga tertutup (satu ujung diblokir pion lawan atau tepi papan) hanya menciptakan 1 celah menang. Deret tiga terbuka (kedua ujung kosong) langsung menciptakan 2 celah menang sekaligus.',
      keyPoints: [
        'Selalu periksa kedua ujung sebelum memperpanjang deret dua menjadi deret tiga.',
        'Deret tiga yang sudah diblokir kedua ujungnya (mati) tidak bisa menang deret empat, TETAPI tetap dihitung +1 di tiebreak Giliran 20!',
        'Deret tiga dengan celah di tengah (misal X-X-_-X) sering terlewat mata lawan saat panik di jendela 7 detik.'
      ],
      commonMistake: 'Mengejar deret tiga yang ujungnya sudah buntu tepi papan di awal laga, padahal ada jalur terbuka di tengah.',
      takeaway: 'Di Giliran 1-14 kejar deret tiga terbuka. Di Giliran 15-20, bahkan deret tiga tertutup tetap bernilai poin tiebreak.',
      demo: [
        {
          caption: 'Merah di [4,4] dan [5,4]. Jika menambah [3,4]=28, kedua ujung [2,4]=56 dan [6,4]=25 sama-sama terbuka!',
          rf: 3, yf: 4, red: [[3, 3], [4, 3]], yel: [[0, 7]],
          highlights: [{ r: 2, c: 3, kind: 'good' }, { r: 1, c: 3, kind: 'gap' }, { r: 5, c: 3, kind: 'gap' }],
          arrows: [{ from: [2, 3], to: [1, 3], color: 'green' }, { from: [2, 3], to: [5, 3], color: 'green' }]
        }
      ],
      challenges: [
        {
          id: 'm2_l1_c1',
          type: 'move',
          prompt: 'Buat deret tiga terbuka tegak di kolom 4! Kunci Kuning di 4, pionmu (Merah) di 3.',
          hint: 'Cari kelipatan 4 tepat di atas [4,4] (baris 3 kolom 4).',
          player: 1, rf: 3, yf: 4, turn: 5,
          red: [[3, 3], [4, 3]], yel: [[0, 7], [7, 7]],
          solution: { factor: 7, r: 2, c: 3 },
          ok: 'Sempurna! 7×4=28 di [3,4] membuka dua ujung: 56 [2,4] dan 25 [6,4].',
          fail: 'Klik kotak 28 di baris 3 kolom 4 untuk membentuk deret tiga terbuka.'
        },
        {
          id: 'm2_l1_c2',
          type: 'move',
          prompt: 'Buat deret tiga mendatar di baris 5! Merah punya [5,2]=18 dan [5,3]=24. Kunci Kuning di 4, pionmu di 6. Isi [5,1]=12 untuk mengancam [5,4]=4.',
          hint: 'Klik kotak 12 (3×4) di baris 5 kolom 1.',
          player: 1, rf: 6, yf: 4, turn: 5,
          red: [[4, 1], [4, 2]], yel: [[0, 0], [8, 8]],
          solution: { factor: 3, r: 4, c: 0 },
          ok: 'Tepat! 3×4=12 di [5,1] langsung mengancam 4 di [5,4] dan mengunci Kuning di faktor 3.',
          fail: 'Cari 12 (3×4) di [5,1] untuk membentuk deret tiga ke arah kanan.'
        }
      ]
    },
    {
      id: 'm2_l2',
      moduleId: 'mod_2',
      num: 6,
      title: 'Garpu Dua Ancaman (Double Threat)',
      readTime: '4 mnt',
      coreIdea: 'Garpu terjadi saat satu langkahmu menciptakan dua celah menang sekaligus. Karena lawan hanya bisa menutup 1 kotak per giliran, garpu sering memaksa kemenangan.',
      keyPoints: [
        'Garpu paling mematikan adalah dua celah yang gabungannya mengunci 6 sampai 8 faktor (misal 12 {2,3,4,6} + 35 {5,7}).',
        'Di catur kamu menyerang dua bidak; di LRP kamu menyerang dua celah deret empat sekaligus.',
        'Periksa juga: apakah garpumu tetap aman dari balasan instan lawan?'
      ],
      commonMistake: 'Membuat garpu tetapi pion faktor yang baru kamu tinggalkan langsung memberi lawan kemenangan deret empat.',
      takeaway: 'Sebelum memasang garpu, selalu pastikan lawan tidak punya menang 1 langkah!',
      demo: [
        {
          caption: 'Merah sudah punya [4,4], [5,4] (tegak) dan [5,3]. Menaruh [4,3]=8 membuka dua arah sekaligus.',
          rf: 3, yf: 4, red: [[3, 3], [4, 3], [4, 2]], yel: [[0, 7]],
          highlights: [{ r: 2, c: 3, kind: 'good' }, { r: 1, c: 3, kind: 'gap' }, { r: 5, c: 3, kind: 'gap' }]
        }
      ],
      challenges: [
        {
          id: 'm2_l2_c1',
          type: 'move',
          prompt: 'Ciptakan garpu dua ancaman di baris 5! Merah punya [5,3]=24 dan [5,4]=4. Kunci Kuning di 6, pionmu di 1. Mainkan 3×6=18 di [5,2].',
          hint: 'Klik 18 di baris 5 kolom 2 agar [5,1]=12 dan [5,5]=1 sama-sama terancam.',
          player: 1, rf: 1, yf: 6, turn: 7,
          red: [[4, 2], [4, 3], [2, 5]], yel: [[0, 0], [8, 8], [7, 1]],
          solution: { factor: 3, r: 4, c: 1 },
          ok: 'Mantap! Kini Merah mengancam 12 [5,1] dan 1 [5,5] sekaligus!',
          fail: 'Klik kotak 18 di baris 5 kolom 2.'
        },
        {
          id: 'm2_l2_c2',
          type: 'quiz',
          prompt: 'Jika garpumu mengancam 12 {2,3,4,6} dan 35 {5,7}, berapa banyak faktor yang HARUS dihindari lawan?',
          hint: 'Gabungkan {2,3,4,6} dan {5,7}.',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: '4 faktor', correct: false },
            { text: '5 faktor', correct: false },
            { text: '6 faktor (hanya 1, 8, 9 yang aman)', correct: true },
            { text: '7 faktor', correct: false }
          ],
          ok: 'Benar! Lawan hanya punya 1, 8, dan 9 yang tidak membagi 12 atau 35.',
          fail: 'Gabungan {2,3,4,6} + {5,7} = 6 faktor!'
        }
      ]
    },
    {
      id: 'm2_l3',
      moduleId: 'mod_2',
      num: 7,
      title: 'Persimpangan (+, T, V, dan L)',
      readTime: '4 mnt',
      coreIdea: 'Menurut aturan resmi UNESA 2026, setiap deret tiga dihitung terpisah walau berbagi satu pion. Artinya, satu pion di titik persimpangan bisa menambah 2 atau 3 poin deret tiga sekaligus!',
      keyPoints: [
        'Bentuk T atau + (silang): 5 pion bisa bernilai 2 deret tiga sekaligus.',
        'Bentuk bintang (mendatar + tegak + diagonal): satu pion pusat bisa bernilai 3 poin tiebreak!',
        'Selalu bangun kelompok pion yang saling terhubung daripada pion yang terpencar sendiri.'
      ],
      commonMistake: 'Menaruh pion terpisah jauh di sudut hanya karena angkanya besar, sehingga tidak menyumbang deret tiga.',
      takeaway: 'Satu pion di persimpangan bernilai dua kali lipat dari pion biasa.',
      demo: [
        {
          caption: 'Merah membentuk huruf T dengan [5,2]-[5,3]-[5,4] dan [3,4]-[4,4]-[5,4]. Walau hanya 5 pion, Merah punya 2 deret tiga!',
          rf: 4, yf: 1, red: [[4, 1], [4, 2], [4, 3], [2, 3], [3, 3]], yel: [],
          highlights: [{ r: 4, c: 3, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm2_l3_c1',
          type: 'quiz',
          prompt: 'Hitung jumlah deret tiga Merah pada bentuk huruf T di papan: [5,2]-[5,3]-[5,4] dan [3,4]-[4,4]-[5,4].',
          hint: 'Satu pion sudut [5,4] boleh dipakai bersama oleh baris 5 dan kolom 4.',
          red: [[4, 1], [4, 2], [4, 3], [2, 3], [3, 3]], yel: [], rf: 4, yf: 1,
          options: [
            { text: '1 deret tiga', correct: false },
            { text: '2 deret tiga', correct: true },
            { text: '3 deret tiga', correct: false },
            { text: '4 deret tiga', correct: false }
          ],
          ok: 'Benar! 1 mendatar + 1 tegak = 2 deret tiga.',
          fail: 'Ingat: persimpangan dihitung terpisah, jadi totalnya 2 deret tiga.'
        },
        {
          id: 'm2_l3_c2',
          type: 'move',
          prompt: 'Lengkapi huruf L di [5,4]! Merah punya [5,2], [5,3] dan [3,4], [4,4]. Kunci Kuning di 2, pionmu di 6. Isi [5,4]=4 untuk menambah 2 deret tiga sekaligus!',
          hint: 'Klik 4 di baris 5 kolom 4 (2×2=4).',
          player: 1, rf: 6, yf: 2, turn: 11,
          red: [[4, 1], [4, 2], [2, 3], [3, 3]], yel: [[0, 0], [0, 7], [8, 8], [7, 1]],
          solution: { factor: 2, r: 4, c: 3 },
          ok: 'Luar biasa! Satu langkah di [5,4] langsung menghasilkan 2 deret tiga sekaligus!',
          fail: 'Klik kotak 4 di baris 5 kolom 4.'
        }
      ]
    },
    {
      id: 'm2_l4',
      moduleId: 'mod_2',
      num: 8,
      title: 'Langkah Paksa dan Kontrol Tempo',
      readTime: '3 mnt',
      coreIdea: 'Jika kamu terus membuat ancaman deret tiga yang harus dijawab lawan, kamu memegang kendali (tempo). Lawan tidak punya kesempatan membangun serangannya sendiri.',
      keyPoints: [
        'Langkah paksa terbaik adalah yang memaksa lawan keluar ke faktor pinggir (seperti 8 atau 9) atau menutup celah yang tidak membantu deretnya.',
        'Jangan membuat ancaman kosong jika faktor yang kamu tinggalkan malah memberi lawan kotak pusat emas.'
      ],
      commonMistake: 'Bermain pasif saat unggul posisi sehingga lawan sempat membalikkan keadaan lewat garpu.',
      takeaway: 'Ancaman yang memaksa lawan bertahan adalah cara teraman untuk melindungi posisimu sendiri.',
      demo: [
        {
          caption: 'Dengan [3,4], [4,4], [5,4], Merah memaksa Kuning berhati-hati terhadap 56 (7×8) dan 25 (5×5).',
          rf: 7, yf: 4, red: [[2, 3], [3, 3], [4, 3]], yel: [[0, 7], [2, 5]],
          highlights: [{ r: 1, c: 3, kind: 'gap' }, { r: 5, c: 3, kind: 'gap' }]
        }
      ],
      challenges: [
        {
          id: 'm2_l4_c1',
          type: 'move',
          prompt: 'Selesaikan kemenangan 4 beruntun! Merah punya [3,4], [4,4], [5,4]. Kuning salah meninggalkan faktor 5. Pionmu (Merah) di 7.',
          hint: '5×5=25 di baris 6 kolom 4.',
          player: 1, rf: 7, yf: 5, turn: 9,
          red: [[2, 3], [3, 3], [4, 3]], yel: [[0, 7], [2, 5], [4, 5]],
          solution: { factor: 5, r: 5, c: 3 },
          ok: 'Menang! 5×5=25 menutup deret empat di kolom 4.',
          fail: 'Cari 25 di baris 6 kolom 4 untuk langsung menang!'
        },
        {
          id: 'm2_l4_c2',
          type: 'move',
          prompt: 'Kuning mengancam 45 [6,9] (5×9). Merah punya [1,2]=24, [2,2]=9, dan [4,2]=8. Kunci Kuning di 6, pionmu di 2. Langsung menang di [3,2]=30!',
          hint: 'Saat kamu bisa langsung menang, abaikan ancaman lawan! Klik 30 di [3,2].',
          player: 1, rf: 2, yf: 6, turn: 11,
          red: [[0, 1], [1, 1], [3, 1]], yel: [[2, 5], [3, 6], [4, 7]],
          solution: { factor: 5, r: 2, c: 1 },
          ok: 'Tepat! 5×6=30 langsung menyusun deret empat sebelum Kuning sempat membalas.',
          fail: 'Klik 30 di baris 3 kolom 2 untuk langsung menang!'
        }
      ]
    },

    // ═══════════════════════════════════════════════════════════════════════
    // MODUL 3: PERTAHANAN & PUTUS FAKTOR
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: 'm3_l1',
      moduleId: 'mod_3',
      num: 9,
      title: 'Tutup Langsung vs Putus Faktor',
      readTime: '4 mnt',
      coreIdea: 'Menutup langsung (menaruh pion di celah lawan) menghapus ancaman selamanya. Putus faktor (mengunci lawan di faktor yang tidak membagi celah) menunda ancaman agar kamu bisa menyerang di tempat lain.',
      keyPoints: [
        'Tutup langsung jika celahnya adalah angka emas (12, 18, 24) yang akan terus menghantuimu.',
        'Putus faktor jika celahnya hanya 1 pasangan (25, 49, 81, 45) atau kamu sedang mengejar deret empat sendiri.',
        'Putus faktor juga lebih hemat saat kamu bisa menutup 1 ancaman sekaligus membangun deret tiga sendiri.'
      ],
      commonMistake: 'Panik mencari cara menutup kotak celah padahal pionmu tidak bisa menjangkaunya, lalu kehabisan waktu 7 detik.',
      takeaway: 'Tidak bisa menutup celahnya? Putus faktor pembaginya!',
      demo: [
        {
          caption: 'Merah mengancam 12 [5,1] dan 1 [5,5]. Kuning (kunci Merah 9, pion 2) tidak bisa membagi 12 dari 9.',
          rf: 9, yf: 2, red: [[4, 1], [4, 2], [4, 3]], yel: [[0, 0]],
          highlights: [{ r: 4, c: 0, kind: 'gap' }, { r: 4, c: 4, kind: 'gap' }]
        },
        {
          caption: 'Solusinya: putus faktor! Kuning pindah 2 ke 8 (8×9=72 di [7,7]). Karena 12 dan 1 tidak habis dibagi 8, Merah gagal menang!',
          rf: 9, yf: 8, red: [[4, 1], [4, 2], [4, 3]], yel: [[0, 0], [6, 6]],
          highlights: [{ r: 6, c: 6, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm3_l1_c1',
          type: 'move',
          prompt: 'Merah mengancam 12 [5,1] dan 1 [5,5]. Kunci Merah di 9, pionmu (Kuning) di 2. Pilih faktor aman agar Merah tidak bisa membagi 12 atau 1.',
          hint: 'Hindari 1, 2, 3, 4, 6. Pilih 5, 7, 8, atau 9.',
          player: 2, rf: 9, yf: 2, turn: 6,
          red: [[4, 1], [4, 2], [4, 3]], yel: [[0, 0], [8, 8]],
          acceptFactors: [5, 7, 8, 9],
          solution: { factor: 8, r: 6, c: 6 },
          ok: 'Tepat! Baik 12 maupun 1 tidak habis dibagi faktor pilihanmu.',
          fail: 'Faktor itu masih memberi Merah 12 atau 1! Pilih 5, 7, 8, atau 9.'
        },
        {
          id: 'm3_l1_c2',
          type: 'move',
          prompt: 'Kini Kuning bisa MENUTUP langsung celah 24 [5,3]! Kunci Merah di 6, pionmu di 1. Mainkan 4×6=24 di [5,3].',
          hint: 'Klik 24 di baris 5 kolom 3.',
          player: 2, rf: 6, yf: 1, turn: 6,
          red: [[4, 3], [4, 4], [4, 5]], yel: [[0, 0], [8, 8]],
          solution: { factor: 4, r: 4, c: 2 },
          ok: 'Bagus! Celah 24 tertutup permanen.',
          fail: 'Klik kotak 24 di baris 5 kolom 3.'
        }
      ],
      sparring: { humanColor: 'yellow', turnCount: 6, rf: 9, yf: 2, red: [[4, 1], [4, 2], [4, 3]], yel: [[0, 0], [8, 8]] }
    },
    {
      id: 'm3_l2',
      moduleId: 'mod_3',
      num: 10,
      title: 'Seni Faktor Prima dan Besar (5, 7, 8, 9)',
      readTime: '3 mnt',
      coreIdea: 'Di bawah tekanan waktu 7 detik, kamu tidak sempat menguji semua 9 faktor. Hafalkan "zona aman cepat": 5, 7, 8, dan 9.',
      keyPoints: [
        'Lawan mengancam angka kecil (1-18)? Coba 5, 7, atau 8 dulu.',
        'Lawan mengancam 30 {5,6} dan 12 {2,3,4,6}? Langsung lompat ke 7, 8, atau 9.',
        'Hati-hati saat ke 8: cek apakah lawan mengancam 8, 16, 24, 32, 40, 48, 56, 64, atau 72.'
      ],
      commonMistake: 'Melompat ke 6 saat panik. Padahal 6 adalah faktor paling berbahaya (membagi 6, 12, 18, 24, 30, 36, 42, 48, 54).',
      takeaway: 'Faktor 6 dan 4 adalah "pintu terbuka" terbesar. Hindari keduanya saat sedang terancam!',
      demo: [
        {
          caption: 'Saat bertahan, 7 hanya membuka 9 angka: 7, 14, 21, 28, 35, 42, 49, 56, 63. Hampir semua angka emas aman.',
          rf: 7, yf: 3, red: [], yel: [],
          highlights: [{ r: 3, c: 7, kind: 'good' }, { r: 2, c: 3, kind: 'good' }, { r: 4, c: 5, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm3_l2_c1',
          type: 'move',
          prompt: 'Merah mengancam 30 [3,2] (5×6) dan 12 [5,1] (3×4, 2×6). Kunci Merah di 9, pionmu (Kuning) di 1. Pilih faktor yang aman dari 30 dan 12 sekaligus!',
          hint: 'Hindari 2, 3, 4, 5, 6. Pilih 7, 8, atau 9.',
          player: 2, rf: 9, yf: 1, turn: 10,
          red: [[0, 1], [1, 1], [3, 1], [4, 1], [4, 2], [4, 3]], yel: [[4, 4], [0, 0], [8, 8], [7, 7]],
          acceptFactors: [7, 8, 9],
          solution: { factor: 7, r: 5, c: 5 },
          ok: 'Tepat! Baik 30 maupun 12 tidak habis dibagi faktor pilihanmu.',
          fail: 'Faktor itu masih membagi 30 atau 12! Pilih 7, 8, atau 9.'
        },
        {
          id: 'm3_l2_c2',
          type: 'quiz',
          prompt: 'Faktor manakah yang PALING berisiko ditinggalkan saat lawan punya banyak ancaman?',
          hint: 'Faktor yang membagi 12, 18, 24, 30, dan 36 sekaligus.',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: 'Faktor 6', correct: true },
            { text: 'Faktor 7', correct: false },
            { text: 'Faktor 5', correct: false },
            { text: 'Faktor 9', correct: false }
          ],
          ok: 'Benar! 6 membagi 12, 18, 24, 30, 36, 42, 48, dan 54 sekaligus.',
          fail: 'Bandingkan jumlah kelipatan: 6 adalah pembagi dari 12, 18, 24, 30, dan 36!'
        }
      ]
    },
    {
      id: 'm3_l3',
      moduleId: 'mod_3',
      num: 11,
      title: 'Menjinakkan Garpu Ganda',
      readTime: '4 mnt',
      coreIdea: 'Tidak seperti catur, garpu dua ancaman di LRP BISA dijinakkan dalam 1 langkah! Caranya: cari faktor yang bukan pembagi dari KEDUA celah lawan.',
      keyPoints: [
        'Tulis di kepala: himpunan faktor celah A, lalu himpunan faktor celah B.',
        'Ambil angka 1-9 yang tidak ada di A maupun B.',
        'Jika celah A = 56 {7,8} dan celah B = 25 {5}, maka {1,2,3,4,6,9} semua aman!'
      ],
      commonMistake: 'Langsung menyerah begitu melihat lawan punya garpu dua ujung terbuka.',
      takeaway: 'Garpu LRP hanya menang jika kamu kehabisan faktor aman di luar kedua celah.',
      demo: [
        {
          caption: 'Merah punya garpu di 56 [2,4] {7,8} dan 25 [6,4] {5}. Kuning cukup menghindari 5, 7, dan 8!',
          rf: 7, yf: 4, red: [[2, 3], [3, 3], [4, 3]], yel: [[0, 7], [2, 5]],
          highlights: [{ r: 1, c: 3, kind: 'gap' }, { r: 5, c: 3, kind: 'gap' }]
        }
      ],
      challenges: [
        {
          id: 'm3_l3_c1',
          type: 'move',
          prompt: 'Merah punya garpu ke 56 [2,4] dan 25 [6,4]. Kunci Merah di 7, pionmu (Kuning) di 4. Pilih faktor aman (bukan 5, 7, 8)!',
          hint: 'Hindari 5 (25), 7 (56), dan 8 (56). Coba 1, 2, 3, 6, atau 9.',
          player: 2, rf: 7, yf: 4, turn: 8,
          red: [[2, 3], [3, 3], [4, 3]], yel: [[0, 7], [2, 5], [7, 7]],
          acceptFactors: [1, 2, 3, 6, 9],
          solution: { factor: 3, r: 1, c: 7 },
          ok: 'Aman! Merah tidak bisa mengambil 56 maupun 25 dari faktor tersebut.',
          fail: 'Bahaya! Faktor itu masih membagi 56 (7×8) atau 25 (5×5).'
        },
        {
          id: 'm3_l3_c2',
          type: 'move',
          prompt: 'Merah punya garpu 20 [2,5] {4,5} dan 14 [6,5] {2,7}. Kunci Merah di 6, pionmu (Kuning) di 1. Pilih faktor yang memutus KEDUANYA!',
          hint: 'Hindari 2, 4, 5, 7. Pilih 3, 6, 8, atau 9.',
          player: 2, rf: 6, yf: 1, turn: 8,
          red: [[2, 4], [3, 4], [4, 4]], yel: [[0, 0], [8, 8], [7, 1]],
          acceptFactors: [3, 6, 8, 9],
          solution: { factor: 8, r: 7, c: 2 },
          ok: 'Bagus! 20 dan 14 sama-sama terkunci mati.',
          fail: 'Faktor itu masih membagi 20 atau 14! Hindari 2, 4, 5, dan 7.'
        }
      ]
    },
    {
      id: 'm3_l4',
      moduleId: 'mod_3',
      num: 12,
      title: 'Daftar Periksa Anti-Blunder 7 Detik',
      readTime: '3 mnt',
      coreIdea: 'Dari 17 laga resmi UNESA 2025-2026, ada 9 blunder instan 1 langkah karena pemain terburu-buru di jendela 7 detik. Gunakan urutan cek 3 detik ini di setiap giliran.',
      keyPoints: [
        'Detik 1: Apakah AKU bisa langsung menang 4 beruntun sekarang?',
        'Detik 2: Apakah LAWAN punya deret tiga? Catat semua angka celahnya!',
        'Detik 3: Pastikan faktor baruku tidak membagi satu pun angka celah lawan.'
      ],
      commonMistake: 'Langsung mengklik kotak favorit saat jendela 7 detik terbuka tanpa menoleh ke ancaman lawan.',
      takeaway: 'Cek Menang Sendiri -> Cek Ancaman Lawan -> Cek Faktor Aman. Ulangi di setiap giliran!',
      demo: [
        {
          caption: 'Dalam 23 detik berpikir, selalu selesaikan 3 cek itu SEBELUM menekan "Siap Gerak".',
          rf: 5, yf: 7, red: [[4, 5]], yel: [[5, 3]],
          highlights: [{ r: 4, c: 5, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm3_l4_c1',
          type: 'move',
          prompt: 'Ujian anti-blunder! Kuning punya [3,6]=24, [4,7]=9, [5,8]=12 (mengancam 20 [2,5] dan 45 [6,9]). Kunci Kuning di 3, pionmu (Merah) di 1. Pilih faktor yang aman dari 20 dan 45!',
          hint: '20={4,5}, 45={5,9}. Hindari 4, 5, dan 9!',
          player: 1, rf: 1, yf: 3, turn: 11,
          red: [[4, 1], [4, 2], [3, 3], [0, 0]], yel: [[2, 5], [3, 6], [4, 7]],
          acceptFactors: [2, 3, 6, 7, 8],
          solution: { factor: 7, r: 3, c: 5 },
          ok: 'Lolos! Kamu selamat dari kedua celah 20 dan 45.',
          fail: 'Blunder! Faktor itu masih membagi 20 (4×5) atau 45 (5×9).'
        },
        {
          id: 'm3_l4_c2',
          type: 'quiz',
          prompt: 'Apa hal PERTAMA yang harus diperiksa saat masuk giliranmu?',
          hint: 'Jika kamu langsung menang, kamu tidak perlu bertahan.',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: 'Menghitung deret tiga tiebreak', correct: false },
            { text: 'Apakah aku bisa langsung menang 4 beruntun sekarang', correct: true },
            { text: 'Memilih kotak pinggir', correct: false },
            { text: 'Menggeser pion ke 9', correct: false }
          ],
          ok: 'Benar! Kemenangan instan selalu mengalahkan segalanya.',
          fail: 'Selalu cek apakah kamu bisa menang langsung terlebih dahulu.'
        }
      ]
    },

    // ═══════════════════════════════════════════════════════════════════════
    // MODUL 4: STRATEGI PEMBUKAAN (MERAH & KUNING)
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: 'm4_l1',
      moduleId: 'mod_4',
      num: 13,
      title: 'Pembukaan Terbaik Merah (35, 24, 4, 25)',
      readTime: '4 mnt',
      coreIdea: 'Merah memilih kedua faktor di Giliran 1. Berdasarkan 320+ uji tanding Apex dan 17 laga UNESA, pembukaan terbaik merebut jantung 5×5 sambil menempatkan pion Merah di faktor kunci yang kuat.',
      keyPoints: [
        '5×7 = 35 di [5,6]: pembukaan buku terkuat. Mengunci Kuning di 5 (hanya 8 kotak sah!).',
        '4×1 = 4 di [5,4]: populer di Final UNESA 2026. Langsung mengancam baris 5 dan kolom 4.',
        '5×5 = 25 di [6,4]: pembukaan paling sering muncul di turnamen UNESA 2026.',
        '6×4 = 24 di [5,3] dan 9×6 = 54 di [4,5]: agresif dan tajam di tengah.'
      ],
      commonMistake: 'Mengira 4×1 dan 1×4 sama saja karena keduanya mengisi [5,4]. Padahal 4×1 mengunci Kuning di 4, sedangkan 1×4 mengunci Kuning di 1!',
      takeaway: 'Di Giliran 1, urutan faktor (Merah × Kuning) sama pentingnya dengan kotak yang dipilih.',
      demo: [
        {
          caption: 'Perbandingan 4×1=4 [5,4] vs 1×4=4 [5,4]: pion Merah menentukan kunci bagi Kuning di Giliran 2!',
          rf: 4, yf: 1, red: [[4, 3]], yel: [],
          highlights: [{ r: 4, c: 3, kind: 'good' }]
        },
        {
          caption: 'Lima pembukaan paling populer dan kuat: 35 [5,6], 4 [5,4], 25 [6,4], 24 [5,3], dan 54 [4,5].',
          rf: null, yf: null, red: [], yel: [],
          highlights: [{ r: 4, c: 5, kind: 'good' }, { r: 4, c: 3, kind: 'good' }, { r: 5, c: 3, kind: 'good' }, { r: 4, c: 2, kind: 'good' }, { r: 3, c: 4, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm4_l1_c1',
          type: 'quiz',
          prompt: 'Mengapa 4×1=4 dan 1×4=4 di [5,4] menghasilkan permainan berbeda?',
          hint: 'Di Giliran 2, pion siapa yang terkunci?',
          red: [[4, 3]], yel: [], rf: 4, yf: 1,
          options: [
            { text: 'Sama saja, tidak ada bedanya', correct: false },
            { text: 'Pion Merah berbeda, sehingga angka kunci Kuning di Giliran 2 berbeda (4 vs 1)', correct: true },
            { text: 'Kotaknya berpindah tempat', correct: false },
            { text: 'Skornya berubah', correct: false }
          ],
          ok: 'Tepat! 4×1 memaksa Kuning main kelipatan 4, sedangkan 1×4 memaksa Kuning main kelipatan 1.',
          fail: 'Perbedaan utamanya ada pada angka kunci pion Merah untuk Giliran 2.'
        },
        {
          id: 'm4_l1_c2',
          type: 'move',
          prompt: 'Kuning salah membalas 4×1=4 [5,4] dengan 36 [1,8] (4×9). Sebagai Merah (kunci Kuning 9, pionmu 4), hukum dengan merebut pusat 54 [4,5]!',
          hint: '6×9=54 di baris 4 kolom 5.',
          player: 1, rf: 4, yf: 9, turn: 3,
          red: [[4, 3]], yel: [[0, 7]],
          solution: { factor: 6, r: 3, c: 4 },
          ok: 'Mantap! 6×9=54 di [4,5] langsung menghukum langkah pinggir Kuning.',
          fail: 'Klik kotak 54 di baris 4 kolom 5.'
        }
      ]
    },
    {
      id: 'm4_l2',
      moduleId: 'mod_4',
      num: 14,
      title: 'Bertahan sebagai Pemain 2 (Kuning)',
      readTime: '4 mnt',
      coreIdea: 'Sebagai Kuning, kamu tidak boleh membiarkan Merah membangun klaster di tengah sendirian. Balasan terbaikmu di Giliran 2 merebut kotak tengah sambil membatasi pilihan Merah.',
      keyPoints: [
        'Melawan 5×7=35 [5,6] -> balas 5×5=25 di [6,4].',
        'Melawan 5×5=25 [6,4] -> balas 7×5=35 di [5,6] (simetri terbaik!).',
        'Jangan buang Giliran 2 ke pojok (seperti 36 [1,8] atau 45 [1,5]).'
      ],
      commonMistake: 'Bermain terlalu jauh di sudut karena takut dekat dengan pion Merah.',
      takeaway: 'Tempel pusat sejak Giliran 2. Jauh dari pusat = kalah tempo dan kalah deret tiga.',
      demo: [
        {
          caption: 'Merah membuka 5×7=35 [5,6]. Balasan utama buku Apex untuk Kuning adalah 5×5=25 [6,4].',
          rf: 5, yf: 7, red: [[4, 5]], yel: [],
          highlights: [{ r: 5, c: 3, kind: 'good' }],
          arrows: [{ from: [4, 5], to: [5, 3], color: 'green' }]
        }
      ],
      challenges: [
        {
          id: 'm4_l2_c1',
          type: 'move',
          prompt: 'Merah membuka 5×7=35 [5,6]. Pilih balasan utama Kuning menurut buku Apex!',
          hint: 'Geser pion Kuning dari 7 ke 5 untuk mengisi 25 di [6,4].',
          player: 2, rf: 5, yf: 7, turn: 2,
          red: [[4, 5]], yel: [],
          solution: { factor: 5, r: 5, c: 3 },
          ok: 'Sempurna! 25 [6,4] adalah balasan paling solid melawan 35.',
          fail: 'Klik kotak 25 di baris 6 kolom 4.'
        },
        {
          id: 'm4_l2_c2',
          type: 'move',
          prompt: 'Merah membuka 5×5=25 [6,4]. Pilih balasan utama Kuning menurut buku Apex!',
          hint: 'Geser pion Kuning dari 5 ke 7 untuk mengisi 35 di [5,6].',
          player: 2, rf: 5, yf: 5, turn: 2,
          red: [[5, 3]], yel: [],
          solution: { factor: 7, r: 4, c: 5 },
          ok: 'Tepat! 35 [5,6] langsung menyeimbangkan kontrol pusat.',
          fail: 'Klik kotak 35 di baris 5 kolom 6.'
        }
      ],
      sparring: { humanColor: 'yellow', turnCount: 2, rf: 5, yf: 7, red: [[4, 5]], yel: [] }
    },
    {
      id: 'm4_l3',
      moduleId: 'mod_4',
      num: 15,
      title: 'Menangkal Gambit Populer (4, 24, 54)',
      readTime: '4 mnt',
      coreIdea: 'Banyak pemain UNESA membuka dengan 4 [5,4], 24 [5,3], atau 54 [4,5]. Hafalkan 4 balasan resmi buku Apex ini agar kamu tidak pernah gugup di Giliran 2.',
      keyPoints: [
        '4×1=4 [5,4] -> Kuning geser 1 ke 7: 28 di [3,4].',
        '1×4=4 [5,4] -> Kuning geser 4 ke 9: 9 di [4,7].',
        '6×4=24 [5,3] -> Kuning geser 4 ke 9: 54 di [4,5].',
        '9×6=54 [4,5] -> Kuning geser 6 ke 3: 27 di [7,5].'
      ],
      commonMistake: 'Mencoba menghafal 208 pembukaan sekaligus. Cukup hafalkan 6 pembukaan utama dulu!',
      takeaway: 'Enam balasan Kuning ini menutupi lebih dari 80% pembukaan yang muncul di turnamen nyata.',
      demo: [
        {
          caption: 'Melawan 6×4=24 [5,3], Kuning geser 4 ke 9 dan langsung menyambar 54 [4,5] di jantung papan.',
          rf: 6, yf: 4, red: [[4, 2]], yel: [],
          highlights: [{ r: 3, c: 4, kind: 'good' }],
          arrows: [{ from: [4, 2], to: [3, 4], color: 'green' }]
        }
      ],
      challenges: [
        {
          id: 'm4_l3_c1',
          type: 'move',
          prompt: 'Merah membuka 4×1=4 [5,4]. Pilih balasan buku Apex untuk Kuning!',
          hint: 'Geser pion Kuning dari 1 ke 7 untuk mengisi 28 di [3,4].',
          player: 2, rf: 4, yf: 1, turn: 2,
          red: [[4, 3]], yel: [],
          solution: { factor: 7, r: 2, c: 3 },
          ok: 'Benar! 28 [3,4] langsung memotong kolom 4 Merah dan mengunci di 7.',
          fail: 'Klik kotak 28 di baris 3 kolom 4.'
        },
        {
          id: 'm4_l3_c2',
          type: 'move',
          prompt: 'Merah membuka 6×4=24 [5,3]. Pilih balasan buku Apex untuk Kuning!',
          hint: 'Geser pion Kuning dari 4 ke 9 untuk merebut 54 di [4,5].',
          player: 2, rf: 6, yf: 4, turn: 2,
          red: [[4, 2]], yel: [],
          solution: { factor: 9, r: 3, c: 4 },
          ok: 'Mantap! 54 [4,5] merebut pusat dan meninggalkan faktor 9 yang rapat.',
          fail: 'Klik kotak 54 di baris 4 kolom 5.'
        }
      ]
    },
    {
      id: 'm4_l4',
      moduleId: 'mod_4',
      num: 16,
      title: 'Menghukum Pembukaan Lemah',
      readTime: '3 mnt',
      coreIdea: 'Jika lawan membuka di pojok (seperti 64 [1,1] atau 81 [5,9]) atau angka pinggir, kamu langsung mendapat keuntungan tempo. Balas dengan merebut pusat dan membangun garpu.',
      keyPoints: [
        'Lawan main 8×8=64 [1,1]? Langsung ambil 24 [5,3] atau 24 [3,6] (3×8) atau 56 [2,4] (7×8)!',
        'Lawan main 7×6=42 [6,7]? Balas 5×7=35 [5,6] (tepat menempel di jantung papan!).',
        'Jangan ikut-ikutan main di pinggir hanya karena lawan main di pinggir.'
      ],
      commonMistake: 'Mencoba "mengawal" pion lawan yang sendirian di pojok sehingga ikut membuang tempo.',
      takeaway: 'Balasan terbaik untuk langkah pinggir lawan adalah serangan di tengah papan.',
      demo: [
        {
          caption: 'Jika Merah membuka 8×8=64 di pojok [1,1], Kuning langsung mengambil 24 [3,6] atau [5,3] di tengah.',
          rf: 8, yf: 8, red: [[0, 0]], yel: [],
          highlights: [{ r: 0, c: 0, kind: 'bad' }, { r: 2, c: 5, kind: 'good' }, { r: 4, c: 2, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm4_l4_c1',
          type: 'move',
          prompt: 'Merah membuka 7×6=42 [6,7]. Pilih balasan buku Apex untuk Kuning yang langsung merebut pusat!',
          hint: 'Geser 6 ke 5 untuk mengisi 35 di [5,6].',
          player: 2, rf: 7, yf: 6, turn: 2,
          red: [[5, 6]], yel: [],
          solution: { factor: 5, r: 4, c: 5 },
          ok: 'Tepat! 35 [5,6] langsung memotong diagonal dan menguasai tengah.',
          fail: 'Klik kotak 35 di baris 5 kolom 6.'
        },
        {
          id: 'm4_l4_c2',
          type: 'move',
          prompt: 'Merah membuka lemah di pojok 8×8=64 [1,1]. Sebagai Kuning, ambil salah satu kotak 24 di pusat ([3,6] atau [5,3])!',
          hint: '3×8=24 di [3,6] atau [5,3].',
          player: 2, rf: 8, yf: 8, turn: 2,
          red: [[0, 0]], yel: [],
          acceptCoords: [[2, 5], [4, 2]],
          solution: { factor: 3, r: 4, c: 2 },
          ok: 'Bagus! Kamu langsung memimpin kendali tengah.',
          fail: 'Pilih kotak 24 di [5,3] atau [3,6] (3×8).'
        }
      ]
    },

    // ═══════════════════════════════════════════════════════════════════════
    // MODUL 5: BABAK AKHIR, TIEBREAK G20 & PRO
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: 'm5_l1',
      moduleId: 'mod_5',
      num: 17,
      title: 'Aturan Tiebreak Giliran 20 (7+3 Menit)',
      readTime: '4 mnt',
      coreIdea: 'Di UNESA 2026, 7 menit reguler = 14 giliran (7 babak) dan 3 menit tambahan = 6 giliran (3 babak). Total tepat 20 giliran! Jika belum ada deret empat, pemenang ditentukan jumlah deret tiga terbanyak.',
      keyPoints: [
        'Persimpangan (+, T, V, L) dihitung terpisah. Satu pion boleh masuk ke 2 atau 3 deret tiga.',
        'Deret tiga yang terhalang lawan di kedua ujungnya TETAP dihitung +1!',
        'Jika setelah Giliran 20 skor deret tiga masih imbang, laga lanjut ke babak penentuan (overtime) sampai ada deret empat atau 16 pion masing-masing habis.'
      ],
      commonMistake: 'Baru mulai menghitung deret tiga di Giliran 19. Mulai hitung sejak Giliran 14!',
      takeaway: 'Aktifkan tombol "3-Deret" saat latihan agar matamu terbiasa melihat deret tiga diagonal.',
      demo: [
        {
          caption: 'Diagonal sering terlewat! Di sini Kuning punya [3,6]-[4,7]-[5,8] (1) dan jika tambah [6,7] jadi 2 deret tiga.',
          rf: 7, yf: 8, red: [[4, 1], [4, 2], [4, 3]], yel: [[2, 5], [3, 6], [4, 7], [3, 8]],
          highlights: [{ r: 5, c: 6, kind: 'good' }]
        }
      ],
      challenges: [
        {
          id: 'm5_l1_c1',
          type: 'quiz',
          prompt: 'Setelah Giliran 20 selesai, Merah punya 2 deret tiga dan Kuning punya 3 deret tiga (belum ada deret empat). Apa yang terjadi?',
          hint: 'Cek apakah skornya imbang.',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: 'Lanjut ke Giliran 21 karena pion masih sisa', correct: false },
            { text: 'Kuning langsung menang tiebreak 3 lawan 2!', correct: true },
            { text: 'Hasilnya seri', correct: false },
            { text: 'Merah dapat 1 giliran tambahan', correct: false }
          ],
          ok: 'Benar! Laga langsung selesai saat Giliran 20 berakhir jika skor deret tiga tidak imbang.',
          fail: 'Tidak lanjut! Laga hanya berlanjut ke Giliran 21 jika skor deret tiga IMBANG.'
        },
        {
          id: 'm5_l1_c2',
          type: 'quiz',
          prompt: 'Kapan waktu terbaik untuk mulai serius memantau skor deret tiga?',
          hint: 'Saat memasuki babak tambahan (3 menit).',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: 'Giliran 20 saja', correct: false },
            { text: 'Mulai Giliran 14 (6 giliran sebelum penutup)', correct: true },
            { text: 'Giliran 1', correct: false },
            { text: 'Tidak perlu dihitung', correct: false }
          ],
          ok: 'Tepat! Mulai Giliran 14 kamu masih punya cukup langkah untuk mengejar atau mengunci keunggulan.',
          fail: 'Mulailah sejak Giliran 14 agar tidak terlambat.'
        }
      ]
    },
    {
      id: 'm5_l2',
      moduleId: 'mod_5',
      num: 18,
      title: 'Paritas Giliran 19-20 (Studi Kasus 42)',
      readTime: '4 mnt',
      coreIdea: 'Kuning memegang langkah penutup di Giliran 20. Di Giliran 20, Kuning tidak perlu takut membuka deret empat Merah asalkan langkah Kuning langsung unggul deret tiga, karena Merah tidak dapat Giliran 21!',
      keyPoints: [
        'Di Giliran 19, Merah harus mencegah Kuning membuat deret tiga penutup.',
        'Di Giliran 20, Kuning boleh mengabaikan faktor berbahaya jika langkahnya membuat skor deret tiga unggul (misal 2 lawan 1).',
        'Aturan yang sama berlaku di Giliran 32 (langkah terakhir saat pion habis).'
      ],
      commonMistake: 'Menghindari langkah menang tiebreak di Giliran 20 karena takut lawan menang deret empat di Giliran 21 (padahal Giliran 21 tidak pernah terjadi!).',
      takeaway: 'Di Giliran 20, skor deret tiga unggul = menang instan. Lawan tidak dapat giliran lagi!',
      demo: [
        {
          caption: 'Kasus nyata! Giliran 20, skor deret tiga imbang 1-1. Merah mengancam 12 [5,1] jika Kuning ke faktor 6.',
          rf: 7, yf: 8,
          red: [[0, 1], [1, 1], [1, 3], [3, 1], [3, 3], [3, 4], [4, 1], [4, 2], [4, 3]],
          yel: [[0, 3], [0, 7], [2, 5], [3, 6], [3, 8], [4, 7], [7, 6], [7, 7], [8, 1]],
          highlights: [{ r: 4, c: 0, kind: 'bad' }, { r: 5, c: 6, kind: 'good' }]
        },
        {
          caption: 'Kuning tetap main 6×7=42 di [6,7]! Diagonal (4,9)-(5,8)-(6,7) membuat skor 2-1. Laga langsung selesai!',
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
          prompt: 'Giliran 20 (penutup reguler)! Skor imbang 1-1. Kunci Merah di 7, kamu (Kuning) di 8. Menangkan tiebreak instan 2-1 dengan mengabaikan ancaman 12!',
          hint: 'Cari kelipatan 7 di [6,7] yang menyambung diagonal dengan [4,9] dan [5,8].',
          player: 2, rf: 7, yf: 8, turn: 20,
          red: [[0, 1], [1, 1], [1, 3], [3, 1], [3, 3], [3, 4], [4, 1], [4, 2], [4, 3]],
          yel: [[0, 3], [0, 7], [2, 5], [3, 6], [3, 8], [4, 7], [7, 6], [7, 7], [8, 1]],
          solution: { factor: 6, r: 5, c: 6 },
          ok: 'Brilian! 6×7=42 di [6,7] membuat skor 2-1 dan langsung mengakhiri laga!',
          fail: 'Klik kotak 42 di baris 6 kolom 7 untuk membuat deret tiga diagonal kedua.'
        },
        {
          id: 'm5_l2_c2',
          type: 'move',
          prompt: 'Giliran 32 (langkah terakhir, pion habis)! Skor deret tiga Merah 3 vs Kuning 2. Kunci Merah di 2, kamu (Kuning) di 9. Tahan seri 3-3 di [2,1]!',
          hint: '2×2=4 di baris 2 kolom 1 membentuk deret tiga (1,1)-(2,1)-(3,1).',
          player: 2, rf: 2, yf: 9, turn: 32,
          red: [[0, 1], [0, 8], [1, 1], [1, 2], [1, 3], [2, 4], [3, 1], [3, 3], [3, 4], [4, 1], [4, 2], [4, 3], [6, 2], [6, 6], [7, 2]],
          yel: [[0, 0], [0, 3], [0, 7], [1, 6], [2, 0], [2, 5], [2, 8], [3, 6], [3, 8], [4, 0], [4, 7], [6, 4], [7, 6], [7, 7], [8, 1]],
          solution: { factor: 2, r: 1, c: 0 },
          ok: 'Hebat! 2×2=4 di [2,1] menyamakan skor 3-3 dan menyelamatkan hasil seri!',
          fail: 'Klik 4 di baris 2 kolom 1 untuk menyambung [1,1] dan [3,1].'
        }
      ],
      sparring: { humanColor: 'yellow', turnCount: 20, rf: 7, yf: 8, red: [[0, 1], [1, 1], [1, 3], [3, 1], [3, 3], [3, 4], [4, 1], [4, 2], [4, 3]], yel: [[0, 3], [0, 7], [2, 5], [3, 6], [3, 8], [4, 7], [7, 6], [7, 7], [8, 1]] }
    },
    {
      id: 'm5_l3',
      moduleId: 'mod_5',
      num: 19,
      title: 'Pengorbanan Pion: Kapan Harus Diam',
      readTime: '3 mnt',
      coreIdea: 'Jika setiap faktor lain membuatmu langsung kalah deret empat dan bobot pelanggaranmu masih 0 (atau 1), aturan UNESA mengizinkanmu diam (+2 bobot, 1 pion hangus) agar pionmu tetap mengunci faktor aman.',
      keyPoints: [
        'Total bobot pelanggaran maksimal adalah 3 (bobot 3 langsung diskualifikasi/kalah).',
        'Jadi kamu hanya bisa memakai taktik diam SATU KALI dalam satu laga (bobot 0 -> 2).',
        'Gunakan hanya saat dalam posisi zugzwang (semua langkah sah langsung kalah).'
      ],
      commonMistake: 'Memakai diam saat masih ada 1 faktor aman yang terlewat, sehingga bobot naik ke 2 tanpa perlu.',
      takeaway: 'Diam adalah rem darurat terakhir: selamatkan nyawa dulu, pikirkan serangan setelahnya.',
      demo: [
        {
          caption: 'Zugzwang! Merah mengancam 1, 12, 40, dan 81 sekaligus. Posisi Kuning di 7. Semua 8 angka lain (1,2,3,4,5,6,8,9) langsung kalah!',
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
          prompt: 'Merah mengancam 1, 12, 40, dan 81 sekaligus. Kunci Merah di 7, pionmu (Kuning) di 7. Ambil keputusan terbaik!',
          hint: 'Periksa semua faktor 1-9 selain 7: semuanya membagi 1, 12, 40, atau 81!',
          player: 2, rf: 7, yf: 7, turn: 14,
          red: [[4, 1], [4, 2], [4, 3], [5, 1], [7, 1], [8, 1], [5, 8], [6, 8], [7, 8]],
          yel: [[0, 0], [0, 4], [1, 6], [2, 2], [6, 4], [7, 3], [8, 5]],
          ok: 'Brilian! Tetap diam di 7 adalah satu-satunya cara agar tidak langsung kalah deret empat.',
          fail: 'Setiap langkah ke faktor lain memberi Merah menang instan! Tekan tombol Pilih Diam.'
        },
        {
          id: 'm5_l3_c2',
          type: 'quiz',
          prompt: 'Jika bobot pelanggaranmu sudah 2, bolehkah kamu memakai taktik diam lagi?',
          hint: 'Batas maksimal bobot pelanggaran adalah 3.',
          red: [], yel: [], rf: null, yf: null,
          options: [
            { text: 'Boleh, tidak ada batas', correct: false },
            { text: 'Tidak boleh! 2 + 2 = 4, kamu langsung kalah', correct: true },
            { text: 'Boleh jika pion masih lebih dari 5', correct: false },
            { text: 'Boleh khusus di babak penentuan', correct: false }
          ],
          ok: 'Benar! Bobot 3 atau lebih langsung dinyatakan kalah.',
          fail: 'Diam menambah +2 bobot. Jika sudah 2, total jadi 4 dan langsung kalah!'
        }
      ]
    },
    {
      id: 'm5_l4',
      moduleId: 'mod_5',
      num: 20,
      title: 'Studi Kasus Final UNESA 2026',
      readTime: '5 mnt',
      coreIdea: 'Mari bedah momen penentu Final UNESA 2026 Meja 2! Pemain 1 (Merah) langsung menekan baris 5 lewat 4, 24, dan 18. Di Giliran 6, Pemain 2 blunder karena pindah ke faktor 6.',
      keyPoints: [
        'Di Giliran 6, Merah punya [5,2]=18, [5,3]=24, [5,4]=4 (mengancam 12 [5,1] dan 1 [5,5]).',
        'Di laga asli, Kuning pindah ke 6 (6×9=54), sehingga Merah langsung menang 2×6=12 di [5,1] pada Giliran 7.',
        'Solusi Apex: geser ke 8 (8×9=72) atau 7 (7×9=63) untuk memutus 12 dan 1 sekaligus!'
      ],
      commonMistake: 'Terpancing mengambil kotak tengah cantik (54 [4,5]) saat faktornya (6) membuka kemenangan instan lawan.',
      takeaway: 'Selamat! Kamu sudah menyelesaikan seluruh 20 bab Akademi LRP. Uji langsung di sparring dan rutin kerjakan Ulangi SRS!',
      demo: [
        {
          caption: 'Posisi Final UNESA 2026 setelah Giliran 5. Merah mengancam 12 [5,1] dan 1 [5,5].',
          rf: 9, yf: 2,
          red: [[4, 3], [4, 2], [4, 1]],
          yel: [[0, 7], [2, 5]],
          highlights: [{ r: 4, c: 0, kind: 'gap' }, { r: 4, c: 4, kind: 'gap' }]
        },
        {
          caption: 'Di video asli, Kuning memilih 6×9=54 [4,5] (blunder!). Faktor 6 membuka 2×6=12 untuk Merah.',
          rf: 9, yf: 6,
          red: [[4, 3], [4, 2], [4, 1]],
          yel: [[0, 7], [2, 5], [3, 4]],
          highlights: [{ r: 3, c: 4, kind: 'bad' }, { r: 4, c: 0, kind: 'gap' }],
          arrows: [{ from: [3, 4], to: [4, 0], color: 'red' }]
        },
        {
          caption: 'Saran Apex: Kuning seharusnya geser ke 8 (8×9=72 di [7,7]) untuk bertahan dan melanjutkan laga!',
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
          prompt: 'Ubah sejarah Final UNESA 2026! Kamu Kuning (kunci Merah 9, pionmu 2). Jangan main 54! Pilih faktor aman yang memutus 12 dan 1.',
          hint: 'Pilih 5, 7, 8, atau 9 (saran Apex: 8×9=72 di [7,7]).',
          player: 2, rf: 9, yf: 2, turn: 6,
          red: [[4, 3], [4, 2], [4, 1]],
          yel: [[0, 7], [2, 5]],
          acceptFactors: [5, 7, 8, 9],
          solution: { factor: 8, r: 6, c: 6 },
          ok: 'Luar biasa! Kamu berhasil menyelamatkan Final UNESA 2026!',
          fail: 'Blunder seperti di video asli! Faktor itu masih membagi 12 atau 1.'
        },
        {
          id: 'm5_l4_c2',
          type: 'move',
          prompt: 'Sekarang jadi Pemain 1 (Merah)! Kuning baru saja blunder ke faktor 6. Selesaikan Final UNESA 2026 dalam 1 langkah!',
          hint: '2×6=12 di baris 5 kolom 1.',
          player: 1, rf: 9, yf: 6, turn: 7,
          red: [[4, 3], [4, 2], [4, 1]],
          yel: [[0, 7], [2, 5], [3, 4]],
          solution: { factor: 2, r: 4, c: 0 },
          ok: 'Juara! 2×6=12 di [5,1] mengunci kemenangan Final UNESA 2026!',
          fail: 'Klik kotak 12 di baris 5 kolom 1 untuk menang!'
        }
      ],
      sparring: { humanColor: 'yellow', turnCount: 6, rf: 9, yf: 2, red: [[4, 3], [4, 2], [4, 1]], yel: [[0, 7], [2, 5]] }
    }
  ]
};
