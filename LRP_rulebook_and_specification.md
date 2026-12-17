# Spesifikasi Resmi Permainan & Buku Aturan: Rumah Perkalian (UNESA 2026)

---

## 1. Gambaran Umum & Komponen

**Rumah Perkalian** adalah permainan papan deterministik dua pemain dengan informasi penuh. Pemain bergiliran menggeser pion faktor untuk menentukan hasil perkalian, lalu meletakkan tanda di papan 9x9 guna membentuk deretan menang.

### 1.1 Papan Utama $9 \times 9$
Area bermain terdiri dari 81 kotak berisi bilangan tetap dari $1$ sampai $81$ sesuai tata letak resmi FMIPA UNESA. Beberapa nilai muncul lebih dari sekali di koordinat berbeda.

```text
Baris 0: [ 64, 24,  5, 16, 45, 18, 72, 36,  8 ]
Baris 1: [  4,  9, 18, 56, 20, 49,  2, 21, 54 ]
Baris 2: [ 63, 30,  3, 28,  6, 24, 15, 30, 24 ]
Baris 3: [ 15,  8, 42,  8, 54, 21,  9,  7, 16 ]
Baris 4: [ 12, 18, 24,  4,  1, 35,  5, 12, 81 ]
Baris 5: [ 35,  3, 10, 25, 14, 63, 42,  9, 45 ]
Baris 6: [ 16, 40,  6,  2, 27, 12, 72, 28,  4 ]
Baris 7: [  7, 32, 48,  6, 40, 36, 18, 48, 56 ]
Baris 8: [ 10,  8, 27, 14, 28,  6, 32, 54, 12 ]
```

### 1.2 Jalur Faktor
- Terletak di bawah papan dengan angka berurutan $1$ sampai $9$.
- Terdapat dua pion faktor terpisah:
  - **Pion Faktor Merah**: Hanya digerakkan oleh Pemain 1 (Merah).
  - **Pion Faktor Kuning**: Hanya digerakkan oleh Pemain 2 (Kuning).
- **Aturan Tumpuk**: Kedua pion boleh berada di angka yang sama secara bersamaan (misalnya Merah di $3$ dan Kuning di $3$ menghasilkan $3 \times 3 = 9$).

### 1.3 Persediaan Tanda Pemain
- Setiap pemain memulai pertandingan dengan tepat **16 tanda warna**.
- Tanda yang sudah diletakkan di papan bersifat permanen. Tidak ada tanda yang bisa dihapus, dipindah, atau ditimpa.

---

## 2. Mekanisme Giliran & Alur Permainan

### 2.1 Giliran 1: Penentuan Pembukaan (Pemain 1 / Merah)
1. Pemain 1 meletakkan **kedua** pion (Merah dan Kuning) di angka mana pun pada jalur faktor $1 \dots 9$.
2. Hasil kali awal dihitung:
   $$\text{Target Hasil Kali} = \text{Faktor}_{\text{Merah}} \times \text{Faktor}_{\text{Kuning}}$$
3. **Kunci Komitmen**: Begitu kedua pion ditempatkan, posisi faktor terkunci untuk Giliran 1.
4. Pemain 1 memilih satu kotak kosong di papan $9 \times 9$ yang menampilkan hasil kali tersebut dan menaruh tanda Merah di sana.

### 2.2 Giliran Standar (Giliran 2 dan Seterusnya)
1. Pemain aktif hanya boleh menggeser **pion faktor miliknya sendiri**.
2. **Wajib Bergeser**: Pion harus dipindahkan ke angka *berbeda* pada jalur $1 \dots 9$. Membiarkan pion tetap di angka yang sama dianggap pelanggaran Bobot 2 (lihat Bagian 4).
3. **Aturan Sekali Geser (Touch-Move)**:
   - Pemain aktif hanya memiliki satu kali hak menggeser pion faktor tiap giliran.
   - Setelah pion diletakkan di angka baru yang sah, posisi tersebut terkunci untuk sisa giliran itu.
   - Pemain langsung meletakkan satu tanda di papan pada kotak hasil kali yang sesuai.
4. Pion faktor lawan tetap diam di angkanya.
5. Target kotak dihitung dari perkalian faktor pion aktif dengan pion lawan:
   $$\text{Target Hasil Kali} = \text{Faktor}_{\text{Aktif}} \times \text{Faktor}_{\text{Lawan}}$$
6. Pemain meletakkan satu tanda di salah satu kotak kosong yang bernilai sama dengan hasil kali tersebut.

### 2.3 Pilihan Kotak Ganda
Jika suatu hasil kali muncul di beberapa koordinat (contohnya $12$ ada di `(4,0)`, `(4,7)`, `(6,5)`, dan `(8,8)`), pemain bebas memilih **salah satu** kotak yang masih kosong.

### 2.4 Hasil Kali Habis & Pilihan Tidak Sah
- Apabila seluruh kotak untuk sebuah hasil kali sudah terisi tanda, pilihan faktor tersebut berstatus **habis (exhausted)**.
- Memilih angka faktor yang semua kotaknya sudah penuh tidak sah dalam permainan reguler.

---

## 3. Struktur Waktu & Giliran (Sistem Dua Fase)

Setiap giliran dibatasi maksimal **30 detik**, terbagi menjadi dua fase:

```text
|<------------------------- Total 30 Detik ------------------------->|
|   Fase 1: Waktu Berpikir (23 dtk)  |  Fase 2: Jendela Gerak (7 dtk) |
|          [Papan Terkunci]          |          [Aksi Aktif]          |
|    (Bisa dilewati pemain manusia)  |      (Tidak bisa dilewati)     |
```

### 3.1 Fase 1: Waktu Berpikir ($23\text{ detik}$)
- Papan dan jalur faktor terkunci.
- Pemain menghitung variasi, mengecek ancaman 3-beruntun, dan merencanakan jalur faktor berikutnya.
- **Lompat Awal**: Pemain manusia yang sudah menentukan langkah sebelum 23 detik habis dapat menekan tombol "Siap Gerak" (atau `Spasi`) untuk langsung masuk ke Fase 2.
- **Ritme Giliran Bot**: Pemain manusia boleh mempercepat fase berpikir bot, tetapi bot tidak mempercepat waktunya sendiri.

### 3.2 Fase 2: Jendela Gerak ($7\text{ detik}$)
- Jalur faktor dan kotak papan terbuka.
- Pemain harus menggeser pion faktor dan menaruh tanda sebelum hitungan mundur mencapai nol.
- **Jendela Tetap**: Jendela 7 detik tidak bisa dilewati. Dalam laga melawan bot, bot mengeksekusi pergeseran pion dan peletakan tanda saat waktu tersisa antara **$4\text{ detik}$ sampai $6\text{ detik}$** agar ritmenya terasa alami.

---

## 4. Sistem Pelanggaran Turnamen (Bobot 1 sampai 3)

Aturan resmi UNESA 2026 memakai sistem **Bobot Pelanggaran (maksimal 3 bobot)**. Akumulasi **3 bobot** langsung mengakibatkan kekalahan (diskualifikasi).

```text
Rincian Bobot Pelanggaran:
 ├── Bobot 1 : Melanggar garis / timing kecil / salah sentuh pion
 ├── Bobot 2 : Tidak menggeser pion (diam di tempat), waktu 7 detik habis,
 │             atau salah hasil perkalian  ──>  +2 Bobot & -1 Tanda Hangus
 └── Bobot 3 : Kalah langsung (akumulasi >= 3 bobot)
```

### 4.1 Aturan Hukuman & Strategi Diam di Tempat
1. **Batas 3 Bobot**: Pemain yang mencapai total **3 bobot** langsung dinyatakan kalah.
2. **Gagal Menyelesaikan Langkah (+2 Bobot & -1 Tanda)**:
   - **Kasus A (Pion Tidak Digeser / Diam di Tempat)**: Jika waktu 7 detik habis tanpa menggeser pion faktor, pemain menerima **+2 bobot** dan **kehilangan 1 tanda** dari persediaan (tanda hangus permanen). Posisi kedua pion tetap sama, lalu giliran berpindah ke lawan. Secara taktis, langkah ini tetap sah dipakai sekali dalam situasi darurat (misalnya ketika semua langkah legal justru membuka kemenangan lawan) selama pemain masih memiliki 0 bobot pelanggaran.
   - **Kasus B (Pion Sudah Digeser, Tanda Belum Diletakkan)**: Pemain menerima **+2 bobot** dan **kehilangan 1 tanda**.
3. **Pengembalian Pion**: Pada Kasus B, pion yang sempat digeser dikembalikan ke posisi awalnya sebelum giliran berpindah.
4. **Tanpa Penumpukan di Satu Giliran**: Kegagalan dalam satu giliran hanya dihitung tepat **+2 bobot**, tidak menumpuk lebih dari itu.

---

## 5. Syarat Kemenangan & Urutan Penentuan Pemenang

Pertandingan berakhir berdasarkan tiga syarat berurutan berikut:

### Syarat A: Menang Langsung (4-Beruntun)
Pemain pertama yang menyusun **4 tanda warnanya secara berurutan tanpa putus** langsung menang. Arah yang sah meliputi:
- **Mendatar (Horizontal)**: 4 kotak bersebelahan dalam satu baris.
- **Tegak (Vertikal)**: 4 kotak bersebelahan dalam satu kolom.
- **Diagonal**: 4 kotak bersebelahan miring ke kanan bawah atau kiri bawah.

### Syarat B: Batas Waktu Reguler & Waktu Tambahan UNESA 2026
1. **Waktu Reguler (7 Menit)**: Permainan berjalan selama **14 giliran total (Babak 1 sampai 7, 7 langkah per pemain)** dengan patokan 30 detik per giliran.
2. **Waktu Tambahan / Injury Time (+3 Menit)**: Jika belum ada 4-beruntun setelah 7 menit, diberikan tambahan **3 menit (Babak 8 sampai 10, 3 langkah per pemain)** sehingga batas total menjadi **10 menit (20 giliran / 10 babak)**.
3. **Tiebreak 3-Beruntun**: Apabila hingga akhir Giliran 20 belum tercipta 4-beruntun, pemenang ditentukan dari **jumlah garis 3-beruntun berdekatan terbanyak**:
   - Pemain dengan total garis 3-beruntun lebih banyak langsung menang.
   - **Persimpangan Dihitung Terpisah**: Bentuk berpotongan (`+`, `T`, `V`, `X`) yang berbagi satu titik sudut dihitung sebagai **garis terpisah**. Misalnya satu garis vertikal 3-beruntun dan satu garis diagonal 3-beruntun yang bertemu di satu sudut bernilai **2**. Satu deretan 4-beruntun sendiri memuat dua segmen 3-beruntun yang tumpang tindih.
   - Jika skor 3-beruntun masih imbang pada akhir Giliran 20, pertandingan masuk **Overtime Sudden Death** hingga tercipta 4-beruntun atau seluruh 16 tanda habis.

### Syarat C: Habisnya Persediaan 16 Tanda
Jika kedua pemain menghabiskan seluruh 16 tanda (termasuk tanda hangus akibat pelanggaran) tanpa mencapai Syarat A:
1. Pemain dengan jumlah garis 3-beruntun terbanyak dinyatakan menang.
2. Jika jumlah 3-beruntun tetap sama, hasil akhir dinyatakan seri.

---

## 6. Teori Strategi & Hasil Uji Tanding Apex

Bermain Rumah Perkalian di level turnamen menuntut keseimbangan antara kendali faktor perkalian dan geometri papan 9x9.

### 6.1 Pelajaran dari 320 Pertandingan Uji Tanding Mesin
Dalam uji tanding 320 gim Apex Engine v2 melawan dirinya sendiri di aturan UNESA 2026, sekitar **86%** partai berlevel tinggi berakhir di perhitungan tiebreak 3-beruntun pada Giliran 20. Pembukaan klasik yang populer seperti `35 (5x7)` ternyata hanya meraih **31,3%** kemenangan saat menghadapi pertahanan dalam karena mudah diisolasi.

Lima pembukaan terbaik hasil uji tanding:
1. **`4 (4x1)` di `[5,4]`** (menang 93,8%, 15-1): Menempatkan pion Kuning di angka `1` yang memaksa Kuning mengungsi di Giliran 2 sementara Merah langsung menguasai poros tengah baris 5 dan kolom 4.
2. **`42 (7x6)` di `[6,7]`** (menang 87,5%, 14-2): Menggabungkan faktor prima `7` dan komposit kaya `6` di persimpangan bawah kanan.
3. **`25 (5x5)` di `[6,4]`** (menang 81,3%, 13-3): Menumpuk kedua pion di angka `5` sehingga Merah bisa membangun persimpangan tengah secara fleksibel.
4. **`54 (9x6)` di `[4,5]`** (menang 75,0%, 12-4): Memegang nilai evaluasi kedalaman 8 tertinggi (+1463) sekaligus rasio kemenangan langsung 4-beruntun tertinggi (7 dari 16 gim).
5. **`10 (5x2)` di `[6,3]`** (menang 75,0%, 12-4): Paling ketat mencekik mobilitas Giliran 2 Kuning (hanya menyisakan 14 langkah sah).

### 6.2 Sinergi Faktor Komposit dan Prima
Pemain pemula sering menumpuk pion di angka komposit yang saling berkorelasi (seperti `2, 4, 8`). Struktur tangguh menggabungkan **poros komposit** (misalnya `24` dengan faktor $\{3, 4, 6, 8\}$) dengan **poros prima** (misalnya `42` atau `35` dengan faktor `7` dan `5`). Kombinasi keduanya memperluas jangkauan faktor sehingga lawan sulit memutus ancaman Anda lewat pergeseran faktor semata.

### 6.3 Kepadatan Garis Geometri Papan
Nilai taktis setiap kotak di papan $9 \times 9$ tidak seragam:
- **Kotak Tengah** (seperti baris 3 sampai 5, kolom 3 sampai 5) dilalui hingga **16 segmen 4-beruntun** di empat arah.
- **Kotak Sudut** (seperti `(0,0)` bernilai `64`) hanya dilalui **3 segmen**.

### 6.4 Efisiensi Persimpangan (`+`, `T`, `V`, `X`)
Dengan modal 16 tanda, menyusun garis tunggal yang terpisah membuat persediaan cepat habis. Menempatkan tanda di titik temu dua arah (`+`, `T`, `V`, atau `X`) menggandakan ancaman 4-beruntun sekaligus menyumbang dua skor 3-beruntun sekaligus saat tiebreak Giliran 20.

### 6.5 Memutus Faktor Lawan (Prime Disconnect & Zugzwang)
Setiap kali Anda menggeser pion faktor, Anda ikut menetapkan salah satu angka pengali giliran lawan berikutnya:
$$\text{Target Lawan} = \text{Faktor}_{\text{PionAnda}} \times \{1 \dots 9 \setminus \text{Faktor}_{\text{PionLawan}}\}$$
Saat lawan punya ancaman 3-beruntun di angka seperti `24`, Anda tidak selalu wajib menutup kotaknya secara fisik. Menggeser pion Anda ke `5` atau `7` memutus akses perkalian ke `24` (karena `24` tidak habis dibagi `5` maupun `7`), sehingga Anda tetap bisa menyerang di sektor lain.

### 6.6 Peralihan Akhir Permainan (Babak 7 sampai 10)
Memasuki 4 giliran terakhir menjelang batas Giliran 20, mengejar 4-beruntun murni melawan pemain teliti sangat jarang berhasil. Prioritas bergeser ke:
1. Menyelesaikan garis 3-beruntun bersih yang tidak mudah dipotong.
2. Memutus potensi 3-beruntun lawan yang berbagi titik sudut.
3. Membangun bentuk `T` atau `V` agar satu langkah terakhir memicu dua skor 3-beruntun sekaligus.

---

## 7. Arsitektur Mesin AI (Apex Engine v2)

Aplikasi web ini memakai satu mesin turnamen tunggal (**Apex Engine v2** di `engine.js`) tanpa tingkat kesulitan yang dilemahkan:

```text
Node Permainan (Giliran t)
 ├── Papan Inkremental O(1): Pelacakan cepat garis 2/3/4, 3-beruntun eksak,
 │   dan ancaman aktif (~1,1 juta node/detik)
 ├── Inti Pencarian: Iterative Deepening Negamax + PVS + Aspiration Windows
 ├── Transposition Table 64-bit Zobrist Adaptif:
 │   ├── Perangkat ringan / ponsel (RAM <= 4 GB): 65.536 entri (~1,1 MB, alokasi malas)
 │   └── Desktop: 262.144 entri (~4,5 MB, alokasi malas)
 ├── Ekstensi Ancaman Horizon: Perpanjangan selektif +1 ply saat muncul ancaman 3-beruntun
 ├── Penjaga Daun Taktis: Cek menang 1-ply di setiap daun untuk mencegah blunder horizon
 ├── Buku Pembukaan Kedalaman 8: Pembukaan Merah hasil 320 gim & 208 balasan Kuning
 ├── Pemecah Batas Akhir Eksak: Pencarian tanpa LMR pada 4 ply terakhir menjelang
 │   Giliran 20 dan Overtime
 └── Pondering Latar Adaptif: Memanaskan TT saat giliran pemain (maks Kedalaman 6 /
     potongan 90 ms di ponsel, Kedalaman 9 / potongan 140 ms di desktop)
```

Di browser, Apex Engine v2 berjalan lewat dua Web Worker terpisah. Worker pertama menangani permainan langsung dan pondering tanpa membekukan tampilan. Worker kedua hanya dinyalakan saat pemain membuka Review Pertandingan (untuk analisis kedalaman 7 sampai 9+), lalu otomatis dimatikan 2 detik setelah Review ditutup agar penggunaan memori tetap rendah di perangkat mobile.
