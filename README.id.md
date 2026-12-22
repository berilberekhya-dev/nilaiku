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

Tanpa pengaturan Neon, aplikasinya jalan sebagai aplikasi tamu yang hanya menyimpan di perangkat. `npm run e2e` menyalakan sendiri yang dibutuhkan: dua server dev (khusus tamu, dan satu dengan alamat Neon palsu) dan dua build produksi lewat `vite preview` (tanpa dan dengan pengaturan Neon) untuk tes offline dan header keamanan.

Tes browser jalan di Chrome (yang sudah terpasang) dan di WebKit, mesin di balik semua browser iPhone, sebagai pengganti iPhone sungguhan. Pasang WebKit sekali dengan `npx playwright install webkit`. Pakai `--workers=2` untuk seluruh tes: dengan lebih banyak browser sekaligus, laptop jadi cukup lambat sampai tes kehabisan waktu.

## Menyiapkan akun, sinkron dan hosting

Database dan sistem masuknya memakai [Neon](https://neon.com) (gratis: sampai 100 proyek, tidak ada yang di-pause karena lama tidak dipakai). Langkah demi langkah untuk pemula, dengan nama menu yang tepat: [docs/setup-neon-vercel.id.md](docs/setup-neon-vercel.id.md) (English: [docs/setup-neon-vercel.en.md](docs/setup-neon-vercel.en.md)). Singkatnya:

1. Buat proyek Neon gratis, nyalakan Better Auth dan Data API (dengan "Use Neon Auth"), lalu tempel [`neon/schema.sql`](neon/schema.sql) ke SQL Editor.
2. Taruh **Data API URL** di `.env.local` sebagai `VITE_NEON_DATA_API_URL`, dan **Auth URL** sebagai `NEON_AUTH_URL` (salin dari `.env.example`). Keduanya alamat publik. Jangan pernah connection string atau password.
3. Masuknya lewat kode enam angka yang dikirim ke email. Masuk dengan Google (opsional): pasang kunci Google milikmu sendiri di Neon Auth, lalu isi `VITE_GOOGLE_SIGN_IN=true`. Tombolnya tersembunyi sampai itu dilakukan.
4. Taruh hasil build di Vercel (`vercel.json` dan `.env.production` sudah siap; tidak perlu pengaturan di Vercel). Aplikasi meminta proses masuk lewat alamatnya sendiri `/neon-auth`, yang diteruskan ke Neon Auth oleh fungsi kecil (`api/neon-auth.ts`, online) dan server dev (lokal): Safari membuang cookie dari situs lain, jadi kalau langsung ke Neon, di iPhone tidak akan tetap masuk. `rewrite` biasa di Vercel tidak bisa: Neon Auth menolak header `X-Forwarded-Host` yang ditambahkan Vercel. Taruh Auth URL di bagian atas fungsi itu, Data API URL di `.env.production`, dan alamat situsnya di trusted domains Neon.

Tidak ada yang diunggah atau dipasang dari repositori ini sampai pemiliknya bilang boleh.

## Isinya

| Lokasi             | Isi                                                                 |
| ------------------ | ------------------------------------------------------------------- |
| `src/lib/grading/` | Hitungan nilai murni. Tanpa React, Dexie atau Neon.                 |
| `src/db/`          | Skema Dexie (IndexedDB), repositori, hook, file cadangan.           |
| `src/sync/`        | Sinkron lewat antrean (outbox) antara Dexie dan Data API Neon.      |
| `src/auth/`        | Klien Neon Auth, sesi, masuk dan keluar.                            |
| `src/features/`    | Satu folder per layar.                                              |
| `src/copy/id.ts`   | Semua teks yang tampil di aplikasi (Bahasa Indonesia).              |
| `neon/`            | File SQL (tabel, aturan baris) dan tes privasinya.                  |
| `docs/`            | Panduan setup (Indonesia dan Inggris).                              |
| `e2e/`             | Tes Playwright (alur, aksesibilitas dengan axe, pemakaian offline). |

Cara kerjanya dalam beberapa baris:

- Setiap perubahan ditulis ke perangkat dan dimasukkan ke antrean. Mesin sinkron mengunggah antrean (induk dulu, baru anak) dan mengunduh yang berubah di server; server memberi cap waktunya sendiri, jadi jam HP yang salah tidak bisa mengacaukan urutan. Penghapusan bersifat lunak, jadi ikut tersinkron dan bisa dibatalkan.
- Sinkron jalan saat aplikasi dibuka, tiap 30 detik selama aplikasi terlihat dan dipakai, saat kamu kembali ke aplikasi, saat koneksi kembali, dan sebentar setelah ada perubahan. Saat aplikasi tersembunyi atau 5 menit tidak disentuh, sinkron istirahat, karena paket gratis Neon menghitung jam database menyala. Tidak ada kiriman langsung antarperangkat (Realtime Neon masih beta dan belum mendukung row level security): perubahan di HP sampai ke laptop dalam sekitar 30 detik.
- Baris yang ditolak database untuk selamanya ditandai dan dilewati (bukan dibuang), jadi satu baris bermasalah tidak menghentikan yang lain. Baris di server yang tidak bisa dibaca versi ini juga dilewati dan muncul sebagai catatan di Pengaturan, Akun.
- Pembulatan mengikuti skala tiap mata kuliah (dua desimal secara bawaan; bilangan bulat juga bisa), dan saran nilai yang dibutuhkan selalu cocok dengan huruf yang ditampilkan.

## Cadangan

Pengaturan, Data: "Ekspor data (JSON)" menyimpan semuanya dalam satu file; "Impor data" membacanya kembali, digabung dengan yang ada atau menggantikannya. File diperiksa dengan skema yang sama seperti data dari server dan membawa `schemaVersion`. Cadangan dari akun lain mendapat id baris baru saat diimpor, jadi tidak pernah bentrok dengan baris akun lama di server.

## Pemeriksaan

- Tes unit untuk hitungan nilai (termasuk tes properti), database, sinkron, cadangan, penanganan sesi dan nada teks.
- Alur browser di ukuran HP dan laptop di Chrome, layar masuk dengan Neon palsu (kode klien Neon yang asli berbicara dengannya), pemakaian offline dan header keamanan pada build produksi dengan dan tanpa pengaturan Neon, audit aksesibilitas axe untuk setiap halaman dan dialog di dua tema, dan alur yang sama di WebKit.
- Lighthouse pada build produksi (profil mobile): performa 90 sampai 100, aksesibilitas 100.

Sudah diperiksa pada proyek Neon sungguhan (Singapore, Postgres 18) dari komputer ini lewat alamat `/neon-auth` di server dev dan build HTTPS lokal di WebKit: kode email sungguhan, cookie daftar dan masuk, token, row level security dengan dua akun, dua perangkat yang bersinkron dalam putaran 30 detik, "Hapus akun" (menghapus data dan catatan masuknya) dan header keamanan.

Belum diperiksa dari sini: fungsi itu di Vercel sendiri (kodenya jalan di sini di balik tiruan yang menambahkan header Vercel), bahwa proses masuk bertahan di iPhone fisik (aturan cookie lintas situs Safari tidak ada di WebKit milik Playwright), dan masuk dengan Google ke Google sungguhan.
