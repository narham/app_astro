# Rencana: Jadwal pertandingan, susunan tim, daftar pemain publik, dan tampilan baru

## Tujuan

1. Modul jadwal pertandingan (resmi dan uji coba) yang dikelola dari ruang internal dan tampil di beranda.
2. Susunan pemain dan pelatih untuk tiap pertandingan.
3. Daftar pemain per kelompok umur di beranda, dengan foto dan biodata.
4. Tampilan baru yang lebih profesional, dirancang dari layar ponsel dulu, dan bisa dipasang di layar utama ponsel.

## Keputusan yang sudah Anda berikan

- Data pemain yang tampil ke publik hanya: foto, nama, posisi, nomor punggung, kelompok umur.
- Aplikasi bisa dipasang di layar utama (punya ikon, terbuka seperti aplikasi), tetap membutuhkan internet.

## 1. Jadwal pertandingan

Di ruang internal (tab baru "Pertandingan", untuk admin dan pelatih kelompoknya):

- Tabel pertandingan dengan pencarian dan saringan jenis, kelompok umur, dan status.
- Tombol "Tambah pertandingan" membuka formulir pop-up: jenis (Resmi / Uji coba), nama kompetisi atau turnamen, lawan, kelompok umur, tanggal, jam, tempat, kandang/tandang, catatan.
- Aksi per baris: Ubah, Atur susunan tim, Isi hasil (skor), Batalkan, Tampilkan/Sembunyikan di web, Hapus.

Di web publik:

- Beranda: bagian "Pertandingan Berikutnya" (satu laga terdekat ditonjolkan, lalu beberapa laga berikutnya) dan "Hasil Terakhir". Tiap laga diberi label Resmi atau Uji Coba.
- Halaman baru `/pertandingan`: semua jadwal dan hasil, dengan saringan jenis dan kelompok umur.
- Halaman detail `/pertandingan/<laga>`: info laga, skor, dan susunan tim.

## 2. Susunan pemain dan pelatih

- Dari tiap pertandingan, admin/pelatih memilih pemain dari kelompok umur laga itu: pemain inti, cadangan, kapten, dan posisi bermain.
- Memilih pelatih yang bertugas beserta perannya (pelatih kepala, asisten, pelatih kiper, ofisial).
- Di halaman detail laga, susunan tampil sebagai daftar inti dan cadangan dengan foto, nomor punggung, dan nama; pelatih tampil dengan nama dan peran saja.
- Orang tua melihat di ruang internal apakah anaknya masuk susunan laga berikutnya.

## 3. Daftar pemain di beranda

- Bagian "Skuad Kami" di beranda: tab per kelompok umur (U-8, U-10, dst.), kartu pemain berisi foto, nama, posisi, nomor punggung. Hanya pemain aktif.
- Halaman baru `/pemain` untuk daftar lengkap, dengan saringan kelompok umur dan posisi.
- Foto pemain sekarang disimpan tertutup. Admin memilih foto yang boleh tampil ke publik lewat aksi "Foto publik" di tabel pemain; pemain tanpa foto publik tampil dengan inisial.
- Tanggal lahir, sekolah, alamat, dan data orang tua tidak pernah dikirim ke halaman publik.

## 4. Tampilan baru, ponsel dulu

- Kepala halaman yang ringkas dengan menu geser di ponsel, dan bilah navigasi bawah di ponsel (Beranda, Pertandingan, Pemain, Berita, Masuk).
- Beranda disusun ulang: sambutan, pertandingan berikutnya, skuad, berita, dokumentasi, ajakan PPDB.
- Ruang internal: tab yang sekarang berdesakan diganti menu samping di layar lebar dan menu bawah/geser di ponsel; tabel berubah menjadi kartu bertumpuk di layar sempit; tombol dan kolom isian berukuran nyaman untuk jari.
- Warna merah, hitam, emas dan logo tetap; jarak, ukuran huruf, kartu, dan keadaan kosong/memuat dirapikan agar seragam di semua halaman.
- Pemasangan di layar utama: nama aplikasi, ikon dari logo SSB, warna tema. Tanpa mode luring.

## Urutan pengerjaan

1. Perubahan database (lihat di bawah) disiapkan lebih dulu oleh pengelola database proyek.
2. Tampilan dasar baru: kepala halaman, navigasi ponsel, kerangka ruang internal.
3. Modul Pertandingan di ruang internal, termasuk susunan tim.
4. Halaman publik pertandingan dan bagian beranda.
5. Daftar pemain publik dan aksi "Foto publik".
6. Pemasangan di layar utama, lalu pemeriksaan di lebar ponsel, tablet, dan desktop.

Langkah 2 dan 6 tidak bergantung pada database dan bisa dikerjakan langsung.

## Detail teknis

Database. Sesuai aturan proyek, schema, migration, dan RLS dikerjakan GitHub Copilot, bukan Lovable. Tabel pertandingan belum ada di database; yang dibutuhkan:

- `matches`: `type` (resmi/ujicoba), `competition`, `opponent`, `age_group_id`, `match_date`, `kickoff_time`, `venue`, `home_away`, `status` (dijadwalkan/selesai/batal), `our_score`, `opponent_score`, `note`, `published`.
- `match_lineups`: `match_id`, `player_id`, `role` (inti/cadangan), `position`, `is_captain`; unik per (match_id, player_id).
- `match_coaches`: `match_id`, `coach_id`, `role`; unik per (match_id, coach_id).
- `players.public_photo_path` (berkas di bucket `public-media`).
- RLS: admin penuh; pelatih menulis untuk kelompoknya (`my_group_ids()`); orang tua membaca laga kelompok anaknya.
- Akses publik lewat fungsi security definer yang hanya mengembalikan kolom yang diizinkan: `public_matches()`, `public_match(_id)`, `public_roster()` (nama, posisi, nomor punggung, kelompok umur, foto publik; nama dan peran pelatih). `players` dan `profiles` tetap tidak terbaca anon.

Aplikasi:

- `src/lib/site.functions.ts`: `getMatches`, `getMatch`, `getRoster`, dan perluasan `getHome`, semuanya memanggil fungsi publik di atas.
- Rute baru: `src/routes/pertandingan.index.tsx`, `pertandingan.$matchId.tsx`, `pemain.tsx`, masing-masing dengan judul dan deskripsi sendiri.
- Modul baru `src/components/match-module.tsx`; aksi foto publik memakai `uploadPublic` yang sudah ada.
- `src/components/site-layout.tsx`, `src/routes/index.tsx`, `src/routes/app.tsx`, `src/styles.css` untuk tampilan baru; token warna yang ada dipakai, tanpa warna tulis-langsung.
- Pemasangan: manifest dan ikon saja, tanpa service worker.
- Uji kecil untuk aturan: pengelompokan laga mendatang/selesai dan kolom yang boleh tampil publik.

## Di luar rencana ini

- Tabel interaktif dan formulir pop-up untuk akun, pemain, dan PPDB dari permintaan sebelumnya belum dikerjakan; bisa digabung ke perombakan ruang internal bila Anda mau.
- Klasemen, pencetak gol, dan statistik per pemain.
