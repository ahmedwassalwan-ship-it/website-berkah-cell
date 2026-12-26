# Jumlah HP yang sudah dikerjakan ("34 HP sudah ganti LCD di sini")

Ide pemilik, 25 Des 2026. Angkanya dari tab `Service_Transaction` di "Berkah Cell Report", bukan karangan.
Dipasang otomatis 26 Des 2026 dengan izin pemilik, termasuk menerima risiko bahwa angkanya bisa dibaca kompetitor.

## Aturan angka
- **Semua catatan sejak 26 November 2025**, bukan bulan berjalan. Ada dua buku:
  - Buku sekarang: `Service_Transaction` di Berkah Cell Report, mulai 26 Mei 2026, dibaca otomatis.
  - Buku lama: file `Cash_In`, 26 Nov 2025 – 21 Mei 2026 (644 catatan terisi), sudah tidak diisi lagi. Rekapnya disimpan
    sekali di tab `Jumlah_Lama` (81 pasangan, 209 HP). Tidak ada kolom jumlah unit, jadi satu baris = satu HP.
- Dari buku sekarang hanya baris berstatus **Diambil**. Batal dan Pending tidak dihitung. Buku lama tidak punya status.
- Yang dijumlahkan adalah `Jumlah_Unit` per tipe dan layanan, jadi kalimatnya "HP", bukan "orang"
  (satu pelanggan bisa membawa beberapa HP).
- Tampil hanya bila jumlahnya minimal 3 dan layanannya ada di daftar harga.
- "Bypass", "Bypass biasa", dan "Bypass server" digabung. Beda huruf besar, spasi, "(2 unit)", dan "Xiaomi Redmi …"
  disamakan. "iPhone 8+" dihitung sebagai iPhone 8 Plus. Redmi Note 11 = Note 11 4G, Poco M4 Pro = M4 Pro 4G,
  dan Oppo A57 = A57 2022 4G (pemilik, 26 Des 2026).
- Yang tidak bisa disamakan (tipe "unknown", salah ketik tipe, "Ganti Tombol" tanpa power/volume, "Connector/papan cas",
  "Ganti Kamera" tanpa depan/belakang) tidak ikut, jadi angkanya
  bisa lebih kecil dari kenyataan, tidak pernah lebih besar dari catatan.

## Cara kerjanya
Tab `Jumlah_Service` (gid 260526) di file **"Berkah Cell - Harga Publik (website)"** berisi satu rumus di A1.
Begitu ada baris baru berstatus Diambil di file utama, tab ini ikut berubah; website membacanya setiap kali dibuka.
Jeda pembaruannya mengikuti Google (IMPORTRANGE), sama seperti harga.

- Kolomnya hanya Tipe, Layanan, Jumlah. Harga, modal, profit, teknisi, dan tanggal tidak pernah ikut.
- Hanya pasangan tipe dan layanan yang ada di daftar harga yang keluar. Contoh: bypass iPad belum terbuka ke publik
  karena iPad belum ada di daftar harga.
- `Jumlah_Lama` hanya berisi pasangan yang ada di daftar harga per 26 Des 2026. Kalau nanti ada harga untuk tipe baru
  (mis. iPad), catatan lamanya belum ikut sampai rekap dari `Cash_In` dibuat ulang.
- `Cash_In` sengaja tidak disambung dengan IMPORTRANGE: buku itu sudah berhenti, dan file publik jadi tidak punya akses ke
  harga dan modal di dalamnya.
- **Jangan mengetik apa pun di tab ini, dan jangan hapus `Jumlah_Lama`.** Teks di bawah A1 membuat rumus berhenti (`#REF!`).
- Bila tab dihapus atau rumusnya rusak, website tetap menampilkan harga, hanya tanpa tulisan jumlah.
- Untuk mematikan fitur: kosongkan `COUNT_CSV_URL` di `katalog.js`.

## Rumus (cadangan bila terhapus)
Ganti `ID_FILE_UTAMA` dengan ID yang sama seperti di rumus harga pada tab pertama. `Untitled` adalah nama tab harga.
Aturan penyamaan nama harus sama dengan `deviceKey` dan `serviceKey` di `katalog.js`.

```
=ARRAYFORMULA(LET(
  minimal; 3;
  berkas; "ID_FILE_UTAMA";
  kunci_tipe; LAMBDA(teks; REGEXREPLACE(REGEXREPLACE(REGEXREPLACE(REGEXREPLACE(SUBSTITUTE(LOWER(teks); "+"; "plus"); "[^a-z0-9]"; ""); "^xiaomi(redmi|poco)"; "$1"); "^samsunggalaxy"; "samsung"); "^(redminote11|pocom4pro|oppoa57)(2022)?4g$"; "$1"));
  kunci_layanan; LAMBDA(teks; REGEXREPLACE(REGEXREPLACE(REGEXREPLACE(TRIM(LOWER(teks)); " *\([0-9]+ unit\)$"; ""); "^bypass.*"; "bypass"); "^ganti batrai$"; "ganti baterai"));
  catatan; IMPORTRANGE(berkas; "Service_Transaction!C2:G");
  status; IMPORTRANGE(berkas; "Service_Transaction!Q2:Q");
  tipe; TRIM(LOWER(VSTACK(CHOOSECOLS(catatan; 3); Jumlah_Lama!A2:A)));
  layanan; kunci_layanan(VSTACK(CHOOSECOLS(catatan; 1); Jumlah_Lama!B2:B));
  unit; VSTACK(CHOOSECOLS(catatan; 5) * (status = "Diambil"); Jumlah_Lama!C2:C * 1);
  pasangan; kunci_tipe(tipe) & "|" & layanan;
  daftar_harga; kunci_tipe(Untitled!A2:A & Untitled!B2:B) & "|" & kunci_layanan(Untitled!C2:C);
  dihitung; ISNUMBER(MATCH(pasangan; daftar_harga; 0)) * (LEN(tipe) > 0);
  rekap; QUERY({pasangan \ tipe \ layanan \ unit * dihitung}; "select min(Col2), Col3, sum(Col4) group by Col1, Col3 label min(Col2) 'Tipe', Col3 'Layanan', sum(Col4) 'Jumlah'"; 0);
  QUERY(rekap; "select * where Col3 >= " & minimal & " order by Col3 desc"; 1)
))
```

Kalau rumus ditulis ulang di tab baru, nomor `gid` tab itu berubah; sesuaikan di `COUNT_CSV_URL`.
