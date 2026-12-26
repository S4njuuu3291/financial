# Laras — buku kas pribadi

Aplikasi pencatatan uang pribadi lokal. Melanjutkan backend FastAPI + SQLite yang sudah ada,
dengan frontend React + TypeScript + Vite. Tidak memakai login, layanan bank, atau cloud.

## Mulai

Dari direktori proyek ini:

```bash
./run.sh
```

Buka **http://127.0.0.1:8000**. Hentikan dengan `Ctrl+C` di terminal.
Script mengaktifkan `.venv` bila tersedia, atau conda `basic_dev` bila Miniconda tersedia,
membangun frontend, lalu menjalankan FastAPI. Kebutuhan: Python 3.11+, Node.js 22.12+,
dan npm. Dependensi sudah tersedia pada lingkungan pengembangan saat implementasi.

Untuk instalasi pada perangkat baru:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
npm ci --prefix frontend
./run.sh
```

Jika menggunakan conda, aktifkan `basic_dev` sebelum `pip install`. Pada perangkat dengan
Miniconda tetapi tanpa environment tersebut, buat `.venv` dengan langkah di atas.

Port dan lokasi database dapat diatur tanpa mengubah kode:

```bash
PORT=8010 LARAS_DB=/tmp/laras-coba.sqlite3 ./run.sh
```

Gunakan database terpisah di atas untuk mencoba **data contoh**. Database utama dimulai
kosong. Tombol contoh tidak otomatis mengisi data; dialog meminta persetujuan terlebih dahulu.
Contoh tidak bisa ditambahkan ke buku kas yang sudah memiliki transaksi/riwayat permintaan.

## Yang tersedia

- Dashboard saldo **saat ini**, pemasukan/pengeluaran bulanan, rata-rata harian, grafik saldo
  atau pengeluaran harian, dan kategori pengeluaran.
- Tambah, ubah, hapus pemasukan, pengeluaran, dan penyesuaian. Pencarian nama/kategori/catatan,
  filter jenis/tanggal, pilihan bulan, dan pagination.
- Atur saldo awal atau koreksi saldo aktual. Selisih dicatat sebagai transaksi penyesuaian;
  bukan menimpa histori. Penyesuaian juga dapat diubah/dihapus dari tabel.
- Input dan laporan WIB (`Asia/Jakarta`), sampai detik. Penyimpanan UTC, Rupiah integer,
  tanpa pembulatan desimal uang. Transaksi masa depan ditolak.
- Ekspor CSV mengikuti bulan dan filter aktif. Backup SQLite mencakup seluruh buku kas.
- Tampilan responsif, dialog keyboard-accessible, konfirmasi hapus, indikator penyimpanan,
  validasi nominal/waktu, serta pesan konflik perubahan.

## Cara saldo dihitung

Tampilan ringkasan menampilkan saldo berjalan, grafik harian, laporan bulanan, dan kategori
pengeluaran. Klik satu transaksi untuk membuka panel detail, lalu pilih ubah atau hapus.
Shortcut `N` membuka transaksi baru dan `/` memfokuskan pencarian saat kursor berada di luar
kolom input. Grafik dapat ditelusuri dengan tombol panah, lalu `Enter` untuk menyaring tanggal.

```text
saldo saat ini     = semua pemasukan − semua pengeluaran + semua penyesuaian
saldo awal bulan   = hasil ledger sebelum tanggal 1 pukul 00:00:00 WIB
saldo akhir bulan  = saldo awal + pemasukan bulan − pengeluaran bulan + penyesuaian bulan
```

Saldo otomatis diteruskan ke bulan berikutnya, termasuk saat pergantian tahun. Tidak ada
proses tutup buku atau reset bulanan. Mengubah tanggal/nominal atau menghapus transaksi lama
langsung memengaruhi laporan bulan berikutnya. Karena itu saldo bulan lampau bisa berbeda
dari kartu “Saldo saat ini”.

Saldo negatif diperbolehkan dan ditampilkan apa adanya. Satu transaksi maksimal
Rp999.999.999.999, bukan nol; hanya penyesuaian yang boleh bernominal negatif. Saldo aktual
boleh diatur ke nol. Pengeluaran tidak otomatis diblokir saat saldo tidak cukup: ini buku
catatan, bukan sistem pembayaran. Tidak ada transfer uang sungguhan.

Untuk bulan berjalan, rata-rata harian = pengeluaran / jumlah hari yang telah berjalan
(termasuk hari ini). Bulan lampau menggunakan seluruh hari dalam bulan tersebut.

## Penyimpanan dan keamanan

Database utama: `data/laras.sqlite3`, dibuat saat server pertama berjalan. Lokasi dapat
diganti dengan `LARAS_DB`. Direktori data tidak dimasukkan ke Git. Skema di `backend/db.py`:

| Tabel | Fungsi |
| --- | --- |
| `transactions` | ID UUID, jenis, nominal integer, nama, kategori, catatan, timestamp UTC, revisi |
| `requests` | ID permintaan, hash payload, respons; mencegah duplikasi transaksi saat retry |

SQLite memakai WAL, snapshot pembacaan, dan transaksi `BEGIN IMMEDIATE` untuk penulisan.
Revisi wajib saat edit/hapus. Koreksi saldo menyertakan saldo yang diketahui saat formulir
dibuka; perubahan bersamaan ditolak, bukan diam-diam ditimpa.

Server terikat **127.0.0.1**, menolak hostname asing dan asal penulisan lintas situs.
Jangan ubah menjadi `0.0.0.0`, membuka port ke internet, atau menganggap ini layanan multi-user.
Database tidak terenkripsi; pengguna lain yang punya akses ke file perangkat bisa membacanya.
Tidak ada analitik, sinkronisasi cloud, font eksternal, atau integrasi finansial.

## Backup dan pemulihan

Klik **Cadangkan data** (ikon unduh di layar ponsel) untuk mengunduh `.sqlite3` konsisten
melalui SQLite backup API. Simpan di tempat aman. Jangan sekadar menyalin file database
saat server aktif karena perubahan bisa masih berada di file WAL.

Untuk memulihkan tanpa menimpa database asli:

1. Hentikan server dengan `Ctrl+C`.
2. Letakkan hasil unduhan di lokasi baru, misalnya `data/pulihan.sqlite3`.
3. Jalankan `LARAS_DB="$PWD/data/pulihan.sqlite3" ./run.sh`.
4. Periksa saldo dan transaksi sebelum menggunakan salinan tersebut sebagai buku kas utama.

CSV adalah ekspor laporan, bukan backup yang bisa diimpor kembali. Pemulihan melalui
pemilihan file di UI belum tersedia; gunakan prosedur di atas.

## Pengembangan

Backend dan frontend terpisah untuk hot reload:

```bash
conda activate basic_dev
LARAS_DEV=1 python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

Terminal kedua:

```bash
npm run dev --prefix frontend
```

Buka alamat Vite `http://127.0.0.1:5173`. Proxy `/api` diarahkan ke FastAPI port 8000;
`LARAS_DEV=1` mengizinkan Origin Vite untuk operasi tulis. Mode produksi tidak memerlukannya.

Build produksi dan menjalankan tanpa launcher:

```bash
npm run build --prefix frontend
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Dokumentasi API tersedia di `/docs`. Endpoint utama: `/api/dashboard?month=2026-10`,
`/api/transactions`, `/api/balance`, `/api/export.csv`, `/api/backup`, dan `/api/health`.
Semua POST transaksi/saldo memerlukan `request_id` UUID baru untuk setiap aksi logis;
retry identik harus menggunakan UUID yang sama. PUT memerlukan `revision`; DELETE menerima
`?revision=...`. POST ulang dengan UUID yang sama mengembalikan respons lama, bukan membuat
catatan baru, bahkan jika catatan aslinya kemudian sudah dihapus.

## Pemeriksaan manual

Pengujian interaksi frontend:

```bash
npm test --prefix frontend
```

Sepuluh tes DOM mencakup panel transaksi, perubahan data, filter, pagination, grafik,
shortcut, bulan kosong, serta penanganan error. Tes ini tidak menggantikan pemeriksaan
visual dan keyboard di browser. Arah desain ada di `DESIGN.md`; hasil verifikasi terbaru
ada di `UI-REVIEW.md`.

Gunakan database percobaan agar tidak mengubah uang pribadi:

1. Isi saldo awal; tambah pemasukan dan pengeluaran; bandingkan kartu saldo dengan jumlahnya.
2. Catat transaksi tanggal akhir bulan lampau, lalu pilih bulan sekarang dan periksa saldo awal.
3. Ubah dan hapus transaksi lampau; saldo berjalan harus ikut diperbarui.
4. Coba nominal nol, waktu masa depan, dan saldo aktual nol.
5. Buka dua tab, ubah transaksi yang sama; penyimpanan revisi lama harus ditolak.
6. Periksa pencarian, filter tanggal, pagination, CSV, dan file backup SQLite.

Lihat `IMPLEMENTATION.md` untuk status implementasi dan batas verifikasinya.
