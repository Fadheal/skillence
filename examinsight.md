# ExamInsight — Sistem Rekap dan Evaluasi Hasil Ujian

## 1. Gambaran Umum
ExamInsight adalah aplikasi web untuk membantu guru merekap hasil ujian dan melihat gambaran pencapaian kelas. Sistem menyajikan statistik sederhana, seperti rata-rata, nilai tertinggi dan terendah, distribusi nilai, serta daftar materi yang perlu ditinjau berdasarkan hasil evaluasi guru.

## 2. Masalah yang Diangkat
- Rekap nilai secara manual membutuhkan waktu.
- Guru perlu melihat gambaran hasil kelas, bukan hanya nilai masing-masing siswa.
- Hasil evaluasi dan catatan tindak lanjut dapat tersebar di beberapa dokumen.

## 3. Kolaborasi Mata Pelajaran
- **RPL:** pembuatan aplikasi web dan pengelolaan data.
- **Matematika:** perhitungan rata-rata, median, persentase, dan distribusi.
- **Mata pelajaran terkait:** penyusunan soal, indikator, dan evaluasi pembelajaran.

## 4. Pengguna
- **Guru:** memasukkan nilai, melihat rekap, dan menulis tindak lanjut.
- **Admin:** mengelola akun, kelas, dan mata pelajaran.

## 5. Fitur Utama
1. Input nilai ujian secara manual atau impor CSV.
2. Rekap nilai per kelas dan mata pelajaran.
3. Statistik nilai: rata-rata, median, nilai tertinggi, dan terendah.
4. Grafik distribusi nilai.
5. Daftar siswa yang perlu ditinjau berdasarkan kriteria yang ditetapkan guru.
6. Catatan evaluasi dan tindak lanjut pembelajaran.
7. Ekspor laporan.

## 6. Alur Kerja
1. Guru memilih kelas, mata pelajaran, dan ujian.
2. Guru memasukkan atau mengimpor nilai.
3. Sistem memvalidasi format dan menghitung statistik.
4. Dashboard menampilkan rekap dan grafik.
5. Guru meninjau hasil, memberi catatan, dan menentukan tindak lanjut.
6. Laporan dapat diunduh atau dicetak.

## 7. Data yang Dibutuhkan
- Data kelas dan siswa.
- Mata pelajaran dan identitas ujian.
- Nilai siswa.
- Batas kriteria ketuntasan yang ditetapkan sekolah/guru.
- Catatan evaluasi dan tindak lanjut.

## 8. Teknologi
- Frontend: HTML, Tailwind CSS, JavaScript.
- Backend: PHP.
- Database: PostgreSQL atau MySQL.
- Grafik: Chart.js.
- Tidak memerlukan Machine Learning.

## 9. Batasan Versi Awal
Analisis berupa statistik deskriptif dan aturan yang ditentukan guru. Sistem tidak memberi diagnosis kemampuan siswa atau menentukan keputusan akademik secara otomatis.

## 10. Hasil yang Diharapkan
Guru dapat melakukan rekap dan evaluasi hasil ujian dengan lebih cepat, lalu menggunakan informasi tersebut untuk merencanakan tindak lanjut pembelajaran.
