# Nilaiku

Aplikasi pelacak nilai untuk mahasiswa Indonesia (English: [README.md](README.md)). Tiap mata kuliah punya komponen dan item berbobot, dan aplikasinya menunjukkan nilai sekarang dan prediksinya, nilai yang dibutuhkan untuk target huruf, IPS dan IPK. Bisa dipakai tanpa internet, bisa dipasang sebagai aplikasi (PWA), dan menyinkronkan data antar perangkat setelah kamu masuk.

- Data disimpan di perangkat dulu: semua langsung tersimpan (IndexedDB). Akun dan sinkron bersifat opsional.
- Privat sejak awal: tiap baris data milik satu akun dan database menolak menampilkannya ke orang lain (row level security, sudah diuji).
- Ada sisi serunya: Selly si sel, angka yang menghitung naik, konfeti, dan ruang kecil untuk santai.

## Menjalankan

```sh
npm install
npm run dev       # http://localhost:5173
npm test          # tes unit (Vitest)
npm run e2e       # tes browser (Playwright)
npm run lint
npm run build     # cek tipe, lalu build produksi di dist/
npm run preview   # tampilkan dist/ secara lokal (di sinilah service worker jalan)
```

Tanpa pengaturan Supabase, aplikasinya jalan sebagai aplikasi tamu yang hanya menyimpan di perangkat. `npm run e2e` menyalakan sendiri yang dibutuhkan: dua server dev (khusus tamu, dan satu dengan alamat Supabase palsu) dan build produksi lewat `vite preview` untuk tes offline.

Tes browser jalan di Chrome (yang sudah terpasang) dan di WebKit, mesin di balik semua browser iPhone, sebagai pengganti iPhone sungguhan. Pasang WebKit sekali dengan `npx playwright install webkit`.

## Menyiapkan akun, sinkron dan hosting

Langkah demi langkah dengan nama menu yang tepat: [docs/setup-supabase-vercel.id.md](docs/setup-supabase-vercel.id.md) (English: [docs/setup-supabase-vercel.en.md](docs/setup-supabase-vercel.en.md)). Singkatnya:

1. Buat proyek Supabase gratis, lalu jalankan `supabase/migrations/0001_init.sql` dan sesudahnya `0002_delete_account.sql` di SQL editor-nya.
2. Taruh **Project URL** dan **publishable key** (nama lamanya `anon` public key) di `.env.local` (salin dari `.env.example`). Jangan pernah key secret atau service_role, dan jangan pernah password database.
3. Masuk dengan Google (opsional): nyalakan provider Google di Supabase, lalu isi `VITE_GOOGLE_SIGN_IN=true`. Tombolnya tersembunyi sampai itu dilakukan.
4. Taruh hasil build di hosting mana pun yang melayani file statis; `vercel.json` sudah siap untuk Vercel (semua alamat diarahkan ke `index.html`, `sw.js` tidak pernah di-cache, dan header keamanan browser sudah diatur). Tambahkan alamat hosting itu ke Redirect URLs di Supabase.

Tidak ada yang diunggah atau dipasang dari repositori ini sampai pemiliknya bilang boleh.

## Isinya

| Lokasi             | Isi                                                                 |
| ------------------ | ------------------------------------------------------------------- |
| `src/lib/grading/` | Hitungan nilai murni. Tanpa React, Dexie atau Supabase.             |
| `src/db/`          | Skema Dexie (IndexedDB), repositori, hook, file cadangan.           |
| `src/sync/`        | Sinkron lewat antrean (outbox) antara Dexie dan Supabase.           |
| `src/auth/`        | Klien Supabase, sesi, masuk dan keluar.                             |
| `src/features/`    | Satu folder per layar.                                              |
| `src/copy/id.ts`   | Semua teks yang tampil di aplikasi (Bahasa Indonesia).              |
| `supabase/`        | Migrasi SQL dan tes aturan privasi baris.                           |
| `docs/`            | Panduan setup (Indonesia dan Inggris).                              |
| `e2e/`             | Tes Playwright (alur, aksesibilitas dengan axe, pemakaian offline). |

Cara kerjanya dalam beberapa baris:

- Setiap perubahan ditulis ke perangkat dan dimasukkan ke antrean. Mesin sinkron mengunggah antrean (induk dulu, baru anak) dan mengunduh yang berubah di server; server memberi cap waktunya sendiri, jadi jam HP yang salah tidak bisa mengacaukan urutan. Penghapusan bersifat lunak, jadi ikut tersinkron dan bisa dibatalkan.
- Baris yang ditolak database untuk selamanya ditandai dan dilewati (bukan dibuang), jadi satu baris bermasalah tidak menghentikan yang lain. Baris di server yang tidak bisa dibaca versi ini juga dilewati dan muncul sebagai catatan di Pengaturan, Akun.
- Pembulatan mengikuti skala tiap mata kuliah (dua desimal secara bawaan; bilangan bulat juga bisa), dan saran nilai yang dibutuhkan selalu cocok dengan huruf yang ditampilkan.

## Cadangan

Pengaturan, Data: "Ekspor data (JSON)" menyimpan semuanya dalam satu file; "Impor data" membacanya kembali, digabung dengan yang ada atau menggantikannya. File diperiksa dengan skema yang sama seperti data dari server dan membawa `schemaVersion`. Cadangan dari akun lain mendapat id baris baru saat diimpor, jadi tidak pernah bentrok dengan baris akun lama di server.

## Pemeriksaan

- Tes unit untuk hitungan nilai (termasuk tes properti), database, sinkron, cadangan, penanganan sesi dan nada teks.
- Alur browser di ukuran HP dan laptop di Chrome, layar masuk dengan Supabase palsu, pemakaian offline pada build produksi, audit aksesibilitas axe untuk setiap halaman dan dialog di dua tema, dan alur yang sama di WebKit.
- Lighthouse pada build produksi (profil mobile): performa 90 sampai 100, aksesibilitas 100.

Belum diperiksa dari sini: proyek Supabase sungguhan (dua perangkat yang bersinkron, email tautan sungguhan, row level security sungguhan lewat `supabase test db` yang butuh Docker), masuk dengan Google ke Google sungguhan, dan iPhone fisik.
