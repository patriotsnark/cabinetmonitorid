# Panduan Menerbitkan ICPM di GitHub

## Menayangkan situs

1. Buat repositori kosong di github.com. Pilih **Public** bila memakai akun gratis, karena akun gratis hanya bisa memakai Pages dari repositori publik.
2. Dari folder ini, jalankan:

```bash
git init -b main
git add .
git commit -m "ICPM 1.4.0"
git remote add origin https://github.com/NAMA-ANDA/icpm.git
git push -u origin main
```

   Bila lebih nyaman tanpa terminal, buka folder ini di aplikasi GitHub Desktop, lalu pilih **Publish repository**.
3. Di repositori, buka **Settings > Pages**. Pada **Source**, pilih **GitHub Actions**.
4. Buka **Actions > Publish website**, lalu pilih **Run workflow**. Prosesnya sekitar lima menit. Alamat situs muncul di akhir, biasanya `https://NAMA-ANDA.github.io/icpm/`.

Setelah itu, setiap perubahan yang dikirim ke cabang `main` memperbarui situs secara otomatis.

## Yang ada di GitHub Pages dan yang tidak

| Bagian | GitHub Pages | Server sendiri |
|---|---|---|
| Seluruh situs publik dalam dua bahasa, tahun 2024, 2025, dan 2026 | Ya | Ya |
| Laporan PDF, Excel, dan CSV | Ya | Ya |
| Halaman administrasi untuk mengunggah foto, menambah data, dan menyetujui penilaian | Tidak | Ya |
| API dan pembaruan langsung ke aplikasi Android | Tidak | Ya |

GitHub Pages hanya menyajikan berkas. Halaman administrasi memerlukan basis data yang terus menyala, jadi harus ada server.

## Domain sendiri

Situs memakai alamat relatif, jadi berjalan di domain apa pun tanpa mengubah kode.

**GitHub Pages**

1. Buka **Settings > Pages > Custom domain**, isi domain Anda, lalu **Save**. Lakukan ini sebelum mengatur DNS.
2. Di pengelola DNS domain, buat catatan berikut:

| Jenis | Nama | Isi |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | NAMA-ANDA.github.io |

3. Tunggu sampai 24 jam, lalu centang **Enforce HTTPS**. Berkas `CNAME` tidak diperlukan.

**Cloudflare Pages**

1. Di Cloudflare, buat token API dengan izin **Cloudflare Pages: Edit** dan catat Account ID.
2. Di repositori, buka **Settings > Secrets and variables > Actions**. Isi secret `CLOUDFLARE_ACCOUNT_ID` dan `CLOUDFLARE_API_TOKEN`, lalu variable `CLOUDFLARE_PROJECT`, misalnya `icpm`.
3. Jalankan **Actions > Publish to Cloudflare**. Alamatnya menjadi `https://icpm.pages.dev` bila nama itu masih tersedia.
4. Buka proyeknya di **Workers & Pages > Custom domains** untuk menambahkan domain.

Unggah manual lewat peramban dibatasi 1.000 berkas, sedangkan situs ini berisi sekitar 1.550 berkas. Karena itu dipakai alur otomatis.

## Menjalankan platform lengkap

- **Dengan Docker** di komputer atau server mana pun. Ikuti `DEPLOYMENT.md`.
- **Dengan render.com.** Hubungkan repositori ini, pilih **New > Blueprint**, isi `ICPM_ADMIN_EMAIL` dan `ICPM_ADMIN_PASSWORD` (minimal 12 karakter), lalu ganti kata sandinya saat pertama kali masuk.

## Jangan pernah diunggah

- Folder `android/signing/`. Siapa pun yang memegang kunci itu dapat menerbitkan pembaruan aplikasi atas nama Anda.
- Berkas `deploy/.env` dan kunci API apa pun.

Berkas `.gitignore` sudah mengecualikan keduanya.
