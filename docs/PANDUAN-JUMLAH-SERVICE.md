# Jumlah HP yang sudah dikerjakan ("34 HP sudah ganti LCD di sini")

Ide pemilik, 25 Des 2026. Angkanya dari tab `Service_Transaction` di "Berkah Cell Report", bukan karangan.

## Aturan angka
- Hanya baris berstatus **Diambil**. Batal dan Pending tidak dihitung.
- Yang dijumlahkan adalah `Jumlah_Unit` per tipe dan layanan, jadi kalimatnya "HP", bukan "orang"
  (satu pelanggan bisa membawa beberapa HP).
- Tampil hanya bila jumlahnya minimal 3 (`COUNT_MIN` di `app.js`) dan layanannya ada di daftar harga.
- "Bypass", "Bypass biasa", dan "Bypass server" digabung. Beda huruf besar, spasi, dan "Xiaomi Redmi …" disamakan.
- Data publik hanya berisi tipe, layanan, dan jumlah. Harga, modal, profit, dan teknisi tidak pernah ikut.

## Sekarang: potret data
`site-live/data/jumlah-service.csv` dibuat dari catatan 26 Mei – 25 Des 2026. Angkanya tidak bertambah
sendiri. Karena jumlah hanya bisa naik, potret lama tetap benar tetapi lebih kecil dari yang sebenarnya.

## Supaya bertambah otomatis (perlu izin pemilik, belum dipasang dan belum diuji)
Tambah tab `Jumlah_Service` di file **"Berkah Cell - Harga Publik (website)"**, bukan di file utama,
lalu isi sel A1. Ganti `ID_FILE_UTAMA` dengan ID yang sama seperti di rumus IMPORTRANGE harga.

```
=QUERY(QUERY({IMPORTRANGE("ID_FILE_UTAMA";"Service_Transaction!E2:E")\IMPORTRANGE("ID_FILE_UTAMA";"Service_Transaction!C2:C")\IMPORTRANGE("ID_FILE_UTAMA";"Service_Transaction!G2:G")\IMPORTRANGE("ID_FILE_UTAMA";"Service_Transaction!Q2:Q")};"select lower(Col1), lower(Col2), sum(Col3) where Col4 = 'Diambil' group by lower(Col1), lower(Col2)";0);"select Col1, Col2, Col3 where Col3 >= 3 label Col1 'Tipe', Col2 'Layanan', Col3 'Jumlah'";1)
```

Setelah hasilnya dicek, arahkan `COUNT_CSV_URL` di `app.js` ke tab itu
(`…/gviz/tq?tqx=out:csv&sheet=Jumlah_Service`). Kolomnya sama, jadi kode lain tidak berubah.

Yang perlu dipertimbangkan: siapa pun, termasuk kompetitor, bisa membaca angka ini dan mengalikannya
dengan harga untuk memperkirakan omzet.
