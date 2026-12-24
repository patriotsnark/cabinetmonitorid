# Panduan administrator

Masuk melalui `/admin`. Bahasa dapat diganti di kanan atas.

## Peran

| Peran | Dapat melakukan |
|---|---|
| Analis | Memasukkan data, mengunggah dokumen dan foto, mengimpor, menghitung, dan mengajukan penilaian |
| Verifikator | Memverifikasi atau menolak bukti, menyetujui, menerbitkan, dan mengembalikan penilaian |
| Administrator | Semua di atas, ditambah pengguna, logo, periode, dan pengaturan |

Orang yang memasukkan data tidak dapat memverifikasinya sendiri. Aturan ini dapat dimatikan di **Pengaturan**, dan perubahannya tercatat dalam jejak audit.

## Langkah pertama setelah pemasangan

1. **Pengaturan > Logo Situs.** Bawaannya logo ICPM. Unggah berkas hanya jika ingin menggantinya. Logo tampil di situs, laporan PDF, dan aplikasi Android.
2. **Pengaturan > Pengguna.** Buat minimal satu analis dan satu verifikator.
3. **Pejabat dan foto.** Unggah foto resmi, atur posisi wajah, dan isi tautan sumbernya. Untuk banyak foto sekaligus, buka "Unggah Banyak Foto" dan beri nama berkas sesuai nama pejabat, misalnya `airlangga-hartarto.jpg`. Gunakan penyaring "Hanya yang belum punya foto". Untuk mengambil dari artikel Wikipedia, buka "Ambil dari Wikimedia Commons", cari, cocokkan setiap wajah dengan namanya, kosongkan centang yang keliru, konfirmasi, lalu ambil. Hanya berkas berlisensi bebas yang diterima, dan kreditnya ikut disimpan. Verifikator kemudian menyetujui setiap foto. Alat yang sama mengambil logo institusi. Server memerlukan akses internet ke `wikipedia.org` dan `wikimedia.org`.
4. **Verifikasi > Jabatan.** Cocokkan jabatan yang menunggu dengan Keppres.

## Dari bukti ke nilai

1. **Tambah data**, **Impor Excel dan CSV**, atau **Dokumen dan AI** untuk memasukkan bukti. Setiap bukti wajib memiliki sumber.
2. **Verifikasi**. Buka sumbernya, cocokkan angkanya, lalu verifikasi atau tolak dengan alasan.
3. **Penilaian > Hitung ulang**. Sistem menghitung draf untuk semua pejabat aktif.
4. Analis memilih **Ajukan**. Verifikator memilih **Setujui**, lalu **Terbitkan**.

Penilaian yang sudah terbit tidak pernah ditimpa. Bila bukti berubah, hitung ulang untuk membuat revisi baru. Situs tetap menampilkan revisi lama sampai revisi baru terbit.

## Perombakan kabinet

Buka **Perombakan**. Isi tanggal, judul, dan nomor Keppres, lalu tambahkan siapa yang berhenti dan siapa yang diangkat. Semua perubahan diterapkan sekaligus. Kursi yang ditinggalkan otomatis ditandai kosong, dan pejabat yang keluar pindah ke arsip.

Setelah itu perbarui tanggal pemeriksaan susunan kabinet di **Pengaturan**.

## Impor

Unduh templat, isi lembar yang diperlukan, lalu pilih **Periksa**. Sistem menunjukkan baris dan kolom yang salah. Data baru ditulis bila semua baris lolos. Angka boleh memakai format 1.234,5.

## Dokumen dan AI

Unggah PDF, DOCX, XLSX, CSV, atau TXT. Pilih lembaga dan periode, lalu **Analisis dokumen**. Setiap usulan menampilkan kutipan dan halamannya. Usulan yang kutipannya tidak ada di dokumen langsung dibuang.

Menerima usulan belum menjadikannya bukti sah. Usulan itu masih masuk antrean verifikasi. Dokumen hasil pindai tanpa teks belum didukung.

## Jejak audit

Setiap perubahan tercatat permanen. Pilih **Uji keutuhan** untuk memastikan tidak ada catatan yang diubah langsung di basis data.
