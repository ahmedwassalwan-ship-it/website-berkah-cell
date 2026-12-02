# Pasang pencatat pencarian (±5 menit)

Hasilnya: Google Sheet yang otomatis terisi saat pelanggan mencari tipe HP yang belum ada
harganya, dan saat pelanggan menekan tombol WhatsApp. Tab **Ringkasan** menampilkan tipe yang
paling sering dicari, jadi kamu tahu harga mana yang perlu ditambah dulu.

1. Buka Google Sheets → buat spreadsheet baru bernama **Pencarian Website**.
   Jangan pakai file harga ("Berkah Cell Report" atau "Harga Publik").
2. Menu **Ekstensi → Apps Script**. Hapus isi editor, lalu tempel seluruh isi `Code.gs`. Klik ikon simpan.
3. Di daftar fungsi atas, pilih **siapkan** → **Run** → izinkan akses (akun Google kamu sendiri).
   Tab **Log** dan **Ringkasan** akan muncul di Sheet.
4. Klik **Terapkan (Deploy) → Penerapan baru** → ikon roda → **Aplikasi web**:
   - Jalankan sebagai: **Saya**
   - Yang memiliki akses: **Siapa saja**
   Klik **Terapkan**, lalu salin **URL aplikasi web** (berakhiran `/exec`).
5. Kirim URL itu ke Claude. Fitur baru menyala setelah teks Kebijakan Privasi disetujui dan dirilis.

Catatan: URL itu hanya bisa menambah baris ke Sheet ini; orang lain tidak bisa membaca isinya.
Kalau kode diubah nanti, pilih **Kelola penerapan → Edit → Versi baru** supaya URL tetap sama.
