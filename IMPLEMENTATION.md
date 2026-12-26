# Rencana dan keputusan prototipe

- [x] FastAPI + SQLite, frontend React/TypeScript/Vite, satu proses untuk hasil build.
- [x] Ledger Rupiah integer; transaksi income, expense, dan adjustment untuk saldo awal/koreksi.
- [x] Timestamp UTC presisi detik, input dan laporan Asia/Jakarta; tolak transaksi masa depan.
- [x] Saldo diturunkan dari ledger; carry-over otomatis, koreksi riwayat langsung menghitung ulang.
- [x] Dashboard bulanan, grafik harian, kategori, filter/pencarian, tambah/ubah/hapus.
- [x] Penyesuaian saldo terjaga dari perubahan bersamaan; revisi dan idempotensi penyimpanan.
- [x] Mulai dengan data kosong; contoh data opsional, tidak mencampur data asli.
- [x] Ekspor CSV, backup SQLite, launcher satu perintah, dan dokumentasi pemulihan.
- [ ] Verifikasi visual/interaksi browser: browser Computer Use tidak tersedia pada sesi ini.

Lingkup: aplikasi pribadi lokal tanpa login. Server mengikat 127.0.0.1. Tidak ada publikasi
ke hosting karena backend Python dan file SQLite harus tetap berjalan di komputer pengguna.

## Verifikasi 21 Oktober 2026

- Build TypeScript + Vite produksi berhasil.
- Harness API sementara berada di `/tmp/laras_test_api.py`, terpisah dari kode proyek.
- **46 tes API lulus**; **18 assertion utilitas/transport frontend lulus** pada zona waktu
  Asia/Jakarta dan America/Los_Angeles. Perhitungan WIB tetap konsisten lintas zona perangkat.
- Uji HTTP produksi melalui `./run.sh` lulus: HTML/aset, favicon, CRUD, retry idempoten,
  konflik revisi, hitung saldo, CSV, serta backup portabel dengan `PRAGMA integrity_check=ok`.
- Semua pengujian menggunakan database sementara terpisah, tanpa mengisi database utama.
- Pengujian meliputi ledger, batas WIB akhir bulan, pergantian tahun, edit tanggal lintas bulan,
  hapus, saldo negatif/nol, idempotensi, konkurensi, validasi input, pencarian/filter/pagination,
  proteksi Origin/Host, data contoh, persistensi, CSV, dan integritas backup SQLite.
- Temuan: backup in-memory mempertahankan header WAL sehingga tidak kompatibel dengan
  `sqlite3.deserialize`. Backup sekarang dibuat ke file sementara dan dikonversi ke journal
  DELETE sebelum dikirim, tanpa mengubah database utama.
- Browser in-app dan Chrome melalui Computer Use sama-sama melaporkan tidak tersedia.
  Implementasi responsif sudah dibuat; hasil visual dan klik end-to-end belum dapat diverifikasi.
