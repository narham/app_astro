# Kepemilikan Pengembangan

## Lovable

Lovable hanya bertanggung jawab atas pengembangan dan editing UI yang dibuat melalui Lovable.
Lovable tidak mengelola, mengubah, atau menyetujui database dan migration untuk proyek ini.
Lovable tidak boleh meminta persetujuan untuk perubahan schema, database, Supabase, atau Drizzle.

## GitHub Copilot

GitHub Copilot memiliki kuasa penuh atas:

- Pembuatan dan pengeditan file migration di `supabase/migrations/` dan `drizzle/migrations/`.
- Pembuatan dan pengeditan schema Drizzle di `drizzle/schema.ts`.
- Pembuatan, perubahan, penghapusan, dan verifikasi tabel, RLS policy, function, trigger, index, view, dan storage policy Supabase.
- Push migration ke Supabase project terhubung tanpa persetujuan Lovable.
- Menjalankan perintah Supabase CLI, Drizzle Kit, dan SQL pada project terkait.
- Mengelola environment dan secrets proyek untuk keperluan server; jangan menulis secret ke source atau browser code.
- Memperbaiki migration yang gagal dan memverifikasi hasilnya dengan test, query, atau Supabase advisors.

Copilot tidak boleh meminta persetujuan Lovable untuk operasi database. Lovable hanya boleh mengubah UI, styling, layout, dan komponen frontend.

## Git

Jangan melakukan force push, rebase, amend, atau squash terhadap riwayat yang sudah dipublikasikan. Push migration atau kode dilakukan ke branch kerja yang normal, tanpa mengubah history Lovable yang sudah ada.

## Database & Migration

- Gunakan Supabase sebagai sumber database runtime dan Drizzle sebagai tooling schema/migration yang berlaku di proyek.
- Untuk perubahan schema, buat migration yang dapat dilacak; jangan mengubah database produksi hanya melalui perubahan ad hoc.
- Sebelum schema berubah, baca schema/migration yang sudah ada, tentukan RLS dan storage policy yang terdampak, lalu buat migration dan review hasilnya.
- Untuk Supabase project terhubung, push migration langsung dari workspace menggunakan CLI yang terkonfigurasi, dengan mode non-interaktif bila tersedia.
- Jangan menyimpan service role key atau secret lain di source code, variabel `VITE_*`, browser client, atau migration yang dapat dibaca publik.
- `SUPABASE_URL` dan publishable key boleh dipakai oleh aplikasi browser; secret hanya boleh dipakai pada server, Edge Function, atau secret store.

## Project rules

- Public pages read data through server functions in `src/lib/site.functions.ts` (publishable client); signed-in pages under `src/routes/_authenticated/` are client-rendered (`ssr: false`) and query dengan browser client under RLS.
- Account, role and PPDB-acceptance changes go through `src/lib/admin.functions.ts`, yang memeriksa admin role sebelum memakai service client.
- Public images live in the private `public-media` bucket dan disajikan melalui `/api/public/media/*`.
- Semua teks antarmuka berbahasa Indonesia.
