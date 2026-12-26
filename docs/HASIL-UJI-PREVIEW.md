# Hasil uji preview v3.2

Tanggal: 6 Oktober 2026 · Acuan: PRD v0.5 · Kode: `site-live/` di branch `claude/sweet-brahmagupta-3nqyo7`.

## Cara uji dan batasannya

- **Perintah:** `node tests/e2e.js` (Playwright + Chromium headless). Hasil lengkap ada di `tests/hasil/log.txt` dan `tests/hasil/hasil.json`. Tangkapan layar ada di `tests/hasil/*.png`.
- **Data:** fixture `tests/fixtures/price_list_publik_2026-10-06.csv`, yaitu ekspor publik 6 Okt 2026 (157 baris). Fixture dikirim ke halaman lewat route interception, jadi **Google Sheets sungguhan tidak dipanggil** dalam uji ini. Ada juga fixture data rusak dan berbahaya yang dibuat di dalam tes.
- **Semua hasil adalah EMULASI Chromium:**
  - Emulasi perangkat (Pixel 7, iPhone 13) hanya meniru ukuran layar, sentuhan, dan user agent.
  - **Belum diuji di Android atau iPhone sungguhan, dan belum diuji di Safari/WebKit.**
  - Gestur Back di HP dan perpindahan ke aplikasi WhatsApp belum diuji.
- **Keyboard di layar** disimulasikan dengan memperkecil viewport, setara perilaku `interactive-widget=resizes-content` di Chrome Android.

## Ringkasan A01–A24

| ID | Status | Bukti utama / alasan |
| --- | --- | --- |
| A01 | LULUS | Grid merek berisi 10 merek (Xiomi → Xiaomi; Redmi dan Poco terpisah), 111 tipe, jumlah per merek sesuai data. Daftar iPhone 18, Vivo 15, Xiaomi 5. |
| A02 | LULUS | "iPhone 11", "  IPHONE 11  ", dan "iphone 11" menemukan iPhone 11 di urutan pertama. "11" menghasilkan beberapa merek. Alias "xiomi" tetap ditemukan. Pencarian kosong kembali ke grid. Hasil muncul < 300 ms (emulasi desktop). |
| A03 | LULUS | iPhone 11: 7 pilihan dalam 6 layanan. Anti Gores Spy dan Bening tidak digabung. Samsung A50S Incel dan OLED terpisah. Tidak ada harga dari tipe lain. |
| A04 | LULUS | Nilai tampil cocok dengan sumber (contoh: Ganti LCD Incel Rp 300.000, 30 menit, 7 hari). "Tidak Ada" pada Garansi tampil "Tanpa garansi". "Jasa" tampil "Jasa servis". "Tidak Ada" pada Kualitas tampil tanpa label. |
| A05 | LULUS | Harga "Rp0", "250rb", kosong, dan negatif tampil "Tanyakan harga". "Rp300,000" terbaca Rp 300.000. Garansi kosong tampil "Garansi: tanyakan ke toko". Baris identik tampil sekali, harga berbeda tidak ditimpa. |
| A06 | LULUS | Koneksi gagal dan respons rusak (halaman login) menampilkan "Daftar harga belum berhasil dimuat", tanpa harga contoh, dan pencarian dinonaktifkan. |
| A07 | LULUS | Semua tautan ke `wa.me/6289625050525`. Pesan layanan terpilih, panel, tidak ditemukan, dan konfirmasi ke owner sudah diperiksa. Tidak ada yang terkirim otomatis. |
| A08 | LULUS (emulasi) | Lebar 360/390/768/1440 tanpa gulir ke samping. Tombol bawah tidak menutupi konten terakhir. Layar pendek 360×640. Simulasi keyboard 360×360 untuk pencarian dan panel. Emulasi Pixel 7 dan iPhone 13. |
| A09 | LULUS (sebagian otomatis) | Urutan Tab, fokus terlihat, Enter membuka merek, fokus pindah ke judul, label kotak cari, area sentuh ≥ 44 px di Beranda/Tipe/Detail, kontras ≥ 4,5:1 pada elemen yang diperiksa. Pembaca layar sungguhan belum diuji. |
| A10 | LULUS | Permintaan luar hanya ke file publik `1mgN8N15…`. Aset tidak memuat Harga_Modal atau ID file utama. Ekspor publik 6 Okt hanya berisi 7 kolom pelanggan, dan file utama berakses Dibatasi (dicek lewat Drive). |
| A11 | LULUS (laporan pemilik) | 6 Okt 2026: pemilik mencoba link preview Cloudflare (commit 9e57432) di HP dan melaporkan semua fitur berjalan baik. Jenis HP/browser dan rincian per langkah belum dicatat. Perubahan Versi 3.1 dan 3.2 (Bagikan, tampilan tautan, ikon, info toko) belum direview. |
| A12 | BELUM DIUJI (sebagian) | Rilis 6 Okt 2026 (`d0f03a1`, PR #1): build produksi sukses, dan kartu WhatsApp tampil dengan gambar. **Temuan:** di jaringan WiFi seorang pelanggan, workers.dev menampilkan `NET::ERR_CERT_AUTHORITY_INVALID`, sedangkan lewat VPN normal. Ini blokir ISP. Solusinya domain sendiri `berkahcellbatam.com` (Versi 3.3); dicek ulang setelah domain aktif. |
| A13 | LULUS (emulasi) | Detail → Back ke daftar Oppo dengan posisi gulir sama → Back ke Beranda dengan posisi gulir sama → Back keluar. Forward memulihkan posisi gulir. |
| A14 | LULUS (emulasi) | Kata pencarian, hasil, dan posisi gulir pulih. Keyboard tidak muncul sendiri. Satu Back lagi langsung keluar. |
| A15 | BELUM DIUJI (sebagian lulus) | Masuk langsung ke detail lalu Back mengikuti riwayat asli. "Semua merek" berfungsi. 10 huruf lalu 1 Back langsung keluar. Tipe yang tidak ada menampilkan pesan "belum tercantum". **Link yang dibuka dari aplikasi WhatsApp sungguhan belum diuji.** |
| A16 | LULUS (emulasi) | Nama model 61 karakter terbaca utuh di 360 px, juga di header kecil. Elemen yang difokus tidak tertutup header kecil maupun tombol bawah. |
| A17 | LULUS | Ganti tipe dari iPhone 11 ke XR: identitas, layanan, panel, dan pesan ikut berganti. Back kembali ke daftar, lalu ke iPhone 11. |
| A18 | LULUS | Pesan PRD untuk "samsung a55", pesan WhatsApp sesuai PRD (dengan dan tanpa kebutuhan). "Cari tipe lain" memilih teks pencarian. × menghapus. |
| A19 | LULUS | Pesan memuat iPhone 11, tanpa "tidak ditemukan" dan tanpa harga tebakan. Tidak bergantung pada filter. |
| A20 | LULUS | Empat pilihan, "Lewati", tanpa isian wajib, keterangan opsional. Layanan terpilih langsung membuka WhatsApp tanpa panel. |
| A21 | LULUS | Katalog kosong, hasil kosong, dan gagal jaringan masing-masing tampil berbeda. "Coba lagi" memulihkan katalog asli. |
| A22 | LULUS (emulasi) | "Bagikan harga ini" mengirim tautan detail ke menu berbagi HP (tiruan `navigator.share`). Tanpa menu berbagi, tautan disalin dengan konfirmasi; jika clipboard ditolak, tautan tampil terpilih. Batal berbagi tidak memunculkan pesan. Tautan iPhone XS Max membuka detail yang sama, dan Back mengikuti riwayat asli. Tipe yang tidak ada tampil "belum tercantum". **Menu berbagi HP sungguhan belum diuji.** |
| A23 | BELUM DIUJI (sebagian lulus) | Meta judul, deskripsi, gambar 1200×630 (91 KB, alamat absolut), dan kartu besar ada. Ikon 180/192/512 dan manifest termuat. Tanpa service worker dan tanpa request luar baru. **Kartu di WhatsApp/Facebook sungguhan belum bisa diuji:** gambar memakai alamat produksi, jadi baru tampil setelah merge ke `main`. |
| A24 | LULUS (otomatis + laporan pemilik) | Alamat "Avava Jodoh, Lantai Dasar, Batam", jam "Setiap hari, 11.00–20.00 WIB", dan tautan Maps sama persis dengan data pemilik di beranda, Bantuan, kotak Bantuan detail, footer, dan JSON-LD (valid, tanpa rating). Tombol Maps membuka tab baru, area sentuh ≥ 44 px. Tanpa pelanggaran CSP. Blok toko juga tampil saat data gagal dimuat dan saat katalog kosong. Dengan `STORE: null`, blok toko tidak tampil. Tautan Maps diganti pemilik pada 7 Okt 2026 menjadi `maps.app.goo.gl/9f942hFJcCKjUKnj9` (tautan lama `share.google` sudah dicek pemilik pada 6 Okt). Tautan pendek tidak bisa dibuka dari sesi ini; tujuan tautan baru dicek pemilik di HP setelah rilis. |

**Pemeriksaan tambahan:**
- **KEAMANAN, LULUS:** nama model dan layanan yang berisi HTML tampil sebagai teks, tidak ada skrip yang berjalan, dan tidak ada error JS. Pemindaian statis tidak menemukan `innerHTML`, `eval`, atau atribut `onclick`.
- **PANEL, LULUS:**
  - Panel bisa ditutup dengan X, Escape, ketuk area gelap, dan Back.
  - Posisi gulir, pilihan layanan, dan fokus pulih setelah panel ditutup.
  - Isian disimpan selama perangkat sama dan dibersihkan saat perangkat berubah.
  - Back pertama hanya menutup panel. Back berikutnya berpindah layar. Forward tidak membuka panel lagi. Tab tetap di dalam panel.

## Polesan premium (7 Okt 2026, PR #2)

- **POLES: LULUS (emulasi).**
  - Nama tipe dan jumlah layanan di baris terpisah (bug "A1K2 layanan" diperbaiki).
  - Font Plus Jakarta Sans termuat.
  - Baris kepercayaan hanya berisi ketentuan yang diputuskan pemilik, dan tersembunyi saat mencari.
  - Halaman 404 bergaya situs, dengan tombol ke beranda dan WhatsApp, tanpa gulir ke samping di 360 px.
  - robots/sitemap mengarah ke domain resmi, dan header keamanan disiapkan.
- **Uji lama tetap lulus.** A13 disesuaikan: baris daftar sekarang lebih tinggi, jadi tautan A77S digulir ke tengah dulu dan posisinya dicatat tepat sebelum diklik. Tujuan uji tidak berubah: Back memulihkan posisi saat diklik.
- **Belum diuji:** tampilan di HP sungguhan, dan `_headers`/404 di Cloudflare. Keduanya baru bisa dicek setelah rilis.

## Tambahan pemilik (8 Okt 2026, PR #2)

- **A02, LULUS:** ketikan tanpa spasi atau dengan spasi berbeda menemukan tipe yang benar di urutan pertama.
  - Contoh: "vivoy91", "VivoY91", "y 91", "iphone11promax", "oppoa77s", "samsunga10".
  - "redminote9" memunculkan Redmi Note 9 di merek Redmi dan Xiaomi.
  - "e1" tidak memunculkan iPhone 13 atau Realme 10.
  - Saringan di halaman Vivo menerima "vivoy91".
  - Alias Samsung: "galaxy a10", "samsung galaxy a10", "Galaxy A10", dan "galaxya10" menemukan Samsung A10, dengan nama tetap tampil "Samsung A10".
  - "galaxy" saja memunculkan 20 tipe Samsung, dan saringan di halaman Samsung menerima "galaxy a10".
- **A15, bug lama diperbaiki:** mengetik di saringan lalu langsung Back (dalam 300 ms) dulu mengubah alamat beranda menjadi `?merek=vivo`.
  - Uji baru gagal tanpa perbaikan dan lulus dengan perbaikan.
  - Forward tetap kembali ke daftar tipe Vivo.
- **POLES, LULUS (emulasi):** motif emboss termuat dari situs sendiri di latar halaman, hero, dan footer, tanpa request baru ke luar.
- **Belum diuji:** tampilan motif di layar HP sungguhan. Motif ini sengaja tipis, jadi kecerahan layar memengaruhi seberapa terlihat.

## Polesan terakhir (8 Okt 2026, PR #2)

- **POLES, LULUS (emulasi):**
  - Spasi kata di tombol sama dengan teks biasa, jadi tidak lagi tertulis "Garansi7hari".
  - Beranda menampilkan "Cara servis" 3 langkah dengan teks yang hanya berisi fakta.
- **A24, LULUS (emulasi, jam dikunci lewat Playwright):** status toko benar di semua kasus berikut:
  - 09.00 WIB: Tutup, buka hari ini.
  - 11.00 WIB: Buka.
  - 12.30 WIB: Buka.
  - 20.00 WIB: Tutup, buka besok.
  - 12.30 WIB dengan HP di zona New York: tetap Buka.
- **Footer dan Bantuan:** tautan WhatsApp di footer dan nomor di halaman Bantuan memakai format 0896-2505-0525.
- **Tanpa data toko:** status tidak tampil, dan langkah 3 ditulis tanpa alamat.

## Pencarian layanan dan badge andalan (8 Okt 2026, PR #2)

- **A02, LULUS (emulasi):**
  - "bypass", "icloud", "iphone bypass", dan "bypass iphone" menampilkan iPhone 7 plus (Rp 60.000) dan iPhone 8 (Rp 100.000).
  - "lcd y91" menampilkan Ganti LCD Vivo Y91 Rp 230.000.
  - "baterai" dan "bate" menemukan 25 tipe dengan Ganti Batrai.
  - "zzz" tetap "belum tercantum".
  - Saringan halaman iPhone menerima "bypass".
  - Pencarian tipe lama tidak berubah.
- **POLES, LULUS (emulasi):**
  - Badge tampil dengan tinggi ≥ 44 px.
  - Mengetuk badge menampilkan 2 harga bypass, dan Back kembali ke beranda.
  - Badge tersembunyi saat mencari.
  - Dengan data tanpa Bypass, badge tidak tampil.
- **Catatan data:** baru 2 tipe yang punya layanan Bypass di ekspor 6 Okt 2026.

## Urutan iPhone (8 Okt 2026, PR #2)

- **A01, LULUS (emulasi):** daftar tipe iPhone dan hasil pencarian "iphone" sama-sama berurutan 6S Plus, 7, 7 plus, 8, 8 Plus, X, XR, XS, XS Max, 11, 11 Pro, 11 Pro Max, 12, 12 Pro, 12 Pro Max, 13, 13 Pro, 15 Plus.

## Rilis domain berkahcellbatam.com (8 Okt 2026)

- **Rilis:**
  - PR #2 di-merge ke `main` sebagai `fa2ae79` (05:34 UTC), atas izin pemilik ("Langsung rilis").
  - Build produksi Cloudflare (`wrangler deploy`) sukses.
- **Domain terbuka (laporan pemilik):**
  - di HP pemilik
  - di PC teman pada WiFi yang sama
  - di laptop pemilik, setelah restart / `ipconfig /flushdns`
- **Kendala laptop pemilik:**
  - Sebelumnya laptop menampilkan `DNS_PROBE_STARTED` ("DNS address could not be found").
  - Penyebabnya cache negatif: laptop sempat mencoba membuka domain sebelum domain aktif, lalu menyimpan jawaban "tidak ada".
  - Ini bukan blokir dan bukan masalah server.
  - Browser lain yang mengalami hal sama cukup di-restart, atau ditunggu sampai sekitar 30 menit.
- **Semua cek pasca-rilis aman** (laporan pemilik, 8 Okt 2026):
  - `www` dialihkan ke apex
  - `/abc` menampilkan halaman 404
  - kartu link WhatsApp bergambar (A23)
  - tombol Maps
- **Status:** A12, A23, dan DOMAIN menjadi LULUS. A15 (membuka link dari aplikasi WhatsApp sungguhan) tetap tercatat sebagai emulasi.
- Sesi ini tidak bisa membuka domain (proxy 403), jadi semua hasil di atas berasal dari laporan pemilik.

## Versi 3.4: tombol Lokasi (9 Okt 2026)

- **A24, LULUS (emulasi):**
  - Di iPhone 11, setelah memilih Ganti LCD (Incel), bar bawah berisi "Tanya via WhatsApp" dan "Lokasi".
  - Di 360 dan 390 px, kedua tombol sebaris dan teksnya tidak terpotong.
  - Pesan WhatsApp tetap: "…servis iPhone 11: Ganti LCD (Incel). Harga di website Rp300.000."
  - Lokasi membuka tautan Maps pemilik, dan memakai intent di Android Chrome.
  - Tanpa data toko, tombol Lokasi tidak tampil.
- **Belum diuji:** tampilan di HP sungguhan (setelah build preview).

## Versi 3.5: Kebijakan Privasi & Syarat Layanan (29 Okt 2026)

- **POLES, LULUS (emulasi Chromium):**
  - `/privacy` dan `/terms` terbuka, Indonesia + English, email `bc@berkahcellbatam.com`, tanpa placeholder, tanpa gulir ke samping di 360 px, tanpa error console/CSP.
  - Link "Kebijakan Privasi" dan "Syarat Layanan" ada di footer beranda dan 404. Sitemap memuat kedua halaman.
- **`wrangler dev` (runtime Cloudflare lokal):** `/privacy` dan `/terms` 200, `/privacy.html` dialihkan ke `/privacy`, `/abc` tetap 404.
- **Email Routing:** `bc@berkahcellbatam.com` sudah aktif dan diuji pemilik (email dari Gmail lain masuk).
- **Belum diuji:** halaman di domain produksi dan HP sungguhan (dicek pemilik setelah rilis).

## Versi 3.6: kata "service" dan judul baru (26 Nov 2026)

- **POLES, LULUS (emulasi Chromium):** judul hero "Service iPhone & Android di Batam"; kolom cari tetap di layar pertama 360×640; tidak ada kata "servis" di halaman.
- Semua uji pesan WhatsApp memakai "service" dan tetap LULUS.
- **Belum diuji:** tampilan di HP sungguhan (dicek pemilik lewat preview).

## Versi 3.8: hasil audit penuh, perapihan data, dan jumlah pengerjaan (25 Des 2026)
- `node tests/e2e.js`: semua LULUS (A15 tetap BELUM DIUJI, perlu HP sungguhan). Kelompok baru: JUMLAH, CARI, STABIL.
- Pencarian diuji dengan 88 ketikan pada data harga 25 Des: yang tidak menemukan apa-apa turun dari 37 menjadi 5,
  dan kelimanya memang belum ada di daftar harga (iPad, iPhone 16, iPhone 14 Pro Max, mati total, ganti IC).
- Lompatan halaman saat harga dimuat: dari 0,19–0,43 menjadi di bawah 0,05. Kontras "Tutup sekarang": dari ±2:1 menjadi di atas 4,5:1.
- Cloudflare ternyata menyisipkan skrip statistik sendiri di website live. CSP 3.7 akan membukanya sebelum teks privasi
  disetujui, jadi CSP dikembalikan ketat. Cara membukanya saat aktivasi ada di docs/PANDUAN-META-PIXEL.md.
- Uji berjalan 3 sekaligus (±25 detik); `SERIAL=1 node tests/e2e.js` untuk satu per satu.
- **26 Des 2026:** tab `Jumlah_Service` dipasang. Hasilnya 35 baris, cocok dengan hitungan terpisah dari 1.127 catatan
  (1.102 Diambil, 1.180 unit). Potret sebelumnya salah satu angka: "iPhone 8+" terhitung sebagai iPhone 8 (19, seharusnya 18)
  dan "iPhone 7+" tidak masuk iPhone 7 Plus (14, seharusnya 15). Tab harga tidak berubah (329 baris, isi identik).
  Kelompok uji baru: KOREKSI dan GABUNG.
- **Rilis 26 Des 2026 (a0ec99c):** di berkahcellbatam.com, semua halaman membalas 200 (alamat ngawur 404), berkas live sama
  dengan `main`, harga dan jumlah service termuat, tombol WhatsApp dan Lokasi muncul, tanpa galat dan tanpa permintaan pelacakan.
  `www` masih membalas 200, belum dialihkan ke domain utama.
- **Versi 4.0, 26 Des 2026 (dirilis atas persetujuan pemilik):** halaman harga per tipe. Uji HARGA lulus: 110 tipe di data uji dan sitemap terbuka dengan
  judul unik; kualitas, harga, estimasi, dan garansi sama persis dengan halaman detail; penulisan lain dialihkan; tipe yang tidak ada 404; data aneh
  tetap jadi teks; Google gagal memakai salinan terakhir atau 503. Di pratinjau Cloudflare asli: 236 halaman membalas
  200 dengan judul unik (waktu tengah 0,09 detik, tanpa galat batas prosesor); 329 baris Sheet cocok semua lewat hitungan terpisah; 56 jumlah
  service (517 HP) tampil semua. Belum diuji: HP
  sungguhan, dan pengindeksan Google (setelah rilis).
- **Versi 3.9, 26 Des 2026:** buku lama `Cash_In` ikut dihitung. Hasil rumus 56 baris, sama persis dengan hitungan terpisah;
  iPhone 11 ganti LCD 34 → 51. Uji otomatis semua lulus (A15 tetap BELUM DIUJI).

## Versi 3.7: halaman layanan (SEO) dan pengukuran (2 Des 2026)

- **SEO, LULUS:** empat halaman layanan membalas 200 (server uji dan `wrangler dev`; `.html` dialihkan ke alamat bersih), h1, canonical, JSON-LD `Service`, tombol harga, WhatsApp, Maps, tanpa angka harga di HTML, tanpa gulir ke samping di 360 px. "Lihat harga semua tipe" menampilkan LCD 90, Baterai 25, Backdoor 10, Bypass 2 tipe (fixture). Form tanpa JavaScript membuka `/?q=iphone+11`. Footer dan sitemap menautkan keempatnya.
- **LACAK, LULUS:** konfigurasi kosong (keadaan rilis) tidak membuat request pelacakan apa pun. Dengan konfigurasi uji: pencarian tanpa hasil dicatat sekali per kata dengan sumber `utm_source`; klik WhatsApp dicatat dengan konteks tipe tanpa isi pesan; Meta Pixel mengirim Contact; Cloudflare beacon dimuat; tanpa pelanggaran CSP. Layanan pihak ketiga diganti stub.
- **A21** diperbaiki: menunggu kartu merek asli, bukan kerangka memuat.
- **Belum diuji:** baris sungguhan di Sheet, Meta Test Events, dan pengindeksan Google (setelah aktivasi dan rilis).

## Temuan data (tanpa mengubah Sheet)

Laporan lengkap ada di `tests/hasil/laporan-data-2026-10-06.txt` (`python3 tools/cek_data.py <ekspor.csv>`).

- **"Jasa" hanya ada di kolom Kualitas, dan pemakaiannya tidak konsisten** untuk layanan yang sama:
  - Baris 37: iPhone 7, Buka Kunci, **Jasa**, Rp50.000, garansi Tidak Ada.
  - Baris 91: iPhone 8, Bypass, **Jasa**, Rp100.000, garansi Tidak Ada.
  - Baris 14: iPhone 8 Plus, Buka Kunci, **Tidak Ada**, Rp150.000.
  - Baris 40: iPhone 7 plus, Bypass, **Tidak Ada**, Rp60.000.
  - Di website, "Jasa" tampil sebagai label netral "Jasa servis". "Tidak Ada" tampil tanpa label.
- **Model yang sama dengan penulisan berbeda dalam satu merek** (ditampilkan sebagai satu tipe; semua baris harga tetap ada):
  - iPhone `XS`/`XS ` (spasi di akhir, baris 5)
  - Oppo `A77S`/`A77s`
  - Redmi `Note 11 Pro`/`note 11 pro`
  - Vivo `Y15s`/`Y15S`
  - Vivo `Y91`/`y91`
- **Kemungkinan model yang sama di merek berbeda** (tidak digabung, perlu dicek pemilik):
  - Redmi 9A dan Xiaomi 9A (yang terakhir dari baris "xiomi").
  - Redmi "Poco M3" dan Poco M3.
  - Xiaomi "Redmi Note 9" dan Redmi Note 9.
- **Garansi "Tidak Ada" pada Ganti LCD iPhone 6S Plus** (baris 10), sementara Ganti LCD lain bergaransi. Data ditampilkan apa adanya ("Tanpa garansi"), mohon dikonfirmasi.
- Tidak ditemukan baris identik, baris bertentangan, maupun harga tidak valid pada data 6 Okt.
