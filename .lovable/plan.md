# Rencana: Tabel interaktif dan formulir pop-up di ruang admin

## Tujuan

Di ruang internal admin (`/app`), tiga daftar utama tampil sebagai tabel interaktif yang memuat informasi dan tombol aksi, dan dua formulir pendaftaran dibuka sebagai pop-up, bukan lagi kartu formulir yang selalu terbuka di halaman.

## Kondisi sekarang (sudah diperiksa di kode)

- Tab Akun: formulir "Buat akun" selalu tampil di atas; akun menunggu dan akun aktif sudah berupa dua tabel terpisah, tanpa pencarian.
- Tab Pemain: formulir "Tambah pemain" selalu tampil; daftar pemain berupa tabel per kelompok umur dengan pencarian, tetapi tanpa kolom aksi.
- Tab PPDB: pendaftar tampil sebagai kartu bertumpuk, bukan tabel.

## Yang akan dibuat

### 1. Tabel interaktif bersama

Satu bentuk tabel yang dipakai ketiga daftar, dengan:

- kotak pencarian,
- saringan (status, peran, atau kelompok umur),
- urut dengan mengetuk judul kolom,
- pembagian halaman (10 baris per halaman) dan jumlah hasil,
- kolom aksi di ujung kanan berupa menu titik tiga, ditambah tombol utama yang paling sering dipakai,
- keterangan kosong saat belum ada data atau pencarian tidak cocok,
- bisa digeser ke samping di layar ponsel.

### 2. Daftar akun

- Satu tabel untuk semua akun: Nama, Email, Telepon, Peran, Pemain tertaut, Status (Menunggu / Aktif).
- Saringan: status dan peran.
- Aksi per baris: Setujui dan Tolak untuk akun menunggu; Cabut peran untuk akun aktif (dengan konfirmasi).
- Tombol "Buat akun" di atas tabel membuka pop-up berisi formulir yang sama seperti sekarang (nama, email, telepon, peran). Setelah berhasil, pop-up menampilkan kata sandi sementara sekali, lalu tabel dimuat ulang.

### 3. Daftar pemain

- Satu tabel: Pemain (foto + nama), Kelompok umur, Lahir, Posisi, No. punggung, Sekolah, Orang tua, Bergabung, Status.
- Saringan: kelompok umur dan status; pencarian yang sudah ada tetap dipakai.
- Tombol "Tambah pemain" membuka pop-up formulir pemain.
- Aksi per baris: Ubah data (pop-up yang sama, terisi data pemain), Aktifkan / Nonaktifkan, Hapus (dengan konfirmasi).
- Bagian Kelompok umur, Penugasan pelatih, dan Tautan orang tua-pemain tetap di tempatnya, tidak diubah.

### 4. Daftar pendaftar PPDB

- Satu tabel: Kode, Calon pemain, Tanggal lahir, Orang tua, Email, Pembayaran, Kelompok umur (pilihan per baris seperti sekarang).
- Saringan: status pembayaran.
- Tombol utama per baris: Terima dan Tolak. Menu aksi: Tandai lunas, Tandai belum bayar, Lihat pasfoto, Lihat akta/KK, Lihat bukti bayar.
- Tolak meminta konfirmasi lebih dulu. Kata sandi sementara akun orang tua tetap ditampilkan seperti sekarang.

## Urutan pengerjaan

1. Pastikan dulu admin memang diizinkan mengubah dan menghapus data pemain dengan aturan akses yang ada. Bila tidak, aksi Ubah/Hapus pemain ditahan dan saya laporkan, karena perubahan database bukan wewenang Lovable di proyek ini.
2. Buat tabel interaktif bersama.
3. Ubah tab Akun, lalu tab PPDB, lalu tab Pemain.
4. Periksa di pratinjau pada lebar ponsel dan desktop: pencarian, saringan, urut, halaman, pop-up, dan tiap aksi.

## Detail teknis

- Komponen baru `src/components/data-table.tsx` (generik: kolom, pencarian, saringan, urut, paginasi sisi klien) memakai `ui/table`, `ui/dropdown-menu`, `ui/dialog`, `ui/alert-dialog`, `ui/select` yang sudah ada. Tanpa paket baru.
- `src/routes/app.tsx`: gabungkan `pendingAccounts` dan `activeAccounts` menjadi satu sumber baris untuk tabel; pindahkan formulir `createManagedAccount` ke `Dialog`; ganti kartu PPDB dengan tabel. Fungsi yang ada (`approveAccount`, `revokeRole`, `acceptApplication`, `rejectApplication`, `verifyApplicationPayment`, `openPrivateFile`) dipakai apa adanya.
- `src/components/workspace-modules.tsx` (`PlayerAdminModule`): pindahkan formulir `savePlayer` ke `Dialog` dengan mode tambah/ubah; ganti tabel per kelompok dengan satu tabel; tambah `updatePlayer`, `setPlayerStatus`, `deletePlayer` lewat klien browser di bawah RLS.
- Tidak ada perubahan schema, migration, RLS, atau server function. Semua teks berbahasa Indonesia.

## Di luar rencana ini

- Menyetujui akun dengan memilih peran selain orang tua, mengaktifkan ulang akun yang ditolak, dan unggah foto pemain dari pop-up. Bisa ditambahkan bila Anda mau.
