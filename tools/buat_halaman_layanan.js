/* Membuat halaman layanan statis untuk SEO lokal (site-live/<slug>.html).
 *
 *   node tools/buat_halaman_layanan.js
 *
 * Isi hanya fakta yang sudah diputuskan pemilik: nama layanan, cara cek harga per tipe di website,
 * tiga ketentuan (PRD v0.4), alamat, jam buka, Maps, dan WhatsApp. Harga tidak ditulis di HTML
 * supaya tidak basi saat Sheet berubah (halaman harga per tipe dibuat worker/harga.mjs); tombol "Lihat harga" membuka pencarian layanan di beranda.
 * Data toko harus sama dengan CONFIG.STORE di katalog.js dan JSON-LD di index.html.
 */
const fs = require('fs');
const path = require('path');

const VER = '4.0.0';
const SITE = 'https://berkahcellbatam.com';
const WA = '6289625050525';
const MAPS = 'https://maps.app.goo.gl/9f942hFJcCKjUKnj9';
const ADDRESS = 'Avava Jodoh, Lantai Dasar, Batam';
const HOURS = 'Setiap hari, 11.00–20.00 WIB';

const PAGES = [
  { slug: 'ganti-lcd-batam', name: 'Ganti LCD', h1: 'Ganti LCD HP di Batam', q: 'lcd', what: 'ganti LCD',
    desc: 'Cek harga ganti LCD iPhone dan Android di BERKAH CELL, Avava Jodoh Batam. Lihat harga, estimasi, dan garansi per tipe HP, lalu tanya lewat WhatsApp.' },
  { slug: 'ganti-baterai-batam', name: 'Ganti Baterai', h1: 'Ganti Baterai HP di Batam', q: 'baterai', what: 'ganti baterai',
    desc: 'Cek harga ganti baterai iPhone dan Android di BERKAH CELL, Avava Jodoh Batam. Lihat harga, estimasi, dan garansi per tipe HP, lalu tanya lewat WhatsApp.' },
  { slug: 'ganti-backdoor-iphone-batam', name: 'Ganti Backdoor iPhone', h1: 'Ganti Backdoor iPhone di Batam', q: 'backdoor', what: 'ganti backdoor (kaca belakang) iPhone',
    desc: 'Cek harga ganti backdoor atau backglass (kaca belakang) iPhone di BERKAH CELL, Avava Jodoh Batam. Lihat harga per tipe, lalu tanya lewat WhatsApp.' },
  { slug: 'bypass-icloud-iphone-batam', name: 'Bypass iCloud iPhone', h1: 'Bypass iCloud iPhone di Batam', q: 'bypass', what: 'bypass iCloud iPhone',
    desc: 'Cek harga bypass iCloud iPhone di BERKAH CELL, Avava Jodoh Batam. Lihat tipe iPhone yang tercantum di daftar harga, lalu tanya lewat WhatsApp.' },
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const waHref = (text) => `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;
const svcLinks = (cur) => [...PAGES, { slug: 'harga', name: 'Harga per tipe HP' }].map((p) => `<a href="/${p.slug}"${p.slug === cur ? ' aria-current="page"' : ''}>${esc(p.name)}</a>`).join('\n        ');

function page(p) {
  const url = `${SITE}/${p.slug}`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'Service', name: `${p.name} di Batam`, serviceType: p.name, url,
    areaServed: { '@type': 'City', name: 'Batam' },
    provider: {
      '@type': 'LocalBusiness', name: 'BERKAH CELL', url: `${SITE}/`, telephone: '+' + WA, hasMap: MAPS,
      address: { '@type': 'PostalAddress', streetAddress: 'Avava Jodoh, Lantai Dasar', addressLocality: 'Batam', addressRegion: 'Kepulauan Riau', addressCountry: 'ID' },
    },
  };
  const waText = `Halo BERKAH CELL, saya ingin menanyakan service ${p.what}.`;
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'none'; style-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; object-src 'none'">
<meta name="theme-color" content="#0A1A33">
<title>${esc(p.h1)} | BERKAH CELL</title>
<meta name="description" content="${esc(p.desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(p.h1)} | BERKAH CELL">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/assets/og-cover.jpg">
<link rel="icon" href="/assets/logo.webp" type="image/webp">
<link rel="stylesheet" href="/styles.css?v=${VER}">
<script type="application/ld+json">
${JSON.stringify(ld, null, 2)}
</script>
</head>
<!-- Dibuat oleh tools/buat_halaman_layanan.js. Jangan diedit langsung; ubah generatornya. -->
<body>
<div id="shell">
  <header class="hdr">
    <div class="wrap hdr-in">
      <a class="brandmark" href="/" aria-label="BERKAH CELL, ke beranda">
        <img src="/assets/logo.webp" width="34" height="34" alt="">
        <span class="bm"><b>BERKAH CELL</b><small>Service HP · Batam</small></span>
      </a>
      <a class="btn-help" href="/">Daftar harga</a>
    </div>
  </header>
  <main class="legal svc-page">
    <div class="wrap">
      <article class="legal-doc">
        <p class="svc-eb">Layanan BERKAH CELL</p>
        <h1>${esc(p.h1)}</h1>
        <p>Harga ${esc(p.what)} di BERKAH CELL tercantum per tipe HP di daftar harga website ini, lengkap dengan estimasi dan garansi masing-masing. Ketik tipe HP kamu untuk melihat harganya, atau buka <a href="/harga">daftar harga per tipe HP</a>.</p>
        <form class="searchbox svc-search" action="/" method="get" role="search">
          <label for="q" class="vh">Cari tipe HP</label>
          <input type="search" id="q" name="q" placeholder="Ketik tipe HP, mis. iPhone 11" autocomplete="off" enterkeyhint="search">
          <button type="submit" class="svc-go">Cari</button>
        </form>
        <div class="acts">
          <a class="btn-pri" href="/?q=${encodeURIComponent(p.q)}">Lihat harga semua tipe</a>
          <a class="btn-ghost" href="${esc(waHref(waText))}" target="_blank" rel="noopener">Tanya lewat WhatsApp</a>
        </div>
        <h2>Ketentuan service</h2>
        <ul>
          <li>Pemeriksaan gratis</li>
          <li>Harga termasuk jasa pemasangan</li>
          <li>Garansi tertera per layanan</li>
        </ul>
        <h2>Lokasi toko</h2>
        <p>${esc(ADDRESS)}<br>${esc(HOURS)}</p>
        <p><a href="${MAPS}" target="_blank" rel="noopener">Lihat lokasi di Google Maps</a> · <a href="https://wa.me/${WA}" target="_blank" rel="noopener">WhatsApp 0896-2505-0525</a></p>
      </article>
    </div>
  </main>
  <footer class="ftr ftr-mini">
    <div class="wrap">
      <span class="ftr-links svc-links">${svcLinks(p.slug)}</span>
      <span class="ftr-links legal-links"><a href="/privacy">Kebijakan Privasi</a>
        <a href="/terms">Syarat Layanan</a></span>
    </div>
  </footer>
</div>
</body>
</html>
`;
}

const OUT = path.join(__dirname, '..', 'site-live');
for (const p of PAGES) {
  fs.writeFileSync(path.join(OUT, p.slug + '.html'), page(p));
  console.log(p.slug + '.html');
}
module.exports = { PAGES };
