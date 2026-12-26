/* Halaman harga per tipe HP: /harga, /harga/<tipe>, dan /sitemap-harga.xml.
 *
 * Isinya dibuat dari Sheet harga publik saat halaman dibuka (salinan 5 menit), jadi tidak ada harga
 * yang ditulis mati dan tipe baru di Sheet langsung punya halaman. Aturan harga, garansi, koreksi
 * pemilik, dan jumlah service memakai katalog.js yang sama dengan website.
 * Hanya fakta dari Sheet dan keputusan pemilik; tidak ada klaim karangan.
 */
import '../site-live/katalog.js';

const K = globalThis.BC_KATALOG;
const { CONFIG } = K;
const SITE = 'https://berkahcellbatam.com';
const HOST = 'berkahcellbatam.com';
const SEGAR_MS = 5 * 60 * 1000; // umur salinan Sheet sebelum diambil lagi
const CADANGAN_S = 24 * 60 * 60; // salinan terakhir yang masih boleh dipakai saat Google gagal
const ULANG_MS = 60 * 1000; // saat memakai cadangan, coba Google lagi sesudah ini
const TUNGGU_MS = 8000;
const UMUR_BROWSER = 'public, max-age=60';
const TETANGGA = 6; // banyaknya tautan "tipe lain"

// Sama dengan site-live/_headers, yang tidak berlaku untuk jawaban Worker.
const HEADER_AMAN = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Strict-Transport-Security': 'max-age=31536000',
};

/* ================= HTML aman ================= */
// Semua nilai di-escape otomatis; hanya hasil html`` sendiri yang disisipkan apa adanya.
class Aman { constructor(s) { this.s = s; } }
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const isi = (v) => (v === null || v === undefined || v === false ? '' : v instanceof Aman ? v.s : Array.isArray(v) ? v.map(isi).join('') : esc(v));
const html = (t, ...v) => new Aman(t.reduce((a, s, i) => a + s + (i < v.length ? isi(v[i]) : ''), ''));
const ikon = (id, px) => html`<svg width="${px}" height="${px}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const jsonLd = (o) => new Aman(JSON.stringify(o).replace(/</g, '\\u003c'));

/* ================= Data ================= */
// Ambil satu tab: { rows, sampai }, dengan `sampai` = kapan harus diambil lagi. Bila Google gagal atau
// membalas isi yang salah, pakai salinan terakhir (maks. 24 jam).
async function ambilTab(ambil, url, benar) {
  const cache = globalThis.caches && globalThis.caches.default;
  const kunci = SITE + '/__salinan-sheet?' + new URL(url).searchParams.get('gid');
  const lama = cache ? await cache.match(kunci) : null;
  const sampai = lama ? Number(lama.headers.get('x-diambil')) + SEGAR_MS : 0;
  if (sampai > Date.now()) return { rows: K.parseCSV(await lama.text()), sampai };
  try {
    const res = await ambil(url, { signal: AbortSignal.timeout(TUNGGU_MS) });
    if (!res.ok) throw new Error('http ' + res.status);
    const teks = await res.text(); const rows = K.parseCSV(teks);
    if (!benar(rows)) throw new Error('format');
    if (cache) await cache.put(kunci, new Response(teks, { headers: { 'Cache-Control': 'max-age=' + CADANGAN_S, 'x-diambil': String(Date.now()) } }));
    return { rows, sampai: Date.now() + SEGAR_MS };
  } catch (e) {
    if (lama) return { rows: K.parseCSV(await lama.text()), sampai: Date.now() + ULANG_MS };
    throw e;
  }
}
const tabelJumlah = (rows) => ['tipe', 'layanan', 'jumlah'].every((c) => (rows[0] || []).map(K.lower).includes(c));

/* ================= Kerangka halaman ================= */
const waHref = (teks) => `https://wa.me/${CONFIG.WA_NUMBER}?text=${encodeURIComponent(teks)}`;
const LAYANAN = [['/ganti-lcd-batam', 'Ganti LCD'], ['/ganti-baterai-batam', 'Ganti Baterai'], ['/ganti-backdoor-iphone-batam', 'Ganti Backdoor iPhone'],
  ['/bypass-icloud-iphone-batam', 'Bypass iCloud iPhone'], ['/harga', 'Harga per tipe HP']];
const TOKO_LD = {
  '@type': 'LocalBusiness', name: 'BERKAH CELL', url: SITE + '/', telephone: '+' + CONFIG.WA_NUMBER, hasMap: CONFIG.STORE.mapsUrl,
  address: { '@type': 'PostalAddress', streetAddress: 'Avava Jodoh, Lantai Dasar', addressLocality: 'Batam', addressRegion: 'Kepulauan Riau', addressCountry: 'ID' },
};
const remahLd = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })) });

const versiDari = (indexHtml) => (indexHtml.match(/styles\.css\?v=([\d.]+)/) || [])[1] || '0';
function buatDokumen(indexHtml) {
  // Versi berkas dan ikon diambil dari index.html, jadi tidak ada salinan yang bisa tertinggal.
  const versi = versiDari(indexHtml);
  const simbol = new Map([...indexHtml.matchAll(/<symbol id="i-([a-z]+)"[\s\S]*?<\/symbol>/g)].map((x) => [x[1], x[0]]));
  return ({ judul, desk, path, ld, remah, badan, robots }) => {
    const b = badan.s;
    const ikonDipakai = [...new Set([...b.matchAll(/#i-([a-z]+)"/g)].map((x) => x[1]))].map((id) => simbol.get(id) || '').join('');
    return html`<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'none'; style-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; object-src 'none'">
<meta name="theme-color" content="#0A1A33">
<title>${judul} | BERKAH CELL</title>
${desk && html`<meta name="description" content="${desk}">`}
${robots && html`<meta name="robots" content="${robots}">`}
${path && html`<link rel="canonical" href="${SITE + path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="BERKAH CELL">
<meta property="og:locale" content="id_ID">
<meta property="og:title" content="${judul}">
<meta property="og:description" content="${desk}">
<meta property="og:url" content="${SITE + path}">
<meta property="og:image" content="${SITE}/assets/og-cover.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">`}
<link rel="icon" href="/assets/logo.webp" type="image/webp">
<link rel="preload" href="/assets/fonts/plus-jakarta-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles.css?v=${versi}">
${ld && html`<script type="application/ld+json">${jsonLd({ '@context': 'https://schema.org', '@graph': ld })}</script>`}
</head>
<body>
<svg width="0" height="0" class="sprite" aria-hidden="true" focusable="false">${new Aman(ikonDipakai)}</svg>
<div id="shell">
  <header class="hdr">
    <div class="wrap hdr-in">
      <a class="brandmark" href="/" aria-label="BERKAH CELL, ke beranda">
        <img src="/assets/logo.webp" width="34" height="34" alt="">
        <span class="bm"><b>BERKAH CELL</b><small>Service HP · Batam</small></span>
      </a>
      <a class="btn-help" href="/">Cari harga</a>
    </div>
  </header>
  ${remah && html`<nav class="crumb" aria-label="Navigasi"><div class="wrap"><ol>${remah.map(([nama, href], i) => html`<li>${i < remah.length - 1 ? html`<a href="${href}">${nama}</a>` : html`<span aria-current="page">${nama}</span>`}</li>`)}</ol></div></nav>`}
  <main class="harga-page">${badan}</main>
  <footer class="ftr ftr-mini">
    <div class="wrap">
      <span class="ftr-links svc-links" aria-label="Layanan">${LAYANAN.map(([href, nama]) => html`<a href="${href}"${path === href && html` aria-current="page"`}>${nama}</a> `)}</span>
      <span class="ftr-links legal-links"><a href="/privacy">Kebijakan Privasi</a> <a href="/terms">Syarat Layanan</a></span>
      <span class="fine-print">Harga dapat berubah sewaktu-waktu mengikuti harga sparepart.</span>
    </div>
  </footer>
</div>
</body>
</html>
`.s;
  };
}

/* ================= Potongan isi ================= */
// "Ganti LCD iPhone 11 Rp 300.000 (IPS), estimasi 30 menit, garansi 7 hari."
function kalimatHarga(m) {
  const g = K.mainService(m);
  if (!g) return '';
  const [lo, hi] = K.priceRange(g.variants); const v = g.variants[0];
  const awal = `${g.name} ${m.fullName} `;
  if (g.variants.length > 1) return awal + (lo === hi ? '' : 'mulai ') + `${K.formatRp(lo)}, tersedia ${g.variants.length} pilihan.`;
  const rinci = [v.est && 'estimasi ' + v.est, v.garansiRaw && v.garansi[0].toLowerCase() + v.garansi.slice(1)].filter(Boolean);
  return awal + K.formatRp(lo) + (v.kualitas.kind === 'quality' ? ` (${v.kualitas.text})` : '') + rinci.map((x) => ', ' + x).join('') + '.';
}
function judulTipe(m) {
  const g = K.mainService(m) || m.services[0];
  const satu = m.services.length === 1;
  return { h1: `Harga ${satu ? g.name : 'Service'} ${m.fullName} di Batam`, judul: `Harga ${g.name}${satu ? '' : ' & Service'} ${m.fullName} di Batam` };
}
const kotakToko = () => html`<section class="box store" aria-labelledby="toko">
      <h2 id="toko">Lokasi toko</h2>
      <p class="store-line">${ikon('pin', 18)}<span>${CONFIG.STORE.address}</span></p>
      <p class="store-line">${ikon('clock', 18)}<span>${CONFIG.STORE.hours}</span></p>
      <div class="acts"><a class="btn-sec" href="${CONFIG.STORE.mapsUrl}" target="_blank" rel="noopener">${ikon('pin', 16)}Lihat lokasi di Google Maps</a></div>
    </section>`;
const barisTipe = (m, nama) => html`<li><a class="li" href="/harga/${m.slug}"><span><span class="t">${nama}</span><span class="s">${K.modelSummary(m)}</span></span>${ikon('chev', 20)}</a></li>`;

function halamanTipe(dokumen, katalog, jumlah, m) {
  const path = '/harga/' + m.slug; const { h1, judul } = judulTipe(m); const kalimat = kalimatHarga(m);
  const utama = K.mainService(m); const bukti = utama ? K.countText(m, utama, jumlah) : '';
  const adaJumlah = m.services.some((g) => K.countText(m, g, jumlah));
  const daftar = m.brand.list; const i = daftar.indexOf(m);
  const mulai = Math.max(0, Math.min(i - TETANGGA / 2, daftar.length - TETANGGA - 1));
  const lain = daftar.slice(mulai, mulai + TETANGGA + 1).filter((x) => x !== m);
  const remah = [['Beranda', '/'], ['Harga per tipe', '/harga'], [m.brand.name, '/harga#' + jangkar(m.brand)], [m.name, path]];
  const kartu = m.services.map((g, gi) => {
    const n = K.countText(m, g, jumlah);
    return html`<section class="svc" aria-labelledby="svc-${gi}">
        <div class="svc-head"><span class="ic">${ikon(K.serviceIcon(g.name), 18)}</span><div><h2 id="svc-${gi}">${g.name} ${m.fullName}</h2>${n && html`<p class="svc-count">${ikon('check', 14)}<span>${n}</span></p>`}</div></div>
        ${g.variants.map((v) => html`<a class="var" href="${waHref(K.selectedMessage(m, { service: g, variant: v }))}" target="_blank" rel="noopener">
          <span class="main"><span class="top">${v.kualitas.kind !== 'none' && html`<span class="q${v.kualitas.kind === 'jasa' && ' jasa'}">${v.kualitas.text}</span>`}${v.price.ok ? html`<span class="price">${K.formatRp(v.price.value)}</span>` : html`<span class="price ask">Tanyakan harga</span>`}</span>
          <span class="sub">${v.est && html`<span>${ikon('clock', 15)}Estimasi ${v.est}</span>`}<span>${ikon('shield', 15)}${v.garansi}</span></span></span>
          <span class="tanya">${ikon('wa', 18)}<span class="vh">Tanya lewat WhatsApp</span></span></a>`)}
      </section>`;
  });
  const badan = html`
    <section class="dev"><div class="wrap">
      <p class="eb">Daftar harga BERKAH CELL</p>
      <h1>${h1}</h1>
      <p class="m">${m.services.length} layanan · ${m.optionCount} pilihan harga</p>
      ${kalimat && html`<p class="ringkas">${kalimat}</p>`}
    </div></section>
    <div class="wrap">
      <p class="hint">Ketuk satu layanan untuk menanyakannya lewat WhatsApp.</p>
      <div class="services">${kartu}</div>
      <div class="acts utama">
        <a class="btn-pri" href="${waHref(`Halo BERKAH CELL, saya ingin menanyakan service ${m.fullName}.`)}" target="_blank" rel="noopener">${ikon('wa', 20)}Tanya via WhatsApp</a>
        <a class="btn-ghost" href="${CONFIG.STORE.mapsUrl}" target="_blank" rel="noopener">${ikon('pin', 18)}Lokasi</a>
      </div>
      <section class="box" aria-labelledby="ketentuan"><h2 id="ketentuan">Ketentuan service</h2>
        <ul><li>Harga sudah termasuk jasa pemasangan untuk layanan tersebut.</li><li>Pemeriksaan tidak dikenakan biaya.</li>
        <li>Garansi dan estimasi mengikuti keterangan setiap layanan. Estimasi adalah perkiraan.</li>
        ${adaJumlah && html`<li>Jumlah HP dihitung dari catatan service toko sejak ${CONFIG.COUNT_SINCE}.</li>`}</ul></section>
      ${kotakToko()}
      ${lain.length > 0 && html`<section class="lain" aria-labelledby="lain"><h2 class="sec-title" id="lain">Tipe ${m.brand.name} lain</h2>
        <ul class="list">${lain.map((x) => barisTipe(x, x.fullName))}</ul>
        <a class="link-btn" href="/harga#${jangkar(m.brand)}">Semua tipe ${m.brand.name}${ikon('chev', 16)}</a></section>`}
    </div>`;
  const ld = [{
    '@type': 'Service', name: `Service ${m.fullName} di Batam`, serviceType: m.services.map((g) => g.name), url: SITE + path,
    areaServed: { '@type': 'City', name: 'Batam' }, provider: TOKO_LD,
    offers: m.services.flatMap((g) => g.variants.filter((v) => v.price.ok).map((v) => ({
      '@type': 'Offer', name: `${g.name} ${m.fullName}${K.qualPart(v)}`, price: v.price.value, priceCurrency: 'IDR',
    }))),
  }, remahLd(remah)];
  const desk = [kalimat, bukti && bukti + '.', `BERKAH CELL, ${CONFIG.STORE.address}.`].filter(Boolean).join(' ');
  return dokumen({ judul, desk, path, ld, remah, badan });
}

const jangkar = (b) => b.key.replace(/[^a-z0-9]+/g, '-');
function halamanDaftar(dokumen, katalog) {
  const n = katalog.models.length; const remah = [['Beranda', '/'], ['Harga per tipe', '/harga']];
  const badan = html`
    <section class="dev"><div class="wrap">
      <p class="eb">Daftar harga BERKAH CELL</p>
      <h1>Harga Service HP di Batam per Tipe</h1>
      <p class="m">${n} tipe tercatat</p>
      <form class="searchbox svc-search" action="/" method="get" role="search">
        <label for="q" class="vh">Cari tipe HP</label>
        <input type="search" id="q" name="q" placeholder="Ketik tipe HP, mis. iPhone 11" autocomplete="off" enterkeyhint="search">
        <button type="submit" class="svc-go">Cari</button>
      </form>
    </div></section>
    <div class="wrap">
      <nav class="chips merek" aria-label="Merek">${katalog.brandList.map((b) => html`<a class="chip" href="#${jangkar(b)}">${b.name}</a>`)}</nav>
      ${katalog.brandList.map((b) => html`<section class="lain" aria-labelledby="${jangkar(b)}"><h2 class="sec-title" id="${jangkar(b)}">${b.name}<small>${b.list.length} tipe</small></h2>
        <ul class="list">${b.list.map((m) => barisTipe(m, m.fullName))}</ul></section>`)}
      ${kotakToko()}
    </div>`;
  return dokumen({
    judul: 'Harga Service HP di Batam per Tipe', path: '/harga', remah, badan, ld: [remahLd(remah)],
    desk: `Harga service ${n} tipe HP di BERKAH CELL, ${CONFIG.STORE.address}: ganti LCD, baterai, dan layanan lain. Lihat harga, estimasi, dan garansi per tipe.`,
  });
}
function halamanGagal(dokumen) {
  return dokumen({
    judul: 'Daftar harga belum berhasil dimuat', robots: 'noindex',
    badan: html`<div class="wrap"><div class="state"><h1>Daftar harga belum berhasil dimuat</h1><p>Coba lagi sebentar, atau tanyakan langsung ke BERKAH CELL.</p>
      <div class="acts"><a class="btn-pri" href="/">Buka daftar harga</a><a class="btn-ghost" href="${waHref('Halo BERKAH CELL, saya ingin menanyakan harga service HP.')}" target="_blank" rel="noopener">${ikon('wa', 20)}Tanya lewat WhatsApp</a></div></div>${kotakToko()}</div>`,
  });
}
const petaSitus = (katalog) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['/harga', ...katalog.brandList.flatMap((b) => b.list.map((m) => '/harga/' + m.slug))].map((p) => `  <url><loc>${SITE + p}</loc></url>`).join('\n')}
</urlset>
`;

/* ================= Penangan ================= */
export function buatPenangan({ indexHtml, ambil = (...a) => fetch(...a) }) {
  const dokumen = buatDokumen(indexHtml); const versi = versiDari(indexHtml);
  let siap = null; // katalog yang sudah diolah, dipakai ulang selama Worker yang sama masih hidup

  async function muat() {
    if (siap && Date.now() < siap.sampai) return siap;
    const [harga, jumlah] = await Promise.all([
      ambilTab(ambil, CONFIG.SHEET_CSV_URL, K.isPriceTable),
      ambilTab(ambil, CONFIG.COUNT_CSV_URL, tabelJumlah).catch(() => ({ rows: [], sampai: Date.now() + ULANG_MS })), // tanpa angka ini halaman tetap lengkap
    ]);
    const katalog = K.buildCatalog(harga.rows);
    if (!katalog.models.length) throw new Error('katalog kosong');
    siap = { sampai: Math.min(harga.sampai, jumlah.sampai), katalog, jumlah: K.buildCounts(jumlah.rows) };
    return siap;
  }
  function cariTipe(katalog, ketik) {
    const rapat = K.compact(ketik);
    return katalog.models.find((m) => m.slug === ketik)
      || katalog.models.find((m) => K.compact(m.slug) === rapat || K.deviceKey(m.brand.key + m.key) === K.deviceKey(ketik)) || null;
  }

  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      const daftar = /^\/harga\/?$/.test(url.pathname); const tipe = url.pathname.match(/^\/harga\/([^/]+)\/?$/);
      const peta = url.pathname === '/sitemap-harga.xml';
      if (!daftar && !tipe && !peta) return env.ASSETS.fetch(request);
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      const pindah = (path) => new Response(null, { status: 301, headers: { Location: (url.hostname === 'www.' + HOST ? SITE : url.origin) + path + url.search, 'Cache-Control': 'public, max-age=3600' } });
      const jawab = (isiJawaban, tipeIsi, status = 200, tambahan = {}) => new Response(request.method === 'HEAD' ? null : isiJawaban, {
        status, headers: { 'Content-Type': tipeIsi, 'Cache-Control': UMUR_BROWSER, ...HEADER_AMAN, ...(url.hostname === HOST ? {} : { 'X-Robots-Tag': 'noindex' }), ...tambahan },
      });
      const HTML = 'text/html; charset=utf-8';

      // Halaman yang sudah jadi disimpan sampai datanya perlu diambil lagi, supaya kunjungan berikutnya
      // hampir tanpa hitungan (batas paket gratis Cloudflare 10 ms prosesor per permintaan).
      const cache = globalThis.caches && globalThis.caches.default;
      const kunciJadi = cache && request.method === 'GET' && url.hostname === HOST && !peta ? `${SITE}/__halaman/${versi}${url.pathname}` : null;
      const jadi = kunciJadi && await cache.match(kunciJadi);
      if (jadi) { const r = new Response(jadi.body, jadi); r.headers.set('Cache-Control', UMUR_BROWSER); return r; }

      let data;
      // 503 memberi tahu Google untuk kembali nanti; halaman tidak dihapus dari hasil pencarian.
      try { data = await muat(); } catch (e) { return jawab(halamanGagal(dokumen), HTML, 503, { 'Retry-After': '300', 'Cache-Control': 'no-store' }); }
      if (peta) return jawab(petaSitus(data.katalog), 'application/xml; charset=utf-8');
      let resmi = '/harga'; let m = null;
      if (tipe) {
        let ketik = '';
        try { ketik = decodeURIComponent(tipe[1]).toLowerCase(); } catch (e) { /* alamat rusak */ }
        m = K.compact(ketik) ? cariTipe(data.katalog, ketik) : null;
        if (!m) return env.ASSETS.fetch(request); // 404.html dengan status 404
        resmi = '/harga/' + m.slug;
      }
      if (url.pathname !== resmi || url.hostname === 'www.' + HOST) return pindah(resmi);
      const jawaban = jawab(m ? halamanTipe(dokumen, data.katalog, data.jumlah, m) : halamanDaftar(dokumen, data.katalog), HTML);
      if (kunciJadi) {
        const simpan = new Response(jawaban.clone().body, jawaban);
        simpan.headers.set('Cache-Control', 'max-age=' + Math.max(1, Math.floor((data.sampai - Date.now()) / 1000)));
        await cache.put(kunciJadi, simpan);
      }
      return jawaban;
    },
  };
}
