# Rencana: Aplikasi Pengelolaan SSB Astro M.E Makassar

## Gambaran

Satu aplikasi web dengan dua bagian:

```text
Web publik (tanpa masuk)            Ruang internal (harus masuk)
- Beranda & profil SSB              - Admin   : mengelola semuanya
- Berita / informasi                - Pelatih : jadwal, absensi, penilaian
- Dokumentasi (galeri foto)         - Orang tua: melihat data anaknya
- Pendaftaran online (PPDB)
```

Tampilan memakai logo yang Anda unggah, dengan warna merah, hitam, dan emas dari logo. Seluruh teks aplikasi dalam Bahasa Indonesia.

## Web publik

- Beranda: sambutan, sekilas SSB, kelompok umur, berita terbaru, ajakan mendaftar.
- Profil: sejarah, visi misi, pelatih, kontak dan lokasi.
- Berita / informasi: daftar dan halaman detail tiap berita.
- Dokumentasi: album foto kegiatan dan pertandingan.
- PPDB: formulir pendaftaran online dan halaman cek status pendaftaran.
- Semua isi di atas dikelola admin dari ruang internal, tanpa perlu mengubah aplikasi.

## PPDB (pendaftaran online)

1. Orang tua mengisi data calon pemain (biodata, tanggal lahir, posisi, foto, dokumen seperti akta/KK) dan data orang tua.
2. Pembayaran biaya pendaftaran, mode hibrid:
   - transfer ke rekening SSB lalu unggah bukti, diperiksa admin; atau
   - bayar langsung di SSB, admin menandai lunas.
   - Pembayaran online langsung di web disiapkan sebagai tahap lanjutan (lihat Tahap 5).
3. Admin memeriksa lalu menerima atau menolak pendaftaran.
4. Saat diterima: pemain otomatis masuk daftar pemain sesuai kelompok umur, dan akun orang tua dibuat serta terhubung ke anaknya.

## Akun dan hak akses (mode hibrid)

- Admin membuatkan akun pelatih dan orang tua.
- Orang tua juga bisa mendaftar sendiri; akun baru aktif setelah disetujui admin dan dihubungkan ke pemain.
- Akun orang tua dibuat otomatis ketika PPDB anaknya diterima.
- Masuk dengan email dan kata sandi, termasuk lupa kata sandi.
- Satu orang tua bisa terhubung ke beberapa anak; satu pelatih memegang satu atau beberapa kelompok umur.

| Peran | Yang bisa dilakukan |
| --- | --- |
| Admin | Semua data, akun, PPDB, iuran, isi web publik |
| Pelatih | Pemain di kelompoknya, jadwal, absensi, penilaian |
| Orang tua | Hanya melihat data, absensi, rapor, dan tagihan anaknya; unggah bukti bayar |

## Ruang internal

- Pemain: biodata, foto, posisi, nomor punggung, kelompok umur (U-8, U-10, U-12, dst.), status aktif.
- Jadwal dan absensi: admin/pelatih membuat jadwal latihan per kelompok; pelatih mencatat hadir, izin, sakit, alpa; orang tua melihat rekapnya.
- Penilaian perkembangan: pelatih memberi nilai per aspek (teknik, fisik, taktik, sikap) dan catatan per periode; orang tua melihat rapor.
- Iuran bulanan (SPP): admin membuat tagihan bulanan per pemain; orang tua melihat tagihan dan mengunggah bukti; admin menandai lunas; rekap tunggakan.
- Dasbor ringkas untuk tiap peran.

## Urutan pengerjaan

1. Tahap 1 - Dasar: membuat aplikasi, mengaktifkan Lovable Cloud, tampilan sesuai logo, masuk dan tiga peran, akun admin pertama.
2. Tahap 2 - Web publik: beranda, profil, berita, dokumentasi, beserta pengelolaannya oleh admin.
3. Tahap 3 - PPDB: formulir, unggah bukti, pemeriksaan admin, pembuatan pemain dan akun orang tua.
4. Tahap 4 - Pengelolaan pemain: data pemain, jadwal dan absensi, penilaian, iuran bulanan.
5. Tahap 5 - Pembayaran online (lanjutan): memilih penyedia pembayaran yang mendukung rupiah, lalu menghubungkannya ke PPDB dan iuran. Ini memerlukan keputusan Anda soal penyedia dan akun usaha, jadi dikerjakan setelah tahap 1-4 berjalan.

## Detail teknis

- Web app TanStack Start; data, masuk, dan penyimpanan berkas memakai Lovable Cloud.
- Peran di tabel `user_roles` (admin, pelatih, orang_tua) dengan fungsi pemeriksa peran; tidak disimpan di profil.
- Tabel utama: `profiles` (termasuk status persetujuan), `age_groups`, `players`, `parent_players`, `coach_groups`, `training_sessions`, `attendance`, `assessments`, `fee_invoices`, `fee_payments`, `ppdb_applications`, `posts`, `gallery_albums`, `gallery_photos`, `site_settings`.
- Aturan akses per baris: orang tua hanya membaca baris anaknya; pelatih hanya kelompoknya; isi publik (berita, galeri, pengaturan situs) terbaca tanpa masuk; formulir PPDB bisa dikirim tanpa masuk tetapi hanya admin yang bisa membacanya.
- Berkas: foto galeri di penyimpanan publik; foto pemain, dokumen PPDB, dan bukti bayar di penyimpanan privat.
- Pembuatan akun oleh admin dan saat PPDB diterima dijalankan di sisi server, dengan pemeriksaan peran admin.
- Validasi semua formulir di sisi pengguna dan server; uji kecil untuk aturan akses dan aturan PPDB/iuran.

## Yang perlu dari Anda nanti

- Isi asli: profil SSB, visi misi, kontak, nomor rekening, besaran biaya pendaftaran dan iuran bulanan. Sampai itu tersedia, saya memakai isi contoh yang ditandai jelas.
- Email untuk akun admin pertama.
