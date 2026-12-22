# Menyiapkan Nilaiku dengan Neon dan Vercel

Nilaiku bisa dipakai tanpa akun: semua data tetap di HP atau laptop. Langkah-langkah ini menambahkan akun, supaya data juga tersimpan di database dan muncul di semua perangkat. Semuanya gratis dan tidak perlu kartu kredit. Siapkan sekitar 30 menit.

- **Neon** (<https://neon.com>) menyimpan database dan mengurus proses masuk (kode lewat email, dan Google).
- **GitHub** menyimpan kodenya. **Vercel** menaruh aplikasinya di internet.

**Yang kamu salin.** Hanya dua alamat web dari Neon: **Auth URL** dan **Data API URL**. Keduanya publik dan aman ditempel ke chat. Jangan pernah membagikan _connection string_ (yang diawali `postgresql://`), password apa pun, atau kunci yang bertanda secret.

Neon kadang mengganti nama menunya. Kalau nama di bawah tidak ada di layarmu, cari kata yang sama di sekitarnya.

## 1. Buat proyek Neon

1. Daftar di <https://neon.com> (lewat GitHub, Google, atau email).
2. **New Project**. Project name: `nilaiku`. Region: pilih region **AWS** yang dekat denganmu (Singapore kalau ada). Neon Auth hanya jalan di region AWS. Versi Postgres biarkan saja (untuk Data API harus 18 atau lebih rendah). Kalau layarnya menawarkan **Neon Auth** di bagian layanan, centang.
3. **Create project**. Kamu masuk ke halaman Overview proyeknya.

Satu proyek Neon adalah database untuk satu aplikasi. Paket gratis boleh sampai 100 proyek, dan tidak ada yang di-pause karena lama tidak dipakai: database sebuah proyek tidur setelah 5 menit tidak dipakai dan bangun dalam sepersekian detik saat ada permintaan berikutnya. Tiap proyek gratis punya penyimpanan 1 GB dan 100 jam komputasi per bulan; Nilaiku hanya memakai sebagian kecil.

## 2. Nyalakan sistem masuk dan Data API

Urutannya penting: lakukan ini sebelum langkah 3.

1. Di menu kiri buka **Better Auth**, lalu tekan **Enable Auth** (di sebagian layar berupa saklar bernama **Managed Better Auth**). Setelah itu buka **Settings**, **Better Auth**, dan pastikan **Sign-up and Sign-in with Email** menyala. Nilaiku hanya memakai kode lewat email; password tidak pernah dipakai.
2. Di menu kiri buka **Postgres database**, **Data API**. Pastikan branch-nya `production`, centang **Use Neon Auth** dan **Grant public schema access**, lalu tekan **Enable Data API**.

## 3. Buat tabel-tabelnya

1. **Postgres database**, **SQL Editor**. Branch `production`, database `neondb`.
2. Buka file [`neon/schema.sql`](../neon/schema.sql) di proyek ini, salin seluruh isinya, tempel ke editor, lalu tekan **Run**. Kalau muncul pesan agar menyalakan Data API dulu, lakukan langkah 2 lalu jalankan lagi. Aman dijalankan berulang.
3. Kembali ke **Data API** dan tekan **Refresh schema cache** (API baru tahu ada tabel baru setelah kamu menekannya).

## 4. Salin dua alamat

- **Auth URL**: **Settings**, **Better Auth**, **Project Info**. Bentuknya `https://ep-sesuatu.neonauth.us-east-2.aws.neon.tech/neondb/auth` dan berakhir dengan `/auth`.
- **Data API URL**: **Data API**, bagian **API URL**. Bentuknya `https://ep-sesuatu.apirest.us-east-2.aws.neon.tech/neondb/rest/v1` dan berakhir dengan `/rest/v1`.

## 5. Coba di komputermu sendiri

1. Di folder proyek, salin `.env.example` menjadi `.env.local` (PowerShell: `Copy-Item .env.example .env.local`) lalu buka dengan Notepad.
2. Isi dua alamat tadi: `VITE_NEON_DATA_API_URL=` (Data API URL) dan `NEON_AUTH_URL=` (Auth URL). Tidak ada yang lain. Simpan.
3. `npm install`, lalu `npm run dev`, lalu buka <http://localhost:5173>. Pilih **Kirim kode ke email**, ketik emailmu, lalu ketik kode enam angka yang masuk (cek juga folder spam). Kamu sudah masuk. Tambahkan satu semester, tunggu beberapa detik: chip-nya bertuliskan **Tersinkron ✓**.
4. Buka aplikasinya di browser kedua (atau jendela pribadi), masuk dengan email yang sama: datanya muncul. Ini ujian sungguhan bahwa sinkronisasinya jalan. Perubahan di satu perangkat sampai ke perangkat lain dalam sekitar 30 detik, atau langsung saat aplikasi dibuka.

`localhost` jalan tanpa pengaturan tambahan karena Neon mengizinkannya secara bawaan selama kamu mengembangkan. Pakai Chrome atau Edge untuk uji lokal ini: Safari tidak menyimpan cookie masuk di alamat `http://localhost` biasa (situs online yang memakai `https` jalan di Safari, dan itulah tujuan langkah 7.2).

## 6. Masuk dengan Google (opsional)

Tombolnya tetap tersembunyi sampai kamu melakukan ini.

1. Google Cloud Console (<https://console.cloud.google.com>): buat proyek, lalu **APIs & Services**, **OAuth consent screen** (External, isi nama aplikasi dan emailmu), lalu **Credentials**, **Create credentials**, **OAuth client ID**, jenis **Web application**.
2. Di **Authorized redirect URIs** tambahkan Auth URL-mu diikuti `/callback/google`, misalnya `https://ep-sesuatu.neonauth.us-east-2.aws.neon.tech/neondb/auth/callback/google`.
3. Salin **Client ID** dan **Client secret**. Di Neon: proyek **Settings**, **Auth**, **OAuth providers**: hapus entri Google yang memakai kunci bersama, lalu **Add OAuth provider**, Google, dan tempel Client ID serta secret-mu. (Kunci bersama Neon hanya untuk uji coba: layar Google akan menampilkan nama Neon, bukan Nilaiku.)
4. Isi `VITE_GOOGLE_SIGN_IN=true` di `.env.local` (dan nanti di Vercel).

Selama layar persetujuan Google berstatus _Testing_, hanya alamat email yang kamu daftarkan sebagai test user yang bisa masuk. Publikasikan kalau orang lain perlu memakainya.

## 7. GitHub dan Vercel

1. **GitHub**: buat repositori kosong baru di akun yang akan memilikinya (tanpa README, tanpa .gitignore). Kasih tahu Claude alamatnya, misalnya `https://github.com/berilberekhya-dev/nilaiku`. Setelah itu Claude memasangnya sebagai remote dan mengunggah (ini baru terjadi setelah kamu bilang go).
2. **Alamat masuk.** Proses masuk lewat alamat aplikasi sendiri (`/neon-auth`), karena Safari di iPhone membuang cookie dari situs lain. Fungsi kecil `api/neon-auth.ts` meneruskan permintaan itu ke Neon (`rewrite` biasa tidak bisa: Neon Auth menolak header `X-Forwarded-Host` yang ditambahkan Vercel). Auth URL-mu ditulis di bagian atas file itu. Kirim saja Auth URL ke Claude, nanti Claude yang mengisinya; untuk proyek lain, ubah baris itu atau isi `NEON_AUTH_URL` di Vercel.
3. **Vercel** (<https://vercel.com>): daftar dengan GitHub, **Add New**, **Project**, pilih repositorinya, **Import**.
   - Framework Preset: **Vite** (terdeteksi sendiri). Tidak perlu diubah.
   - **Environment Variables**: tidak perlu apa-apa. Data API URL sudah ada di `.env.production`, yang dibaca saat build (variabel `VITE_NEON_DATA_API_URL` di Vercel menang atas file itu). Kalau kamu sudah melakukan langkah 6, tambahkan `VITE_GOOGLE_SIGN_IN` berisi `true`.
   - **Deploy**. Kamu dapat alamat seperti `https://nilaiku-xxxx.vercel.app`. Kalau nama polos `nilaiku` sudah dipakai, Vercel menambahkan sesuatu (di sini `nilaiku-eight`): pakai alamat yang tertulis di **Settings**, **Domains**, bukan tebakanmu.
   - **Settings**, **Deployment Protection**: matikan **Vercel Authentication**, kalau tidak setiap orang yang membuka aplikasi lebih dulu diminta masuk ke Vercel.
4. **Kembali ke Neon**: **Auth**, **Configuration**, **Domains** (atau tab **Auth** di **Settings** proyek, bagian trusted domains): tambahkan `https://nilaiku-xxxx.vercel.app` persis, dengan `https://` dan tanpa garis miring di akhir. Jangan tambahkan `https://*.vercel.app`: itu mempercayai semua situs di Vercel.
5. Setiap unggahan ke `main` otomatis dipasang ulang. Orang yang sudah punya aplikasinya melihat pesan **Muat ulang** saat versi baru siap.

Kalau situs onlinenya sudah jalan, kamu boleh mematikan akses localhost di pengaturan Auth Neon (daftar periksa produksi Neon menyarankannya) dan menyalakannya lagi saat mengembangkan.

## 8. Pasang di HP

- Android (Chrome): buka alamatnya, menu, **Pasang aplikasi** (atau **Install app**). Di Pengaturan, bagian **Tentang**, ada petunjuk yang sama.
- iPhone (Safari): buka alamatnya, **Bagikan**, **Tambahkan ke Layar Utama**. Lakukan ini walaupun kamu hanya pakai lewat browser: Safari menghapus data situs yang sekitar seminggu tidak dibuka, tapi tidak untuk aplikasi di Layar Utama. Kalau sudah masuk dengan akun, ada juga salinan di server.

## Kalau ada yang tidak beres

| Yang terlihat                                                            | Artinya                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| File SQL menulis "Turn on the Data API first"                            | Lakukan langkah 2 (Better Auth dan Data API), lalu jalankan filenya lagi.                                                                                                                                                                                                  |
| "Kodenya belum terkirim" atau kodenya tidak datang                       | Cek folder spam. Pengirim email bersama milik Neon untuk uji coba dan terbatas: tunggu beberapa menit. Kalau penggunanya banyak, tambahkan penyedia email sendiri di pengaturan Auth Neon.                                                                                 |
| "Terlalu sering meminta kode"                                            | Terlalu banyak kode diminta dalam waktu singkat. Tunggu beberapa menit.                                                                                                                                                                                                    |
| Kirim kode gagal hanya di situs online, dan ada tulisan "INVALID_ORIGIN" | Alamat situsnya belum ada di trusted domains Neon (langkah 7.4).                                                                                                                                                                                                           |
| Sudah masuk, tapi chip menulis "Belum tersinkron, coba lagi"             | Data API URL salah atau kosong, atau **Refresh schema cache** belum ditekan setelah SQL (langkah 3). Cek juga pemakaian di Neon: kalau batas gratis habis, database berhenti sampai bulan depan.                                                                           |
| Jalan di laptop, tapi di situs online masuknya tidak terjadi apa-apa     | Auth URL di `api/neon-auth.ts` (atau `NEON_AUTH_URL` di Vercel) salah (langkah 7.2), atau alamat situsnya belum ada di trusted domains Neon. Pasang ulang setelah diperbaiki.                                                                                              |
| Variabel di Vercel diubah tapi tidak ada yang berubah                    | Di Vercel tekan **Redeploy**: nilainya ikut dimasukkan saat aplikasi dibuat.                                                                                                                                                                                               |
| "N data ... belum bisa dibaca" di Pengaturan, Akun                       | Perangkat lain memakai versi yang lebih baru. Muat ulang aplikasinya untuk versi terbaru.                                                                                                                                                                                  |
| Setelah **Hapus akun**, emailnya masih terdaftar di Neon                 | **Hapus akun** menghapus semua data seseorang dan catatan masuknya (sudah diperiksa di proyek sungguhan). Akun uji yang dibuat dengan cara lain bisa tertinggal di daftar pengguna Neon: lihat dengan `select * from neon_auth."user";` di SQL Editor lalu hapus barisnya. |
