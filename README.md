# LRPenguin: Rumah Perkalian (Edisi UNESA 2026)

Aplikasi web permainan papan **Rumah Perkalian** mengikuti aturan resmi turnamen **FMIPA UNESA 2026**, lengkap dengan mesin bot tunggal **Apex Engine v2**, Review Pertandingan mendalam, 8 Puzzle Taktik terverifikasi mesin, Buku Pembukaan hasil uji tanding 320 gim, serta Panduan Strategi.

Semua perhitungan mesin berjalan lokal di browser pemain (client-side Web Worker) tanpa memakan CPU server, dan ringan untuk ponsel maupun perangkat spesifikasi rendah.

## Fitur Utama

### Apex Engine v2 & Penggeser ELO (`engine.js`)
- Penggeser rating ELO bergaya Chess.com (`800` sampai `2600 Apex Penuh`): di ELO rendah (`800-1500`), bot memakai pembukaan kreatif yang bervariasi untuk melatih pemain mengeksploitasi kesalahan faktor; di `1600-2300` meniru gaya Semifinalis hingga Finalis UNESA; di `2600` menjalankan kekuatan penuh Apex tanpa kompromi.
- Kecepatan pencarian sekitar 1,1 juta node per detik dengan TypedArray murni dan pelacakan inkremental O(1) untuk garis 2, 3, dan 4 beruntun serta ancaman aktif.
- Algoritma Iterative Deepening Negamax, Principal Variation Search (PVS), Aspiration Windows, dan 64-bit Zobrist Transposition Table.
- Memori adaptif untuk perangkat ringan: alokasi Transposition Table dilakukan hanya saat mesin mulai mencari (1,1 MB pada ponsel atau perangkat RAM <= 4 GB, dan 4,5 MB pada desktop).
- Pondering adaptif saat giliran pemain berlangsung, dengan batas kedalaman 6 (potongan 90 ms) di perangkat ringan agar baterai tetap hemat dan UI tidak tersendat.
- Buku pembukaan dan balasan yang sudah dipecahkan di kedalaman 8, termasuk bantahan untuk seluruh 208 kemungkinan pembukaan Giliran 1.
- Perhitungan batas akhir UNESA 2026 langsung di dalam pohon pencarian: 7 menit reguler (Babak 1 sampai 7), 3 menit waktu tambahan (Babak 8 sampai 10 / Giliran 20), tiebreak 3-beruntun berpotongan, Overtime Sudden Death, dan habisnya 16 tanda.

### Papan Turnamen UNESA 2026 (`index.html`, `styles.css`, `app.js`)
- Papan resmi 9x9 FMIPA UNESA, jalur faktor 1 sampai 9, aturan sekali geser pion per giliran, dan sistem pelanggaran Bobot 1 sampai 3 (termasuk opsi taktis diam di tempat dengan risiko +2 bobot dan -1 tanda).
- Mode waktu turnamen **23 detik berpikir + 7 detik gerak** (dilengkapi sinyal audio Web Audio) atau mode **Tanpa Waktu** untuk latihan santai.
- Kontrol papan cepat: cukup klik langsung kotak angka bertitik yang bisa dijangkau di papan agar pion faktor bergeser otomatis, atau pakai tombol keyboard `1`-`9` untuk menggeser faktor, `Spasi` untuk Siap Gerak, dan `P` untuk jeda.
- Dioptimalkan untuk ponsel: tanpa efek blur GPU (`backdrop-filter`), pemuatan font non-blocking (`display=swap`), CSS `contain: layout style paint` pada sel papan, dan referensi DOM di-cache sekali saat muat.

### Review Pertandingan, Arsip Lomba UNESA & Simulasi Instan
- Begitu pertandingan selesai, mode Review langsung terbuka di tampilan langkah demi langkah dengan sorotan langkah terbaik di papan tanpa perlu klik tambahan.
- **Arsip Laga Lomba UNESA 2025-2026**: Di dalam menu **Arsip Laga**, tersedia **17 pertandingan asli** Semifinal dan Final UNESA (2025 dan 2026) yang sudah ditranskripsi dan diverifikasi legalitas serta evaluasinya oleh mesin, lengkap dengan ringkasan meta turnamen, filter tahun/babak/hasil, filter pembukaan populer, dan pencarian. Setiap laga langsung terbuka di Papan Analisis Apex lengkap dengan grafik keunggulan, saran langkah terbaik, simulasi What-If, dan tautan timestamp video YouTube aslinya.
- Worker Analisis dibuat secara malas (hanya ketika Review dibuka) lalu dimatikan otomatis 2 detik setelah Review ditutup supaya RAM perangkat langsung lega.
- Klik angka yang bisa dijangkau langsung di papan Review untuk mencoba skenario "Bagaimana Jika" secara instan dengan perhitungan kedalaman 7 sampai 9 langkah.

### Pusat Latihan (`puzzles.js`, `app.js`)
- **8 Puzzle Taktik**: Posisi terverifikasi Apex Engine v2 mencakup Mat dalam 1, Pertahanan Putus Faktor Prima, Persimpangan Giliran 20 UNESA, dan Mat Paksa dalam 2, lengkap dengan bantahan langsung saat langkah salah.
- **Drill Kilat 7 Detik**: Dua mode latihan refleks 10 soal (batas 7 detik per soal) untuk menghafal letak angka papan 9x9 UNESA dan melatih pemilihan faktor pemutus ancaman prima, lengkap dengan pencatat waktu rata-rata dan rekor lokal.
- **Sparring Skenario**: Latihan langsung melawan Apex mulai dari Giliran 2 sebagai Pemain 2 (Kuning) melawan 8 pembukaan populer turnamen, atau langsung masuk Babak Penentuan Giliran 15 sampai 20 dari 5 partai asli Apex vs Apex.
- **Mode Pelatih (Penjaga Blunder)**: Toggle latihan opsional yang memperingatkan pemain sebelum langkah dikunci bila faktor/kotak pilihan membuka kemenangan 4-beruntun lawan atau melewatkan menang langsung.

### Buku Pembukaan, Penangkal Kuning & Panduan Berpikir (`openings.js`, `engine.js`)
- 12 pembukaan Giliran 1 yang diperingkat dari **320 pertandingan uji tanding** Apex Engine v2 melawan dirinya sendiri (16 balasan Kuning terbaik per pembukaan).
- **Tab Penangkal Kuning (208 Pembukaan)**: Pilih pembukaan Merah Giliran 1 apa saja di papan 9x9 untuk langsung melihat balasan Kuning terbaik versi Apex, alasan taktisnya, ancaman Giliran 3 Merah, dua alternatif kuat, serta tombol sekali klik untuk sparring sebagai Kuning.
- Panduan *Cara Berpikir Seperti Apex* berisi 6 prinsip inti permainan dan rutinitas 4 langkah untuk jendela berpikir 23 detik.

## Struktur Berkas

- `index.html`: Halaman utama siap pakai lokal maupun GitHub Pages.
- `styles.css`: Tata letak papan editorial kertas hangat yang responsif dan ringan untuk ponsel.
- `engine.js`: Mesin Apex Engine v2 (bisa berjalan di Browser, Web Worker, atau Node.js).
- `puzzles.js`: Data 8 puzzle taktik terverifikasi.
- `openings.js`: Buku pembukaan hasil 320 gim dan panduan strategi 6 bab.
- `olympiads.js`: Arsip 17 laga resmi Semifinal dan Final UNESA 2025-2026 terverifikasi mesin.
- `app.js`: Pengendali utama permainan, worker adaptif, jam, audio, review, puzzle, dan buku pembukaan.
- `favicon.svg`: Ikon geometris LRPenguin.
- `LRP_rulebook_and_specification.md`: Buku aturan resmi UNESA 2026 dan spesifikasi teknis mesin.

## Cara Menjalankan

Buka langsung `index.html` di browser modern (Chrome, Edge, Safari, atau Firefox), atau jalankan server statis sederhana di folder proyek jika ingin menguji lewat alamat lokal. Tidak butuh langkah build atau instalasi paket.
