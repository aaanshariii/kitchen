# Kitchen Helper — Web App Dapur Lengkap

Aplikasi web operasional dapur yang dirancang **sangat sederhana, tombol besar, font jelas, dan cepat dipakai** di **HP staff**, **tablet dinding dapur (Kitchen Display / KDS)**, dan **laptop kasir / owner** tanpa perlu install dari Play Store.

---

## Fitur Utama

1. **Login & Peran Staff**: Head Chef, Cook / Commis, Helper / Steward, dan Owner / Manager. Mendukung masuk dengan Google (sinkron Firebase Cloud) maupun Mode Coba cepat per peran.
2. **Dashboard Utama & Mode Sederhana**: Jam besar live, shift aktif, angka besar untuk Order Antri / Stok Mau Habis / Stok Mau Expired, 5 kartu besar warna kontras, serta tombol **Mode Sederhana** (3 tombol besar: ABSEN, PREP LIST, STOK).
3. **Absen Shift + Kamera + GPS Geofencing**: Foto bukti wajah dari kamera web, validasi lokasi GPS terhadap pin dapur (radius 200m di peta interaktif), hitung keterlambatan otomatis, dan ekspor rekap Excel/CSV atau cetak PDF.
4. **Stok Dapur & Expired H-2**: Pengurangan stok otomatis saat ada order baru masuk, tanda warna Kuning (Menipis) / Merah (Habis & H-2 Expired), serta 1 klik **Buat List Belanja** dan kirim langsung ke WhatsApp.
5. **Prep List Harian**: Daftar tugas pagi hari dengan penugasan staff, batas jam, checklist 1 klik, dan timer tugas.
6. **Resep Standar (SOP)**: Kalkulator porsi otomatis (contoh 10 → 50 porsi) dan **Mode Masak** layar penuh langkah demi langkah.
7. **Order Masuk & Kitchen Display System (KDS)**:
   - Antrean real-time dengan warna berbeda: **Biru = Order Baru**, **Kuning = Sedang Dimasak**, **Hijau = Selesai**, **Merah Berkedip = Terlambat (> 15 menit)**.
   - **Alarm suara otomatis berulang terus** saat ada order baru masuk, sampai staf dapur klik **[TERIMA & MULAI MASAK]**.
   - **Otomatis memotong stok bahan baku** sesuai resep menu yang dipesan.
   - Sinkron instan antar tab (misal tab Kasir & tab Tablet Dapur) lewat BroadcastChannel & Firebase.
8. **Food Waste / Buangan**: Catat bahan terbuang, hitung estimasi kerugian Rupiah otomatis, dan ekspor laporan.
9. **Laporan Owner & Keuangan**: Total order harian, pengeluaran harian dapur, rekap penjualan mingguan & bulanan dengan grafik jelas, dan tombol **Bagikan ke WA**.
10. **PWA & Offline Ready**: Bisa ditambahkan ke layar utama HP (*Add to Home Screen*) dan menampilkan pesan ramah jika internet mati.

---

## Cara Deploy ke Netlify (Otomatis dengan `netlify.toml`)

Project ini sudah dilengkapi `netlify.toml`, `public/_redirects`, dan `.npmrc` (Node 22 + anti-cache SW agar tidak layar putih):

1. Push proyek ini ke repository **GitHub**.
2. Buka [app.netlify.com](https://app.netlify.com) → **Add new site → Import an existing project** → pilih repository GitHub Anda.
3. Pengaturan build akan terisi otomatis dari `netlify.toml` (`npm run build` dan folder `dist`). Langsung klik **Deploy site**.
4. Agar tombol **Masuk dengan Google** aktif di Netlify, buka **Firebase Console → Authentication → Settings → Authorized domains** lalu tambahkan domain `<nama-site>.netlify.app` Anda.

---

## Cara Menjalankan Langsung di GitHub Pages (Gratis & Otomatis)

Project ini sudah dilengkapi workflow otomatis di `.github/workflows/deploy.yml`:

1. Klik tombol **GitHub** di chat AI Studio untuk push kode ke repository GitHub Anda.
2. Buka repository tersebut di GitHub → masuk ke tab **Settings → Pages**.
3. Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
4. Workflow akan otomatis menjalankan cek TypeScript, unit test, build produksi, lalu menayangkan web di alamat `https://<username>.github.io/<nama-repo>/`.
5. Setiap ada perubahan baru yang di-push ke branch `main`, web otomatis ikut diperbarui.

> **Catatan Login Google di GitHub Pages:** Jika ingin memakai tombol *Masuk dengan Google*, tambahkan domain `<username>.github.io` di **Firebase Console → Authentication → Settings → Authorized domains**. Untuk login peran cepat (Head Chef / Cook / Helper / Owner) bisa langsung dipakai tanpa setting tambahan.

---

## Cara Menjalankan di Lokal

1. Pastikan **Node.js** versi 20+ sudah terpasang.
2. Jalankan perintah berikut di terminal folder proyek:
   ```bash
   npm install
   npm run dev
   ```
3. Buka browser Chrome dan kunjungi `http://localhost:3000`.
4. Untuk menjalankan uji otomatis & cek build:
   ```bash
   npm run lint
   npx --yes tsx --test src/utils/kitchenLogic.test.ts
   npm run build
   ```

## Cara Deploy Gratis ke Vercel

1. Simpan folder proyek ini ke akun **GitHub** Anda.
2. Buka [vercel.com](https://vercel.com) lalu login menggunakan GitHub.
3. Klik **Add New → Project**, pilih repository proyek ini, lalu klik **Deploy**.
4. File `vercel.json` sudah disiapkan otomatis sehingga tautan web bisa langsung dibuka di HP, tablet dapur, dan laptop kasir.

---

## Panduan Pakai untuk Staff Dapur (Bahasa Sederhana)

### 1. Cara Absen Masuk Shift
1. Buka aplikasi di HP lalu tekan tombol hijau besar **ABSEN SHIFT**.
2. Tekan **Izinkan Lokasi & Kamera** jika muncul pertanyaan di Chrome.
3. Arahkan wajah ke kamera lalu tekan **ABSEN MASUK SEKARANG**. Jika status berwarna hijau ("Hadir"), absen Anda sudah tercatat!

### 2. Cara Melihat & Memasak Order di Tablet Dapur
1. Di tablet yang ditempel di dinding dapur, tekan menu merah **ORDER MASUK**, lalu tekan **Mode Layar Dapur**.
2. Kalau ada **pesanan baru masuk**, suara alarm akan berbunyi terus agar tidak terlewat.
3. Tekan tombol **TERIMA & MULAI MASAK** → suara alarm berhenti dan stok bahan di gudang otomatis berkurang.
4. Kalau masakan sudah matang, tekan **SELESAI**, lalu setelah diantar waiter tekan **SUDAH DIANTAR**.

### 3. Cara Cek Stok & Kirim Daftar Belanja
1. Tekan kartu biru **STOK DAPUR**.
2. Bahan yang warnanya **Kuning** artinya hampir habis, **Merah** artinya habis atau mau expired.
3. Tekan **BUAT LIST BELANJA** → lalu tekan **BAGIKAN KE WA** untuk mengirim daftar belanja langsung ke HP owner atau bagian belanja.
