# SKILLENCE — Rancangan Fitur Sistem

**Tagline:** *Discover Skills. Track Growth. Unlock Potential.*

## 1. Gambaran Umum

SKILLENCE (*Student Skill, Competency & Learning Analytics System*) adalah sistem berbasis web untuk membantu guru memantau perkembangan siswa secara menyeluruh. Sistem mengelola data akademik dan nonakademik, menampilkan perkembangan siswa, serta menggunakan Machine Learning untuk menemukan pola yang dapat membantu guru melakukan evaluasi.

Fokus utama SKILLENCE adalah membantu guru memahami perkembangan setiap siswa berdasarkan berbagai aspek, bukan hanya nilai ujian.

## 2. Daftar Fitur Utama

### 2.1 Dashboard

Halaman utama yang menampilkan ringkasan kondisi siswa dan kelas.

- Total siswa yang dipantau.
- Rata-rata nilai kelas.
- Persentase kehadiran.
- Ringkasan pencapaian kompetensi.
- Grafik perkembangan siswa.
- Ringkasan hasil analisis Machine Learning.
- Daftar peringatan yang perlu diperhatikan guru.

### 2.2 Manajemen Data Siswa

- Tambah, lihat, ubah, dan hapus data siswa.
- Menyimpan identitas siswa seperti NIS dan nama.
- Pengelompokan siswa berdasarkan kelas.
- Riwayat perpindahan kelas.
- Profil perkembangan setiap siswa.

### 2.3 Manajemen Penilaian

- Membuat dan mengelola tugas.
- Input nilai tugas per siswa.
- Input nilai ujian dan penilaian akademik lainnya.
- Input nilai praktik dan keterampilan.
- Mencatat pencapaian kompetensi.
- Feedback guru terhadap tugas.
- Riwayat penilaian siswa per periode.

### 2.4 Import Data Excel

Memudahkan guru memasukkan banyak data tanpa mengisi satu per satu.

- Upload file `.xlsx` dan `.csv`.
- Template Excel khusus SKILLENCE.
- Preview data sebelum import.
- Validasi NIS dan format nilai.
- Deteksi data duplikat.
- Ringkasan jumlah data berhasil dan gagal diimpor.
- Riwayat import file.

**Alur import Excel:**

1. Guru mengunduh template Excel SKILLENCE.
2. Guru mengisi daftar tugas dan nilai siswa.
3. Guru memilih kelas, mata pelajaran, dan periode.
4. Guru mengunggah file.
5. Sistem membaca dan menampilkan preview.
6. Sistem memvalidasi format, NIS, kode tugas, dan nilai.
7. Guru mengonfirmasi proses import.
8. Data yang valid disimpan ke PostgreSQL.
9. Sistem menampilkan ringkasan hasil import.

### 2.5 Monitoring Kehadiran dan Sikap

- Rekap kehadiran siswa.
- Persentase kehadiran.
- Penilaian kedisiplinan.
- Penilaian tanggung jawab.
- Penilaian kerja sama.
- Catatan partisipasi siswa.
- Riwayat monitoring per periode.

### 2.6 Student Development Profile

Salah satu fitur utama SKILLENCE. Setiap siswa memiliki halaman profil yang merangkum perkembangan dari berbagai aspek.

- Ringkasan nilai akademik, tugas, dan keterampilan.
- Pencapaian kompetensi.
- Persentase kehadiran.
- Ringkasan sikap dan partisipasi.
- Grafik perkembangan dari waktu ke waktu.
- Radar chart untuk membandingkan aspek perkembangan.
- Riwayat pencapaian dan catatan evaluasi guru.
- Perbandingan perkembangan antarperiode.

Contoh ringkasan profil:

| Aspek | Nilai Contoh |
|---|---:|
| Akademik | 85 |
| Tugas | 90 |
| Keterampilan | 80 |
| Kompetensi | 88 |
| Kehadiran | 95 |
| Sikap | 90 |
| Partisipasi | 85 |

*Angka di atas hanya contoh tampilan, bukan standar penilaian SKILLENCE.*

### 2.7 Machine Learning Analysis

Menggunakan algoritma K-Means untuk menemukan kelompok siswa berdasarkan kemiripan pola data perkembangan.

- Menjalankan analisis K-Means.
- Menentukan jumlah cluster dengan bantuan Silhouette Score.
- Menampilkan visualisasi hasil clustering.
- Melihat karakteristik setiap cluster.
- Membandingkan hasil analisis antarperiode.
- Menyimpan riwayat proses dan hasil analisis.

Contoh interpretasi cluster:

| Kelompok | Contoh Karakteristik |
|---|---|
| Cluster A | Performa relatif kuat pada sebagian besar aspek |
| Cluster B | Perkembangan tidak merata antar-aspek |
| Cluster C | Memerlukan perhatian dan evaluasi lebih lanjut |

**Catatan:** Nomor cluster dari K-Means tidak otomatis berarti tinggi, sedang, atau rendah. Guru perlu melihat karakteristik atau rata-rata fitur tiap cluster sebelum memberikan interpretasi.

### 2.8 Early Warning System

Membantu guru menemukan indikasi awal bahwa seorang siswa mungkin membutuhkan perhatian atau evaluasi lebih lanjut.

Contoh indikator:
- Nilai mengalami penurunan.
- Persentase kehadiran menurun.
- Kompetensi tertentu belum tercapai.
- Banyak nilai tugas yang belum tersedia.
- Perkembangan keterampilan cenderung stagnan.

Fitur:
- Daftar siswa yang perlu ditinjau.
- Alasan atau indikator yang memunculkan peringatan.
- Tingkat prioritas untuk membantu guru mengatur tindak lanjut.
- Status peninjauan oleh guru.
- Riwayat peringatan.

Peringatan harus didasarkan pada aturan atau indikator yang jelas. Hasil clustering saja tidak cukup untuk menyimpulkan bahwa siswa sedang mengalami masalah.

### 2.9 Recommendation System

Menyediakan saran tindak lanjut berdasarkan data perkembangan dan hasil evaluasi.

| Kondisi yang Teramati | Contoh Saran |
|---|---|
| Nilai akademik menurun | Tinjau pemahaman materi dan pertimbangkan pembelajaran tambahan |
| Keterampilan belum berkembang | Berikan latihan praktik yang sesuai |
| Kehadiran menurun | Lakukan komunikasi dan tindak lanjut sesuai kebijakan sekolah |
| Kompetensi belum tercapai | Pertimbangkan remedial atau latihan tambahan |

Fitur:
- Saran tindak lanjut berdasarkan indikator.
- Alasan rekomendasi ditampilkan.
- Guru dapat menerima, mengubah, atau menolak rekomendasi.
- Catatan tindak lanjut.
- Status dan riwayat rekomendasi.

Rekomendasi merupakan bahan pertimbangan. Guru tetap menentukan keputusan akhir.

### 2.10 Reports dan Export

- Laporan perkembangan individu.
- Laporan perkembangan kelas.
- Laporan nilai per mata pelajaran.
- Laporan kehadiran.
- Laporan pencapaian kompetensi.
- Laporan hasil analisis Machine Learning.
- Export laporan ke PDF dan Excel.

## 3. Struktur Menu Aplikasi

```text
SKILLENCE
│
├── Dashboard
│
├── Data Master
│   ├── Data Siswa
│   ├── Data Guru
│   ├── Data Kelas
│   └── Mata Pelajaran
│
├── Akademik
│   ├── Manajemen Tugas
│   ├── Input Nilai
│   ├── Import Excel
│   └── Kompetensi
│
├── Monitoring
│   ├── Kehadiran
│   ├── Sikap
│   └── Partisipasi
│
├── Student Development
│   ├── Profil Siswa
│   └── Perkembangan Siswa
│
├── AI Analytics
│   ├── K-Means Clustering
│   ├── Cluster Analysis
│   └── Early Warning
│
├── Recommendations
│
└── Reports
    ├── Laporan Individu
    └── Laporan Kelas
```

## 4. Prioritas Pengembangan

### Tahap 1 — Fondasi Sistem

- Login dan hak akses guru/admin.
- Dashboard dasar.
- Manajemen siswa dan kelas.
- Manajemen guru dan mata pelajaran.
- Manajemen tugas dan input nilai.
- Import Excel.
- Monitoring kehadiran.

### Tahap 2 — Analisis Perkembangan

- Monitoring kompetensi dan sikap.
- Student Development Profile.
- Grafik perkembangan siswa.
- Laporan individu dan kelas.

### Tahap 3 — Machine Learning

- Pengambilan data dari PostgreSQL.
- Preprocessing data.
- K-Means Clustering.
- Evaluasi Silhouette Score.
- Visualisasi dan interpretasi cluster.
- Penyimpanan riwayat analisis.
- Early Warning System.
- Recommendation System.

### Tahap 4 — Pengembangan Lanjutan

- Perbandingan perkembangan antarsemester.
- Export laporan PDF dan Excel.
- Audit aktivitas pengguna.
- Penyempurnaan dashboard dan visualisasi.

## 5. Fitur yang Menjadi Identitas SKILLENCE

1. **Student Development Profile** — membantu guru melihat perkembangan siswa secara menyeluruh.
2. **AI Analytics** — membantu menemukan pola perkembangan siswa menggunakan Machine Learning.
3. **Early Warning System** — memberikan sinyal awal ketika terdapat indikator yang perlu ditinjau guru.

Ketiganya saling terhubung: data dikumpulkan, perkembangan diringkas, pola dianalisis, lalu guru dapat mempertimbangkan tindak lanjut.

## 6. Prinsip Penggunaan dan Privasi

- Hasil Machine Learning bukan keputusan final tentang kemampuan atau masa depan siswa.
- Nomor cluster bukan label kualitas siswa.
- Peringatan harus menjelaskan indikator yang mendasarinya.
- Guru dapat meninjau dan mengoreksi data serta interpretasi.
- Akses data siswa dibatasi sesuai peran dan kewenangan.
- Sistem hanya mengumpulkan data yang diperlukan untuk tujuan pendidikan.
- Aktivitas penting seperti import, perubahan nilai, dan analisis perlu memiliki riwayat.

## 7. Kesimpulan

SKILLENCE dirancang sebagai sistem pemantauan perkembangan siswa yang menggabungkan pengelolaan data akademik, keterampilan, kompetensi, kehadiran, sikap, dan partisipasi. Melalui visualisasi, Machine Learning, Early Warning System, dan rekomendasi, SKILLENCE membantu guru memperoleh gambaran yang lebih lengkap untuk mendukung evaluasi dan tindak lanjut pembelajaran.

**SKILLENCE — Discover Skills. Track Growth. Unlock Potential.**
