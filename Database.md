#  Dokumentasi Database & Import Excel SKILLENCE

> **SKILLENCE** --- *Student Skill, Competency & Learning Analytics
> System*\
> **Tagline:** Discover Skills. Track Growth. Unlock Potential.\
> **Database:** PostgreSQL\
> **Versi dokumen:** Rancangan awal

------------------------------------------------------------------------

## 1. Apa Itu SKILLENCE?

SKILLENCE adalah sistem yang membantu guru memantau perkembangan siswa
secara lebih menyeluruh. Penilaian tidak hanya berdasarkan nilai ujian,
tetapi juga memperhatikan:

-   Nilai tugas dan ujian
-   Kemampuan atau keterampilan (*skills*)
-   Pencapaian kompetensi
-   Kehadiran
-   Sikap dan partisipasi
-   Perkembangan siswa dari waktu ke waktu

Data tersebut dapat dianalisis untuk membantu guru menemukan pola
perkembangan siswa, melihat siswa yang mungkin membutuhkan perhatian
lebih, dan mempertimbangkan tindak lanjut yang sesuai.

**Penting:** hasil analisis dan peringatan sistem merupakan bahan
pertimbangan. Guru tetap melakukan pemeriksaan dan menentukan tindak
lanjut.

------------------------------------------------------------------------

## 2. Gambaran Besar Sistem

Secara sederhana, SKILLENCE bekerja melalui alur berikut:

``` text
DATA SEKOLAH
    │
    ├── Data siswa, guru, kelas, mata pelajaran
    │
    └── Nilai, tugas, kehadiran, keterampilan, dan lainnya
             │
             ▼
       IMPORT / INPUT DATA
       Excel (.xlsx) atau CSV (.csv)
             │
             ▼
       VALIDASI DATA
       Periksa format, NIS, nilai, dan data ganda
             │
             ▼
       DATABASE POSTGRESQL
             │
             ▼
       PENGOLAHAN & ANALISIS
       PHP untuk aplikasi, Python untuk analisis ML
             │
             ▼
       HASIL UNTUK GURU
       Laporan, pola perkembangan, peringatan, rekomendasi
```

------------------------------------------------------------------------

## 3. Struktur Database

Rancangan awal terdiri dari **19 tabel**, dikelompokkan menjadi lima
bagian. Delapan belas tabel pertama menyimpan data utama dan hasil
analisis. Satu tabel tambahan, `import_batches`, mencatat riwayat proses
impor file.

### A. Master Data --- 5 tabel

Menyimpan data utama yang digunakan oleh bagian sistem lainnya.

    No. Nama Tabel   Fungsi
  ----- ------------ -------------------------------------------
      1 `classes`    Menyimpan data kelas.
      2 `students`   Menyimpan identitas siswa.
      3 `teachers`   Menyimpan data guru dan akun akses.
      4 `subjects`   Menyimpan daftar mata pelajaran.
      5 `periods`    Menyimpan periode atau semester akademik.

### B. Evaluasi Siswa --- 9 tabel

Mencatat penilaian dan perkembangan siswa.

  -------------------------------------------------------------------------
                           No. Nama Tabel             Fungsi
  ---------------------------- ---------------------- ---------------------
                             6 `assignments`          Menyimpan tugas yang
                                                      dibuat guru.

                             7 `assignment_scores`    Menyimpan nilai
                                                      setiap siswa untuk
                                                      setiap tugas.

                             8 `grades`               Menyimpan nilai ujian
                                                      atau penilaian
                                                      akademik lainnya.

                             9 `skills`               Menyimpan penilaian
                                                      keterampilan siswa.

                            10 `competencies`         Menyimpan daftar
                                                      kompetensi yang
                                                      dinilai.

                            11 `competency_results`   Menyimpan hasil
                                                      pencapaian kompetensi
                                                      siswa.

                            12 `attendance`           Menyimpan data
                                                      kehadiran siswa.

                            13 `attitudes`            Menyimpan penilaian
                                                      sikap siswa.

                            14 `participations`       Menyimpan data
                                                      partisipasi siswa
                                                      dalam pembelajaran.
  -------------------------------------------------------------------------

### C. Machine Learning --- 2 tabel

Mencatat proses dan hasil analisis menggunakan Machine Learning.

  ------------------------------------------------------------------------
                           No. Nama Tabel            Fungsi
  ---------------------------- --------------------- ---------------------
                            15 `ml_runs`             Menyimpan riwayat
                                                     proses analisis,
                                                     algoritma, dan versi
                                                     model.

                            16 `ml_results`          Menyimpan hasil
                                                     analisis atau
                                                     pengelompokan siswa.
  ------------------------------------------------------------------------

### D. Monitoring & Rekomendasi --- 2 tabel

Membantu guru meninjau hasil analisis dan menentukan tindak lanjut.

  ------------------------------------------------------------------------
                           No. Nama Tabel            Fungsi
  ---------------------------- --------------------- ---------------------
                            17 `early_alerts`        Menyimpan peringatan
                                                     ketika data
                                                     menunjukkan siswa
                                                     mungkin membutuhkan
                                                     perhatian.

                            18 `recommendations`     Menyimpan rekomendasi
                                                     tindak lanjut untuk
                                                     ditinjau guru.
  ------------------------------------------------------------------------

### E. Riwayat Import --- 1 tabel

Mencatat aktivitas unggah file dari guru.

  ------------------------------------------------------------------------
                           No. Nama Tabel            Fungsi
  ---------------------------- --------------------- ---------------------
                            19 `import_batches`      Menyimpan riwayat
                                                     impor file Excel atau
                                                     CSV, termasuk jumlah
                                                     data berhasil dan
                                                     gagal.

  ------------------------------------------------------------------------

### Ringkasan jumlah tabel

  Kelompok                           Jumlah
  -------------------------- --------------
  Master Data                             5
  Evaluasi Siswa                          9
  Machine Learning                        2
  Monitoring & Rekomendasi                2
  Riwayat Import                          1
  **Total**                    **19 tabel**

------------------------------------------------------------------------

## 4. Fitur Import Excel untuk Guru

Guru tidak harus mengetik nilai satu per satu di SKILLENCE. Guru dapat
mengisi template Excel, lalu mengunggahnya ke sistem.

### Alur import

``` text
1. GURU MENGUNDUH TEMPLATE
          │
          ▼
2. GURU MENGISI DATA DI EXCEL
          │
          ▼
3. GURU MENGUNGGAH FILE
          │
          ▼
4. SISTEM MEMBACA ISI FILE
          │
          ▼
5. SISTEM MEMVALIDASI DATA
          │
          ▼
6. GURU MEMERIKSA PREVIEW
          │
          ▼
7. GURU MENEKAN "IMPORT DATA"
          │
          ▼
8. DATA DISIMPAN KE POSTGRESQL
          │
          ▼
9. DATA SIAP DIGUNAKAN DI SKILLENCE
```

### Format file yang didukung

-   `.xlsx` --- Microsoft Excel
-   `.csv` --- Comma-Separated Values

**Saran:** sediakan template resmi yang dapat diunduh dari SKILLENCE.
Dengan format yang seragam, proses pembacaan data menjadi lebih mudah
dan risiko salah kolom dapat dikurangi.

------------------------------------------------------------------------

## 5. Contoh Template Excel Nilai Tugas

Misalnya guru ingin mengimpor nilai tiga tugas untuk kelas XI RPL 1.

  NIS    Nama      Tugas 1   Tugas 2   Tugas 3
  ------ ------- --------- --------- ---------
  1001   Andi           85        90        80
  1002   Budi           75        80        85
  1003   Citra          90        95        88
  1004   Dinda          80        85        90

Keterangan:

-   **NIS** digunakan untuk mencocokkan baris Excel dengan data siswa di
    database.
-   **Nama** membantu guru memeriksa apakah siswa yang dimaksud sudah
    benar.
-   **Tugas 1, Tugas 2, dan Tugas 3** berisi nilai masing-masing tugas.
-   Identitas kelas, mata pelajaran, dan periode dapat dipilih melalui
    halaman import di SKILLENCE.

Sebaiknya NIS menjadi acuan pencocokan utama, bukan nama, karena nama
siswa bisa sama atau memiliki variasi penulisan.

------------------------------------------------------------------------

## 6. Bagaimana Excel Diubah Menjadi Data Database?

File Excel tidak dimasukkan sebagai satu tabel besar. Sistem membaca
setiap kolom tugas, lalu menyimpannya ke tabel yang sesuai.

### Contoh A --- Tabel `assignments`

Sistem membuat data tugas berdasarkan kolom yang ditemukan.

    id title
  ---- ---------
     1 Tugas 1
     2 Tugas 2
     3 Tugas 3

### Contoh B --- Tabel `assignment_scores`

Nilai setiap siswa disimpan sebagai baris tersendiri.

    assignment_id   student_id   score
  --------------- ------------ -------
                1            1      85
                2            1      90
                3            1      80
                1            2      75
                2            2      80
                3            2      85

Dengan struktur ini, satu siswa dapat memiliki banyak nilai tugas dan
satu tugas dapat memiliki nilai dari banyak siswa.

> **Catatan:** angka `student_id` pada contoh hanya ilustrasi. Saat
> import, sistem harus mencari siswa berdasarkan NIS yang cocok dengan
> data pada tabel `students`.

------------------------------------------------------------------------

## 7. Validasi Sebelum Data Disimpan

Sebelum data masuk ke PostgreSQL, sistem perlu memeriksa beberapa hal.

  -----------------------------------------------------------------------
  Pemeriksaan             Contoh masalah          Tindakan sistem
  ----------------------- ----------------------- -----------------------
  Format file             File bukan XLSX atau    Tolak file dan
                          CSV                     tampilkan pesan.

  Kolom wajib             Kolom NIS tidak         Minta guru menggunakan
                          ditemukan               template yang benar.

  NIS siswa               NIS tidak ditemukan di  Tandai baris untuk
                          database                diperiksa.

  Nilai                   Nilai berisi teks atau  Tandai sebagai data
                          di luar rentang yang    tidak valid.
                          diizinkan               

  Data ganda              Siswa atau tugas        Tampilkan peringatan
                          tercatat dua kali       dan cegah duplikasi.

  Data kosong             Nilai belum diisi       Biarkan kosong jika
                                                  memang belum dinilai;
                                                  jangan otomatis
                                                  mengubahnya menjadi
                                                  nol.
  -----------------------------------------------------------------------

### Preview hasil import

Sebelum menyimpan, tampilkan ringkasan seperti berikut:

  Keterangan                Jumlah
  ----------------------- --------
  Total baris diperiksa         36
  Data valid                    34
  Data perlu diperiksa           2

Angka di atas hanya contoh tampilan. Guru dapat melihat baris yang
bermasalah, memperbaiki file, lalu mengunggah ulang atau melanjutkan
sesuai aturan import yang diterapkan.

**Prinsip penting:** jangan menyimpan data yang belum dikonfirmasi guru.
Sediakan tahap preview dan konfirmasi terlebih dahulu.

------------------------------------------------------------------------

## 8. Fungsi Tabel `import_batches`

Tabel ini menyimpan riwayat setiap proses import.

  Kolom            Kegunaan
  ---------------- --------------------------------------------------
  `id`             ID unik proses import.
  `teacher_id`     Guru yang melakukan import.
  `file_name`      Nama file yang diunggah.
  `import_type`    Jenis data, misalnya nilai tugas atau kehadiran.
  `total_rows`     Jumlah baris yang diperiksa.
  `success_rows`   Jumlah baris yang berhasil diproses.
  `failed_rows`    Jumlah baris yang gagal diproses.
  `created_at`     Waktu proses import dibuat.

Tabel ini berguna agar guru dapat melihat riwayat unggahan dan
mengetahui apakah proses import berhasil.

File Excel asli tidak wajib disimpan sebagai tabel PostgreSQL. Jika
sekolah membutuhkan arsip file, file dapat disimpan secara terpisah di
penyimpanan server dengan akses terbatas.

------------------------------------------------------------------------

## 9. Teknologi yang Digunakan

  -----------------------------------------------------------------------
  Teknologi                           Peran
  ----------------------------------- -----------------------------------
  HTML                                Struktur halaman aplikasi.

  Tailwind CSS                        Desain antarmuka.

  JavaScript                          Interaksi dan preview data.

  PHP                                 Menangani upload, validasi, dan
                                      penyimpanan data.

  PhpSpreadsheet                      Membaca file Excel (`.xlsx`).

  PostgreSQL                          Menyimpan data utama SKILLENCE.

  Python                              Mengolah dan menganalisis data.

  Pandas & NumPy                      Membantu proses pengolahan data
                                      untuk Machine Learning.

  Scikit-learn                        Menjalankan algoritma Machine
                                      Learning, jika digunakan.

  Chart.js                            Menampilkan grafik perkembangan
                                      siswa.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 10. Hal yang Perlu Diperhatikan

1.  **Hak akses:** guru hanya boleh melihat dan mengelola data yang
    menjadi tanggung jawabnya.
2.  **Keamanan file:** batasi jenis dan ukuran file, periksa file yang
    diunggah, dan jangan menjalankan file upload sebagai program.
3.  **Privasi siswa:** data siswa hanya digunakan untuk kebutuhan
    pembelajaran dan diakses oleh pihak berwenang.
4.  **Pencegahan duplikasi:** proses import perlu memiliki aturan agar
    file yang sama tidak membuat nilai ganda.
5.  **Pencocokan siswa:** gunakan NIS sebagai identitas pencocokan,
    bukan nama saja.
6.  **Konfirmasi guru:** tampilkan preview sebelum data disimpan.
7.  **Koreksi data:** sediakan cara untuk memperbaiki data yang salah
    tanpa menghilangkan riwayat perubahan penting.
8.  **Hasil analisis:** Machine Learning membantu menemukan pola, bukan
    memberi label permanen kepada siswa.

------------------------------------------------------------------------

## 11. Kesimpulan

Dengan fitur Import Excel, guru dapat memasukkan banyak data sekaligus
tanpa harus mengetik satu per satu. SKILLENCE membaca file, memvalidasi
isinya, menampilkan preview, lalu menyimpan data yang sudah dikonfirmasi
ke PostgreSQL.

Alur utamanya:

**Guru mengisi Excel → Upload → Validasi → Preview → Konfirmasi →
PostgreSQL → Analisis → Laporan untuk guru.**

Rancangan ini menjadi dasar pengembangan fitur import SKILLENCE. Detail
implementasi seperti aturan kolom, batas nilai, dan kebijakan data ganda
dapat disesuaikan dengan format penilaian yang digunakan sekolah.
