# Membuat Meta Pixel dan token statistik

## 1. Meta Pixel (±10 menit)
1. Buka **business.facebook.com** dengan akun yang mengelola Facebook/Instagram Berkah Cell.
2. Menu **Semua alat → Events Manager** → **Hubungkan sumber data** → **Web** → **Hubungkan**.
3. Nama: **Berkah Cell Website**. URL situs: `https://berkahcellbatam.com` → Periksa → Lanjutkan.
4. Pilih **Pasang kode secara manual** → tutup saja jendela kodenya (Claude yang memasang).
5. Salin **ID Pixel** (angka ±15 digit, ada di halaman Ringkasan/Settings) → kirim ke Claude.
6. (Disarankan) **Pengaturan Bisnis → Keamanan Merek → Domain → Tambah** `berkahcellbatam.com`
   → pilih **Tag meta** → salin kodenya (`<meta name="facebook-domain-verification" ...>`) → kirim ke Claude.

Setelah aktif, cek di **Events Manager → Test Events**: buka website, tekan tombol WhatsApp,
event **Contact** harus muncul. Di iklan, pilih tujuan **Prospek/Leads** dengan event **Contact**.

Event yang dikirim website: PageView (buka halaman), Search (mencari tipe), ViewContent (melihat
harga satu tipe), Contact (menekan WhatsApp).

## 2. Cloudflare Web Analytics (±3 menit, gratis, tanpa cookie)
1. Dashboard Cloudflare → **Analytics & Logs → Web Analytics** → **Add a site**.
2. Hostname: `berkahcellbatam.com` → **Done**.
3. Pilih instalasi **manual (JS snippet)** dan salin nilai **token** dari `data-cf-beacon='{"token": "…"}'`
   → kirim ke Claude. (Jangan aktifkan "automatic setup".)
