# Roadmap

- [x] Tahap 1: penyimpanan data, tampilan, dan aturan akses selesai; halaman masuk (/masuk), lupa kata sandi, serta ruang internal (/app) berbasis peran sudah tersedia (admin pertama: putriayna49@gmail.com)
- [x] Tahap 2: beranda, profil, berita, dokumentasi, serta pengelolaan profil, berita, album, dan foto melalui Admin tersedia
- [x] Tahap 3: formulir dan pelacakan /ppdb serta /ppdb/status tersedia; pemeriksaan admin, pembuatan pemain, akun orang tua, dan riwayat PPDB tersedia
- [x] Tahap 4: kelompok/pemain, pertandingan publik dan Match Center, jadwal, absensi, serta rapor tersedia; integrasi lanjutan dan pengujian per peran masih berlangsung
- [x] Kelompok latihan hibrida tersedia melalui `training_groups` dan `coach_training_groups`; admin mengelola grup dan penugasan secara terpusat
- [x] PWA offline tersedia: service worker menyimpan aset statis dan halaman fallback offline
- [x] Ruang internal memiliki modul admin Pelatih dan Orang Tua, serta dashboard keluarga untuk akun orang tua
- [x] Pertandingan, Konten, Rapor, SPP, dan konfigurasi Gateway dipisah ke komponen mandiri; PlayerAdmin, Jadwal, dan Absensi masih berada di modul workspace bersama
- [x] Penggantian susunan pemain/pelatih pertandingan memakai satu RPC transaksional yang tetap mengikuti RLS
- [ ] Jalankan pgTAP `match_lineup_transaction_test.sql`; migration sudah terpasang, tetapi test belum berjalan karena Docker Desktop tidak aktif
- [ ] Lengkapi loading/error/retry dan tes UI per peran untuk seluruh modul; perbaikan state saat ini baru mencakup Konten, Absensi, Rapor, SPP, Gateway, dan auth akun
- [x] Tampilkan profil pelatih pada halaman publik `/profil` melalui RPC publik yang hanya memuat nama dan penugasan
- [ ] Tahap 5: konfigurasi dasar payment gateway, QRIS, dan Virtual Account tersedia; pemrosesan transaksi/webhook belum diterapkan dan masih menunggu penyedia, rekening resmi, serta rahasia server
- [x] Profil, visi misi, kontak, rekening, dan besaran biaya dapat dikelola melalui admin; unggahan konten asli telah tersedia
- [x] Data verifikasi manual PPDB, cetak formulir lengkap/ringkas, dan kolom khusus tersedia
- [x] CI aplikasi dan pgTAP telah dikonfigurasi; pgTAP lokal menunggu Docker Desktop aktif
