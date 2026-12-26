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
3. Tidak perlu mengirim token. Audit 25 Des 2026 menemukan Cloudflare sudah menyisipkan skripnya sendiri
   di website live ("automatic setup"). Skrip itu sekarang diblokir CSP, jadi belum ada data yang terkirim.
   Saat aktivasi cukup CSP di bawah yang dibuka, dan `CF_BEACON_TOKEN` dibiarkan kosong supaya tidak terhitung dua kali.

## 3. Untuk aktivasi (dikerjakan Claude, setelah teks privasi disetujui)
Selama pelacakan mati, CSP di `site-live/index.html` hanya mengizinkan domain sendiri dan Google Sheet.
Saat aktivasi, ganti isi CSP menjadi:

`default-src 'self'; script-src 'self' https://connect.facebook.net https://static.cloudflareinsights.com; style-src 'self'; img-src 'self' data: https://www.facebook.com; connect-src 'self' https://docs.google.com https://*.google.com https://*.googleusercontent.com https://www.facebook.com https://connect.facebook.net https://cloudflareinsights.com; base-uri 'none'; form-action 'none'; object-src 'none'`

Iklan Meta diarahkan ke beranda (`https://berkahcellbatam.com/?q=lcd&utm_source=meta`), bukan ke halaman
seperti `/ganti-lcd-batam`: halaman itu tanpa JavaScript, jadi Pixel dan klik WhatsApp di sana tidak terhitung.
