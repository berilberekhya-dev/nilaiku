# Panduan setup Nilaiku: Supabase dan Vercel (Bahasa Indonesia)

English version: [setup-supabase-vercel.en.md](setup-supabase-vercel.en.md)

Waktunya sekitar 30 menit dan semuanya gratis. Aplikasinya sudah jalan tanpa semua ini (datanya disimpan di perangkat). Supabase menambah akun dan sinkron antara HP dan laptop, Vercel menaruh aplikasinya di alamat web.

Nama menu di dashboard kadang berubah. Kalau tombolnya tidak ada di tempat yang disebut di sini, cari namanya lewat kotak pencarian di dashboard itu.

## 1. Supabase

1. Buka <https://supabase.com> dan masuk (pakai akun Geva). Pilih **New project**.
   - Nama: `nilaiku`.
   - Database password: biarkan dibuatkan otomatis, lalu simpan di password manager. Aplikasinya tidak pernah butuh password ini. Jangan pernah menempelkannya di proyek ini atau di chat.
   - Region: yang terdekat (Singapore, `ap-southeast-1`). Paket: Free.
2. Buka **SQL Editor**, lalu **New query**. Buka file `supabase/migrations/0001_init.sql` dari proyek ini, salin semuanya, tempel, lalu tekan **Run**. Harusnya muncul tanda berhasil. Lakukan hal yang sama untuk `supabase/migrations/0002_delete_account.sql`.
   Ini membuat tabel-tabelnya dan aturan yang menjaga data tiap mahasiswa tetap pribadi (row level security).
3. Buka **Authentication**, lalu **URL Configuration**.
   - **Site URL**: sementara `http://localhost:5173` (diganti di bagian 3, langkah 3).
   - **Redirect URLs**: tambahkan `http://localhost:5173/**`.
4. Ambil dua nilai yang dibutuhkan aplikasi. Tekan tombol **Connect** di bagian atas halaman proyek, atau buka **Project Settings**, lalu **API Keys**.
   - **Project URL**: bentuknya `https://abcdefgh.supabase.co`.
   - **Publishable key**: diawali `sb_publishable_`. Proyek lama menyebut yang sama `anon` public key (diawali `eyJ`), dan itu juga bisa dipakai.
   - Jangan pakai key **secret** atau **service_role**. Keduanya menembus semua aturan privasi dan tidak boleh ada di proyek ini.
5. Di folder proyek, salin `.env.example` menjadi `.env.local`, lalu isi:

   ```
   VITE_SUPABASE_URL=https://abcdefgh.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_xxxxxxxx
   VITE_GOOGLE_SIGN_IN=false
   ```

   (Nama variabelnya tetap `ANON_KEY`; isi dengan publishable key. Nama `VITE_SUPABASE_PUBLISHABLE_KEY` juga bisa.) `.env.local` diabaikan git, jadi tidak pernah ikut terunggah.

6. Jalankan `npm run dev`, buka <http://localhost:5173>, pilih **Masuk dengan email**, lalu buka tautan di email pada perangkat yang sama. Di Pengaturan, bagian **Akun**, harusnya tertulis kamu sudah masuk. Coba tambah nilai di browser HP dan lihat muncul di laptop dalam beberapa detik.

7. Buat email membawa kode enam angka juga. Ini perlu di iPhone: aplikasi yang ditambahkan ke Layar Utama tidak berbagi penyimpanan dengan Safari, jadi tautan di email (yang terbuka di Safari) tidak bisa memasukkan aplikasinya, tapi mengetik kodenya bisa. Buka **Authentication**, lalu **Emails**, lalu **Templates**, pilih **Magic link**, dan tambahkan baris ini ke pesannya:

   ```html
   <p>Kode masuk: {{ .Token }}</p>
   ```

   Halaman masuk di aplikasi lalu menampilkan kotak "Kode dari email".

Perlu diketahui:

- Pengirim email bawaan Supabase hanya mengirim beberapa email per jam. Untuk dipakai tiap hari, pasang pengirim email sendiri (**Authentication**, lalu **Emails**, lalu **SMTP Settings**; paket gratis layanan email transaksional sudah cukup) atau pakai masuk dengan Google di bawah.
- Proyek gratis **di-pause kalau seminggu hampir tidak ada aktivitas**. Tidak ada yang hilang: buka dashboard dan tekan **Restore project** (bisa sampai setahun). Memakai aplikasinya sudah dihitung sebagai aktivitas.

## 2. Masuk dengan Google (opsional)

Tombol "Masuk dengan Google" baru muncul kalau `VITE_GOOGLE_SIGN_IN=true`.

1. Google Cloud Console (<https://console.cloud.google.com>): buat proyek, lalu **APIs & Services**, **OAuth consent screen** (External, nama aplikasi Nilaiku, emailmu), lalu **Credentials**, **Create credentials**, **OAuth client ID**, tipe **Web application**.
   - **Authorized JavaScript origins**: `http://localhost:5173` dan nanti alamat Vercel-mu.
   - **Authorized redirect URIs**: `https://<project-ref>.supabase.co/auth/v1/callback` (Project URL ditambah `/auth/v1/callback`). Ini alamat Supabase, bukan alamat aplikasinya.
2. Supabase: **Authentication**, **Sign In / Providers** (atau **Providers**), **Google**: nyalakan, lalu tempel **Client ID** dan **Client Secret** dari Google. Keduanya tinggal di Supabase dan tidak pernah masuk ke proyek ini.
3. Isi `VITE_GOOGLE_SIGN_IN=true` di `.env.local` (dan nanti di Vercel), lalu jalankan ulang `npm run dev`.

Kalau tombolnya ditekan padahal Google belum dinyalakan di Supabase, muncul halaman error polos dari Supabase ("provider is not enabled"). Nyalakan dulu.

## 3. GitHub dan Vercel

1. GitHub: buat repositori kosong baru di akun yang akan memilikinya (tanpa README, tanpa .gitignore). Kasih tahu Claude alamatnya, misalnya `https://github.com/berilberekhya-dev/nilaiku`. Setelah itu Claude memasangnya sebagai remote dan mengunggah (ini baru terjadi setelah kamu bilang go).
2. Vercel (<https://vercel.com>): daftar dengan GitHub, lalu **Add New**, **Project**, pilih repositorinya, **Import**.
   - Framework Preset: **Vite** (terdeteksi sendiri). Build command `npm run build`, output `dist`. Tidak perlu diubah.
   - **Environment Variables**: tambahkan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dengan nilai yang sama seperti di `.env.local`, dan `VITE_GOOGLE_SIGN_IN` (`true` hanya kalau bagian 2 sudah selesai).
   - Tekan **Deploy**. Kamu dapat alamat seperti `https://nilaiku-xxxx.vercel.app`.
3. Kembali ke Supabase, **Authentication**, **URL Configuration**:
   - **Site URL**: alamat Vercel tadi.
   - **Redirect URLs**: tambahkan `https://nilaiku-xxxx.vercel.app/**` (yang localhost biarkan untuk pengembangan).
   - Kalau pakai Google, tambahkan juga alamat Vercel ke **Authorized JavaScript origins** di Google Cloud.
4. Setiap unggahan ke `main` otomatis dipasang ulang. Orang yang sudah punya aplikasinya melihat pesan **Muat ulang** saat versi baru siap.

## 4. Pasang di HP

- Android (Chrome): buka alamatnya, menu, **Pasang aplikasi** (atau **Install app**). Di Pengaturan, bagian **Tentang**, ada petunjuk yang sama.
- iPhone (Safari): buka alamatnya, **Bagikan**, **Tambahkan ke Layar Utama**. Lakukan ini walaupun kamu hanya pakai lewat browser: Safari menghapus data situs yang sekitar seminggu tidak dibuka, tapi tidak untuk aplikasi di Layar Utama. Kalau sudah masuk dengan akun, ada juga salinan di server.

## Kalau ada yang tidak beres

| Yang terlihat                                                                                             | Artinya                                                                                                                                                                |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tautan di email membuka `localhost` atau muncul "redirect URL not allowed"                                | Alamatnya belum ada di **Redirect URLs**, atau **Site URL** masih `localhost`.                                                                                         |
| "Invalid API key" atau chip sinkron kosong                                                                | Dua nilai di `.env.local` (atau di Vercel) salah atau kosong. Di Vercel, setelah mengubah variabel tekan **Redeploy**: nilainya ikut dimasukkan saat build.            |
| "Unsupported provider: provider is not enabled"                                                           | Google belum dinyalakan di Supabase (bagian 2, langkah 2).                                                                                                             |
| Chip bertuliskan "Belum tersinkron, coba lagi"                                                            | Tidak ada koneksi, atau proyek sedang di-pause (pulihkan di dashboard). Datamu aman di perangkat.                                                                      |
| Masuk dan sinkron gagal hanya di situs yang sudah online, dan konsol browser menulis "Refused to connect" | Header keamanan di `vercel.json` hanya mengizinkan `*.supabase.co`. Kalau proyek Supabase-mu punya domain sendiri, tambahkan ke `connect-src` di file itu lalu unggah. |
| "N data ... belum bisa dibaca" di Pengaturan, Akun                                                        | Perangkat lain memakai versi yang lebih baru. Muat ulang aplikasinya untuk versi terbaru.                                                                              |
