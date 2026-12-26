# Jumlah HP yang sudah dikerjakan ("34 HP sudah ganti LCD di sini")

Ide pemilik, 25 Des 2026. Angkanya dari tab `Service_Transaction` di "Berkah Cell Report", bukan karangan.
Dipasang otomatis 26 Des 2026 dengan izin pemilik, termasuk menerima risiko bahwa angkanya bisa dibaca kompetitor.

## Aturan angka
- **Semua catatan sejak baris pertama (26 Mei 2026)**, bukan bulan berjalan.
- Hanya baris berstatus **Diambil**. Batal dan Pending tidak dihitung.
- Yang dijumlahkan adalah `Jumlah_Unit` per tipe dan layanan, jadi kalimatnya "HP", bukan "orang"
  (satu pelanggan bisa membawa beberapa HP).
- Tampil hanya bila jumlahnya minimal 3 dan layanannya ada di daftar harga.
- "Bypass", "Bypass biasa", dan "Bypass server" digabung. Beda huruf besar, spasi, "(2 unit)", dan "Xiaomi Redmi …"
  disamakan. "iPhone 8+" dihitung sebagai iPhone 8 Plus. Redmi Note 11 = Note 11 4G, Poco M4 Pro = M4 Pro 4G,
  dan Oppo A57 = A57 2022 4G (pemilik, 26 Des 2026).
- Yang tidak bisa disamakan (salah ketik tipe, "Ganti Tombol" tanpa power/volume) tidak ikut, jadi angkanya
  bisa lebih kecil dari kenyataan, tidak pernah lebih besar dari catatan.

## Cara kerjanya
Tab `Jumlah_Service` (gid 260526) di file **"Berkah Cell - Harga Publik (website)"** berisi satu rumus di A1.
Begitu ada baris baru berstatus Diambil di file utama, tab ini ikut berubah; website membacanya setiap kali dibuka.
Jeda pembaruannya mengikuti Google (IMPORTRANGE), sama seperti harga.

- Kolomnya hanya Tipe, Layanan, Jumlah. Harga, modal, profit, teknisi, dan tanggal tidak pernah ikut.
- Hanya pasangan tipe dan layanan yang ada di daftar harga yang keluar. Contoh: bypass iPad belum terbuka ke publik
  karena iPad belum ada di daftar harga.
- **Jangan mengetik apa pun di tab ini.** Teks di bawah A1 membuat rumus berhenti (`#REF!`).
- Bila tab dihapus atau rumusnya rusak, website tetap menampilkan harga, hanya tanpa tulisan jumlah.
- Untuk mematikan fitur: kosongkan `COUNT_CSV_URL` di `app.js`.

## Rumus (cadangan bila terhapus)
Ganti `ID_FILE_UTAMA` dengan ID yang sama seperti di rumus harga pada tab pertama. `Untitled` adalah nama tab harga.
Aturan penyamaan nama harus sama dengan `deviceKey` dan `serviceKey` di `app.js`.

```
=ARRAYFORMULA(LET(
  minimal; 3;
  berkas; "ID_FILE_UTAMA";
  kunci_tipe; LAMBDA(teks; REGEXREPLACE(REGEXREPLACE(REGEXREPLACE(REGEXREPLACE(SUBSTITUTE(LOWER(teks); "+"; "plus"); "[^a-z0-9]"; ""); "^xiaomi(redmi|poco)"; "$1"); "^samsunggalaxy"; "samsung"); "^(redminote11|pocom4pro|oppoa57)(2022)?4g$"; "$1"));
  kunci_layanan; LAMBDA(teks; REGEXREPLACE(REGEXREPLACE(REGEXREPLACE(TRIM(LOWER(teks)); " *\([0-9]+ unit\)$"; ""); "^bypass.*"; "bypass"); "^ganti batrai$"; "ganti baterai"));
  catatan; IMPORTRANGE(berkas; "Service_Transaction!C2:G");
  status; IMPORTRANGE(berkas; "Service_Transaction!Q2:Q");
  tipe; TRIM(LOWER(CHOOSECOLS(catatan; 3)));
  layanan; kunci_layanan(CHOOSECOLS(catatan; 1));
  pasangan; kunci_tipe(tipe) & "|" & layanan;
  daftar_harga; kunci_tipe(Untitled!A2:A & Untitled!B2:B) & "|" & kunci_layanan(Untitled!C2:C);
  dihitung; ISNUMBER(MATCH(pasangan; daftar_harga; 0)) * (status = "Diambil") * (LEN(tipe) > 0);
  rekap; QUERY({pasangan \ tipe \ layanan \ CHOOSECOLS(catatan; 5) * dihitung}; "select min(Col2), Col3, sum(Col4) group by Col1, Col3 label min(Col2) 'Tipe', Col3 'Layanan', sum(Col4) 'Jumlah'"; 0);
  QUERY(rekap; "select * where Col3 >= " & minimal & " order by Col3 desc"; 1)
))
```

Kalau rumus ditulis ulang di tab baru, nomor `gid` tab itu berubah; sesuaikan di `COUNT_CSV_URL`.
