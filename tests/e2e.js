/* Uji penerimaan A01–A21 untuk preview v3.
 * Menjalankan site-live/ di server lokal, data Google Sheets diganti fixture
 * lewat route interception (tanpa jaringan). Semua pengujian adalah EMULASI
 * Chromium (Playwright); bukan perangkat Android/iPhone sungguhan.
 *
 * Jalankan:  node tests/e2e.js            (butuh paket playwright)
 * Hasil:     tests/hasil/hasil.json + tangkapan layar di tests/hasil/
 */
'use strict';
const fs = require('fs');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const { start, buatWorker } = require('./server');

const OUT = path.join(__dirname, 'hasil');
fs.mkdirSync(OUT, { recursive: true });
const FIX = path.join(__dirname, 'fixtures');
const CSV = fs.readFileSync(path.join(FIX, 'price_list_publik_2026-10-06.csv'), 'utf8');
const HEADER = '"Brand","Model","Layanan","Kualitas","Harga_Jual","Estimasi_Waktu","Garansi"\n';
const BAD = HEADER + [
  '"iphone","<img src=x onerror=window.__xss=1>","Ganti LCD","Incel","Rp0","30 menit","7 hari"',
  '"samsung","A99 ""Kutip"" \'x\'","Ganti <b>LCD</b>","OLED","250rb","",""',
  '"oppo","Reno Super Panjang Sekali Edisi Ultra Pro Max 5G Plus Limited","Ganti LCD","Incel","","30 menit",""',
  '"oppo","Reno Super Panjang Sekali Edisi Ultra Pro Max 5G Plus Limited","Ganti Batrai","Premium","Rp250.000","1 jam","1 bulan"',
  '"oppo","Reno Super Panjang Sekali Edisi Ultra Pro Max 5G Plus Limited","Connector Cas","Premium","Rp80.000","30 menit","7 hari"',
  '"oppo","Reno Super Panjang Sekali Edisi Ultra Pro Max 5G Plus Limited","Ganti Kamera Belakang","Premium","Rp350.000","60 menit","7 hari"',
  '"vivo","Y1","Ganti LCD","","Rp 1.500.000","30 menit","Tidak Ada"',
  '"vivo","Y1","Ganti LCD","","Rp 1.500.000","30 menit","Tidak Ada"',
  '"vivo","Y1","Ganti LCD","","Rp 1.600.000","30 menit","Tidak Ada"',
  '"vivo","Y2","Ganti LCD","Incel","Rp300,000","30 menit","7 hari"',
  '"vivo","Y3","Ganti LCD","Incel","-50000","30 menit","7 hari"',
].join('\n') + '\n';
const EMPTY = HEADER;
const COUNT_GID = 'gid=260526'; // tab Jumlah_Service
const COUNT_HEAD = '"Tipe","Layanan","Jumlah"\n';
// Sheet untuk halaman /harga di server uji: data yang sama dengan browser, ditambah angka service.
const COUNT_UJI = COUNT_HEAD + '"iphone 11","ganti lcd","51"\n"iphone 11","anti gores","2"\n';
const sheetUji = async (u) => new Response(u.includes(COUNT_GID) ? COUNT_UJI : CSV);
const LOGIN_HTML = '<!DOCTYPE html><html><body>Sign in - Google Accounts</body></html>';

const results = {};
function rec(id, status, note) {
  const r = results[id] || (results[id] = { status: 'LULUS', notes: [] });
  if (status === 'GAGAL') r.status = 'GAGAL';
  else if (status !== 'LULUS' && r.status === 'LULUS') r.status = status;
  r.notes.push((status === 'LULUS' ? '✓ ' : status === 'GAGAL' ? '✗ ' : '• ') + note);
}
function expect(id, cond, note, detail) { rec(id, cond ? 'LULUS' : 'GAGAL', note + (cond || detail === undefined ? '' : ' — ' + JSON.stringify(detail))); return cond; }

let base; let browser;
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 390, height: 844 }, deviceScaleFactor: opts.dpr || 1, hasTouch: !!opts.touch, isMobile: !!opts.mobile, userAgent: opts.ua, timezoneId: opts.tz });
  const page = await ctx.newPage();
  page.__errors = []; page.__requests = [];
  page.on('pageerror', (e) => page.__errors.push(e.message));
  page.on('request', (r) => page.__requests.push(r.url()));
  let n = 0;
  await ctx.route('https://docs.google.com/**', (route) => {
    if (route.request().url().includes(COUNT_GID)) return route.fulfill({ status: 200, contentType: 'text/csv', headers: { 'access-control-allow-origin': '*' }, body: COUNT_HEAD });
    n++;
    const mode = typeof opts.data === 'function' ? opts.data(n) : (opts.data || 'ok');
    if (mode === 'abort') return route.abort('failed');
    if (mode === 'html') return route.fulfill({ status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: LOGIN_HTML });
    const body = mode === 'bad' ? BAD : mode === 'empty' ? EMPTY : CSV;
    return route.fulfill({ status: 200, contentType: 'text/csv', headers: { 'access-control-allow-origin': '*' }, body });
  });
  await ctx.route('https://wa.me/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>wa</p>' }));
  return page;
}
const ready = (p) => p.waitForFunction(() => !document.querySelector('[aria-busy="true"]'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function shot(page, name, full) { await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: !!full }); }
const decodeWa = (href) => { const u = new URL(href); return { host: u.host, path: u.pathname, text: u.searchParams.get('text') }; };

async function run() {
  const srv = await start(0, { sheet: sheetUji }); base = srv.url;
  browser = await chromium.launch();
  try {
    // Tiap uji memakai konteks browser sendiri, jadi aman berjalan bersamaan (SERIAL=1 untuk satu per satu).
    const queue = [testCatalog, testSearch, testDetailData, testBadData, testStates, testWhatsApp, testLayout, testMobileEmulation, testKeyboard, testBackBrand, testBackSearch, testDirectEntry, testSticky, testGanti, testNotFound, testPanel, testNetwork, testShare, testMeta, testStore, testDomain, testPolish, testSeo, testTracking, testCounts, testOwnerFix, testSameModel, testSearchTalk, testStability, testPricePages, testPriceWorker];
    const worker = async () => { while (queue.length) await queue.shift()(); };
    await Promise.all(Array.from({ length: process.env.SERIAL ? 1 : 3 }, worker));
  } finally {
    await browser.close(); srv.srv.close();
  }
  rec('A11', 'LULUS', 'Pemilik melaporkan preview v3 dan tombol Maps berjalan baik di HP (6 Okt 2026), lalu menyetujui rilis.');
  rec('A12', 'LULUS', 'Rilis 8 Okt 2026 (fa2ae79) di berkahcellbatam.com: website, www → apex, halaman 404, kartu WhatsApp, dan tombol Maps aman di HP dan PC (laporan pemilik). Riwayat: workers.dev dari rilis 6 Okt diblokir sebagian ISP, karena itu pindah ke domain sendiri.');
  fs.writeFileSync(path.join(OUT, 'hasil.json'), JSON.stringify(results, null, 2));
  const ids = Object.keys(results).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  for (const id of ids) {
    console.log(`${id}: ${results[id].status}`);
    for (const n of results[id].notes) console.log('    ' + n);
  }
  process.exitCode = ids.some((id) => results[id].status === 'GAGAL') ? 1 : 0;
}

/* ---------- A01 ---------- */
async function testCatalog() {
  const p = await newPage(); await p.goto(base); await ready(p);
  const tiles = await p.$$eval('.tile', (e) => e.map((x) => x.querySelector('b').textContent + '|' + x.querySelector('span').textContent));
  const expected = ['Infinix|4 tipe', 'iPhone|18 tipe', 'Itel|3 tipe', 'Oppo|24 tipe', 'Poco|3 tipe', 'Realme|6 tipe', 'Redmi|13 tipe', 'Samsung|20 tipe', 'Vivo|15 tipe', 'Xiaomi|4 tipe'];
  expect('A01', JSON.stringify(tiles) === JSON.stringify(expected), 'Grid merek dan jumlah tipe sesuai data (Xiomi → Xiaomi, Redmi & Poco terpisah)', tiles);
  expect('A01', (await p.textContent('.sec-title small')).includes('110 tipe'), 'Total 110 tipe tercatat setelah penyeragaman huruf model dan penggabungan Xiaomi Redmi Note 9');
  const vis = await p.evaluate(() => ({ clear: getComputedStyle(document.querySelector('.clear')).display, bullet: getComputedStyle(document.querySelector('.grid-brands')).listStyleType }));
  expect('A01', vis.clear === 'none' && vis.bullet === 'none', 'Tombol × tersembunyi saat pencarian kosong; grid tanpa bullet', vis);
  for (const [brand, count] of [['iPhone', 18], ['Vivo', 15], ['Xiaomi', 4]]) {
    await p.click(`.tile:has(b:text-is("${brand}"))`); await p.waitForSelector('.list');
    const n = await p.$$eval('.list li', (e) => e.length);
    expect('A01', n === count, `Daftar tipe ${brand} berisi ${count} tipe`, n);
    await p.goBack(); await p.waitForSelector('.tile');
  }
  // Urutan iPhone sesuai generasi: X–XS Max di antara 8 Plus dan 11 (pemilik 8 Okt 2026)
  const IPHONE_ORDER = ['6S Plus', '7', '7 plus', '8', '8 Plus', 'X', 'XR', 'XS', 'XS Max', '11', '11 Pro', '11 Pro Max', '12', '12 Pro', '12 Pro Max', '13', '13 Pro', '15 Plus'];
  await p.click('.tile:has(b:text-is("iPhone"))'); await p.waitForSelector('.list');
  const ip = await p.$$eval('.list .t', (e) => e.map((x) => x.firstChild.textContent));
  expect('A01', JSON.stringify(ip) === JSON.stringify(IPHONE_ORDER), 'Daftar tipe iPhone berurutan: … 8 Plus, X, XR, XS, XS Max, 11 …', ip);
  await p.goBack(); await p.waitForSelector('.tile');
  await p.fill('#q', 'iphone'); await sleep(80);
  const ips = await p.$$eval('.list .t', (e) => e.map((x) => x.firstChild.textContent));
  expect('A01', JSON.stringify(ips) === JSON.stringify(IPHONE_ORDER.map((n) => 'iPhone ' + n)), 'Hasil pencarian "iphone" memakai urutan yang sama', ips);
  await p.fill('#q', ''); await sleep(50);
  await p.click('.tile:has(b:text-is("Xiaomi"))'); await p.waitForSelector('.list');
  const xi = await p.$$eval('.list .t', (e) => e.map((x) => x.textContent));
  expect('A01', xi.includes('9A'), 'Model dari merek "xiomi" tampil di bawah Xiaomi', xi);
  await p.context().close();
}

/* ---------- A02 ---------- */
async function testSearch() {
  const p = await newPage(); await p.goto(base); await ready(p);
  const names = async () => p.$$eval('.list .t', (e) => e.map((x) => x.firstChild.textContent));
  for (const q of ['iPhone 11', '  IPHONE 11  ', 'iphone 11']) {
    await p.fill('#q', q); await sleep(50);
    const n = await names();
    expect('A02', n[0] === 'iPhone 11' && n.includes('iPhone 11 Pro') && n.includes('iPhone 11 Pro Max'), `"${q}" menemukan iPhone 11 di urutan pertama`, n);
  }
  await p.fill('#q', '11'); await sleep(50);
  const n11 = await names();
  expect('A02', n11.includes('iPhone 11') && n11.some((x) => x.startsWith('Redmi Note 11')), 'Angka pendek "11" menghasilkan beberapa merek dengan nama merek + model', n11);
  await p.fill('#q', 'xiomi'); await sleep(50);
  expect('A02', (await names()).includes('Xiaomi 9A'), 'Alias lama "xiomi" tetap menemukan Xiaomi 9A (F10)');
  await p.fill('#q', 'y15s'); await sleep(50);
  expect('A02', JSON.stringify(await names()) === JSON.stringify(['Vivo Y15S']), 'Y15s/Y15S tampil sebagai satu tipe', await names());
  // Ketikan tanpa spasi atau dengan spasi berbeda (permintaan pemilik 8 Okt 2026)
  for (const [q, first] of [['vivoy91', 'Vivo Y91'], ['VivoY91', 'Vivo Y91'], ['y 91', 'Vivo Y91'], ['iphone11promax', 'iPhone 11 Pro Max'], ['oppoa77s', 'Oppo A77S'], ['samsunga10', 'Samsung A10']]) {
    await p.fill('#q', q); await sleep(50);
    const n = await names();
    expect('A02', n[0] === first, `"${q}" menemukan ${first} di urutan pertama`, n);
  }
  await p.fill('#q', 'redminote9'); await sleep(50);
  const rn9 = await names();
  expect('A02', rn9[0] === 'Redmi Note 9' && !rn9.some((x) => x.startsWith('Xiaomi')), '"redminote9" menemukan Redmi Note 9 di urutan teratas, satu tipe saja', rn9);
  // Alias "galaxy" untuk Samsung (permintaan pemilik 8 Okt 2026); nama tampilan tetap "Samsung A10"
  for (const q of ['galaxy a10', 'samsung galaxy a10', 'Galaxy A10', 'galaxya10']) {
    await p.fill('#q', q); await sleep(50);
    const n = await names();
    expect('A02', n[0] === 'Samsung A10' && !n.some((x) => /galaxy/i.test(x)), `"${q}" menemukan Samsung A10 di urutan pertama, tampil sebagai "Samsung A10"`, n);
  }
  await p.fill('#q', 'galaxy'); await sleep(50);
  const gx = await names();
  expect('A02', gx.length === 20 && gx.every((x) => x.startsWith('Samsung ')), '"galaxy" saja memunculkan 20 tipe Samsung, tanpa merek lain', gx);
  // Cari lewat nama layanan bila tidak ada nama tipe yang cocok (8 Okt 2026)
  const rows = async () => p.$$eval('.list .li', (e) => e.map((x) => x.querySelector('.t').firstChild.textContent + ' | ' + x.querySelector('.s').textContent));
  for (const q of ['bypass', 'icloud', 'iCloud', 'iphone bypass', 'bypass iphone']) {
    await p.fill('#q', q); await sleep(50);
    const r = await rows();
    expect('A02', JSON.stringify(r) === JSON.stringify(['iPhone 7 plus | Bypass · Rp 60.000', 'iPhone 8 | Bypass · Rp 100.000']) && (await p.textContent('#q-status')) === '2 tipe dengan layanan Bypass',
      `"${q}" menampilkan tipe yang punya layanan Bypass beserta harganya`, r);
  }
  await p.fill('#q', 'lcd y91'); await sleep(50);
  expect('A02', JSON.stringify(await rows()) === JSON.stringify(['Vivo Y91 | Ganti LCD · Rp 230.000']), '"lcd y91" menampilkan harga Ganti LCD Vivo Y91', await rows());
  for (const q of ['baterai', 'bate']) {
    await p.fill('#q', q); await sleep(50);
    const r = await rows();
    expect('A02', r.length === 25 && r.every((x) => / \| Ganti Baterai · /.test(x)), `"${q}" menemukan layanan yang di Sheet tertulis "Ganti Batrai", tampil sebagai "Ganti Baterai"`, r.slice(0, 3));
  }
  await p.fill('#q', 'zzz'); await sleep(50);
  expect('A02', (await p.$('.list')) === null, 'Kata yang tidak cocok dengan tipe maupun layanan tetap "belum tercantum"');
  await p.fill('#q', 'e1'); await sleep(50);
  const e1 = await names();
  expect('A02', !e1.includes('iPhone 13') && !e1.includes('Realme 10'), 'Bentuk rapat hanya cocok dari awal kata: "e1" tidak memunculkan iPhone 13 atau Realme 10', e1);
  await p.fill('#q', ''); await sleep(50);
  expect('A02', (await p.$$('.tile')).length === 10, 'Pencarian kosong kembali ke grid merek');
  await p.click('.tile:has(b:text-is("Vivo"))'); await p.waitForSelector('#f');
  await p.fill('#f', 'vivoy91'); await sleep(50);
  expect('A02', JSON.stringify(await p.$$eval('.list .t', (e) => e.map((x) => x.firstChild.textContent))) === JSON.stringify(['Y91']), 'Saringan di halaman merek juga menerima "vivoy91"');
  await p.goBack(); await p.waitForSelector('.tile');
  await p.click('.tile:has(b:text-is("iPhone"))'); await p.waitForSelector('#f');
  await p.fill('#f', 'bypass'); await sleep(50);
  const bf = await p.$$eval('.list .li', (e) => e.map((x) => x.innerText.replace(/\n/g, ' | ')));
  expect('A02', bf.length === 2 && bf[0].startsWith('7 plus | Bypass') && bf[1].startsWith('8 | Bypass'), 'Saringan di halaman iPhone menerima nama layanan "bypass"', bf);
  await p.goBack(); await p.waitForSelector('.tile');
  await p.click('.tile:has(b:text-is("Samsung"))'); await p.waitForSelector('#f');
  await p.fill('#f', 'galaxy a10'); await sleep(50);
  const sf = await p.$$eval('.list .t', (e) => e.map((x) => x.firstChild.textContent));
  expect('A02', sf[0] === 'A10', 'Saringan di halaman Samsung menerima "galaxy a10"', sf);
  await p.goBack(); await p.waitForSelector('.tile');
  const t0 = Date.now(); await p.fill('#q', 'samsung a'); await p.waitForSelector('.list .t'); const dt = Date.now() - t0;
  expect('A02', dt < 300, `Hasil pencarian muncul dalam ${dt} ms (target < 300 ms, emulasi desktop)`);
  await p.context().close();
}

/* ---------- A03, A04 ---------- */
async function testDetailData() {
  const p = await newPage(); await p.goto(base + '?merek=iphone&tipe=11'); await ready(p);
  const rows = await p.$$eval('.svc', (secs) => secs.map((s) => ({ svc: s.querySelector('h2').textContent, vars: [...s.querySelectorAll('.var')].map((v) => v.innerText.replace(/\s+/g, ' ').trim()) })));
  const all = rows.flatMap((r) => r.vars);
  expect('A03', all.length === 7, 'iPhone 11 menampilkan 7 pilihan harga (6 layanan)', rows);
  expect('A03', rows.find((r) => r.svc === 'Anti Gores').vars.length === 2, 'Anti Gores: dua varian (Spy, Bening) tidak digabung');
  expect('A03', !all.some((t) => t.includes('Rp 230.000') || t.includes('Rp 680.000')), 'Tidak ada harga dari tipe lain');
  const lcd = rows.find((r) => r.svc === 'Ganti LCD').vars[0];
  expect('A04', /Incel/.test(lcd) && /Rp 300\.000/.test(lcd) && /Estimasi 30 menit/.test(lcd) && /Garansi 7 hari/.test(lcd), 'Ganti LCD: Incel, Rp 300.000, 30 menit, 7 hari sesuai sumber', lcd);
  const spy = rows.find((r) => r.svc === 'Anti Gores').vars[0];
  expect('A04', /Tanpa garansi/.test(spy), 'Garansi "Tidak Ada" → "Tanpa garansi"', spy);
  await p.goto(base + '?merek=samsung&tipe=a50s'); await ready(p);
  const a50 = await p.$$eval('.var', (e) => e.map((x) => x.innerText.replace(/\s+/g, ' ')));
  expect('A03', a50.length === 2 && /Incel/.test(a50[0]) && /OLED/.test(a50[1]), 'Samsung A50S: Incel dan OLED tampil sebagai dua pilihan', a50);
  await p.goto(base + '?merek=iphone&tipe=7'); await ready(p);
  const i7 = await p.$$eval('.var', (e) => e.map((x) => x.innerText.replace(/\s+/g, ' ')));
  const kunci = i7.find((t) => /Rp 50\.000/.test(t));
  expect('A04', kunci && /Jasa service/.test(kunci) && /Tanpa garansi/.test(kunci), 'Kualitas "Jasa" tampil sebagai label "Jasa service", bukan harga atau gratis', i7);
  await p.goto(base + '?merek=iphone&tipe=8+plus'); await ready(p);
  const p8 = await p.$$eval('.var', (e) => e.map((x) => ({ t: x.innerText.replace(/\s+/g, ' '), q: x.querySelector('.q') ? x.querySelector('.q').textContent : null })));
  const bk = p8.find((x) => /Rp 150\.000/.test(x.t) && x.q === null);
  expect('A04', !!bk, 'Kualitas "Tidak Ada" tidak tampil sebagai label kualitas', p8);
  await p.context().close();
}

/* ---------- A05 + keamanan ---------- */
async function testBadData() {
  const p = await newPage({ data: 'bad' }); await p.goto(base); await ready(p);
  await p.click('.tile:has(b:text-is("iPhone"))'); await p.waitForSelector('.list');
  const t = await p.textContent('.list');
  expect('KEAMANAN', t.includes('<img src=x onerror=window.__xss=1>'), 'Nama model berisi HTML tampil sebagai teks');
  expect('KEAMANAN', (await p.$$('main img[src="x"]')).length === 0 && !(await p.evaluate(() => window.__xss)), 'Tidak ada elemen atau skrip dari data yang dijalankan');
  await p.click('.list a'); await p.waitForSelector('.var');
  expect('A05', (await p.textContent('.var .price')) === 'Tanyakan harga', '"Rp0" tidak ditampilkan sebagai Rp 0 atau gratis');
  await p.goto(base + '?merek=samsung&tipe=' + encodeURIComponent('a99 "kutip" \'x\'')); await ready(p);
  expect('KEAMANAN', (await p.textContent('.svc h2')).includes('Ganti <b>LCD</b>') && (await p.$$('.svc h2 b')).length === 0, 'Nama layanan berisi tag tampil sebagai teks');
  expect('A05', (await p.textContent('.var .price')) === 'Tanyakan harga', '"250rb" (format tidak dikenal) → "Tanyakan harga"');
  expect('A05', (await p.textContent('.var .sub')).includes('Garansi: tanyakan ke toko'), 'Garansi kosong tidak dianggap "Tidak Ada"');
  await p.goto(base + '?merek=vivo&tipe=y1'); await ready(p);
  const y1 = await p.$$eval('.price', (e) => e.map((x) => x.textContent));
  expect('A05', JSON.stringify(y1) === JSON.stringify(['Rp 1.500.000', 'Rp 1.600.000']), 'Baris identik tampil sekali; harga berbeda tidak ditimpa', y1);
  await p.goto(base + '?merek=vivo&tipe=y2'); await ready(p);
  expect('A05', (await p.textContent('.price')) === 'Rp 300.000', 'Pemisah ribuan koma "Rp300,000" tidak mengubah nilai');
  await p.goto(base + '?merek=vivo&tipe=y3'); await ready(p);
  expect('A05', (await p.textContent('.price')) === 'Tanyakan harga', 'Harga negatif → "Tanyakan harga"');
  const body = await p.textContent('body');
  expect('A05', !/Rp 0\b|gratis/i.test(body), 'Tidak ada "Rp 0" atau kata gratis');
  expect('KEAMANAN', p.__errors.length === 0, 'Tidak ada error JavaScript', p.__errors);
  await p.context().close();
}

/* ---------- A06, A21 ---------- */
async function testStates() {
  for (const mode of ['abort', 'html']) {
    const p = await newPage({ data: mode }); await p.goto(base + '?merek=iphone&tipe=11'); await p.waitForSelector('#retry');
    const t = await p.textContent('main');
    expect('A06', t.includes('Daftar harga belum berhasil dimuat') && t.includes('Coba lagi atau hubungi BERKAH CELL.'), `Respons ${mode === 'abort' ? 'koneksi gagal' : 'rusak (halaman login)'} → pesan gagal yang jujur`);
    expect('A06', !/Rp\s?\d/.test(t) && !t.includes('belum tercantum'), 'Tidak ada harga contoh; gagal tidak disebut "belum tercantum"');
    expect('A06', await p.isDisabled('#q'), 'Pencarian dinonaktifkan selama data gagal');
    if (mode === 'abort') await shot(p, 'gagal-memuat-390');
    await p.context().close();
  }
  const pe = await newPage({ data: 'empty' }); await pe.goto(base); await pe.waitForSelector('main .state');
  const te = await pe.textContent('main');
  expect('A21', te.includes('Daftar harga belum tersedia') && !te.includes('belum berhasil dimuat'), 'Katalog sah tapi kosong → "belum tersedia", bukan gangguan koneksi');
  await shot(pe, 'katalog-kosong-390'); await pe.context().close();
  const pn = await newPage(); await pn.goto(base + '?q=zzzz'); await ready(pn);
  const tn = await pn.textContent('main');
  expect('A21', tn.includes('belum tercantum') && !tn.includes('belum berhasil dimuat'), 'Hasil kosong dibedakan dari kegagalan');
  await pn.context().close();
  const pr = await newPage({ data: (n) => (n === 1 ? 'abort' : 'ok') }); await pr.goto(base); await pr.waitForSelector('#retry');
  // Tunggu kartu merek asli (a.tile), bukan kerangka memuat (div.tile.skel) yang tampil sesaat setelah klik.
  await pr.click('#retry'); await pr.waitForSelector('a.tile');
  const rt = { tiles: (await pr.$$('a.tile')).length, gagal: (await pr.textContent('main')).includes('belum berhasil'), url: pr.url() };
  expect('A21', rt.tiles === 10 && !rt.gagal, '"Coba lagi" memuat ulang dan menampilkan katalog asli', rt);
  expect('A06', (await pr.$$('.tile')).length === 10, 'Pemulihan setelah gagal tanpa harga contoh');
  await pr.context().close();
}

/* ---------- A07 ---------- */
async function testWhatsApp() {
  const p = await newPage(); await p.goto(base + '?merek=iphone&tipe=11'); await ready(p);
  await p.click('.var >> nth=0');
  const a = decodeWa(await p.getAttribute('.cta a.btn-pri', 'href'));
  expect('A07', a.host === 'wa.me' && a.path === '/6289625050525', 'Tautan ke wa.me/6289625050525', a);
  expect('A07', a.text === 'Halo BERKAH CELL, saya ingin menanyakan service iPhone 11: Ganti LCD (Incel). Harga di website Rp300.000.', 'Layanan terpilih → pesan berisi tipe, layanan, kualitas, harga', a.text);
  const c = decodeWa(await p.getAttribute('a.link-btn[href*="wa.me"]', 'href'));
  expect('A07', c.path === '/6289625050525' && c.text.includes('mengonfirmasi harga service iPhone 11') && c.text.includes('Ganti LCD (Incel)'), 'Konfirmasi ke owner memakai nomor yang sama dengan isi sesuai tujuan', c.text);
  const all = await p.$$eval('a[href*="wa.me"]', (e) => e.map((x) => new URL(x.href).pathname));
  expect('A07', all.length > 0 && all.every((x) => x === '/6289625050525'), 'Semua tautan WhatsApp menuju satu nomor toko', all);
  await p.goto(base + '?merek=iphone&tipe=8'); await ready(p);
  await p.click('.var:has-text("Jasa service")');
  const j = decodeWa(await p.getAttribute('.cta a.btn-pri', 'href'));
  expect('A07', j.text === 'Halo BERKAH CELL, saya ingin menanyakan service iPhone 8: Bypass (jasa service). Harga di website Rp100.000.', 'Baris "Jasa" → pesan tanpa menyebut kualitas komponen', j.text);
  expect('A07', p.__requests.every((u) => !u.startsWith('https://wa.me')), 'Tidak ada pesan yang terkirim otomatis (WhatsApp tidak dibuka tanpa ketukan)');
  await p.context().close();
}

/* ---------- A08 ---------- */
async function testLayout() {
  const sizes = [[360, 740], [390, 844], [768, 1024], [1440, 900]];
  for (const [w, hgt] of sizes) {
    for (const [name, url] of [['beranda', ''], ['detail', '?merek=iphone&tipe=11'], ['tipe', '?merek=oppo']]) {
      const p = await newPage({ viewport: { width: w, height: hgt } }); await p.goto(base + url); await ready(p);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect('A08', over <= 0, `${name} ${w}px: tanpa gulir ke samping`, over);
      await shot(p, `${name}-${w}`);
      if (name === 'detail') {
        await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(150);
        const m = await p.evaluate(() => {
          const cta = document.querySelector('.cta').getBoundingClientRect();
          const last = [...document.querySelectorAll('main .box')].pop().getBoundingClientRect();
          return { lastBottom: Math.round(last.bottom), ctaTop: Math.round(cta.top) };
        });
        expect('A08', m.lastBottom <= m.ctaTop, `detail ${w}px: tombol bawah tidak menutupi konten terakhir`, m);
        await shot(p, `detail-${w}-bawah`);
      }
      await p.context().close();
    }
  }
  // Layar pendek dan simulasi keyboard terbuka (viewport diperkecil seperti resizes-content).
  const ps = await newPage({ viewport: { width: 360, height: 640 } }); await ps.goto(base); await ready(ps);
  const sb = await ps.$eval('.searchbox', (e) => e.getBoundingClientRect().bottom);
  expect('A08', sb <= 640, 'Layar pendek 360×640: kotak pencarian terlihat tanpa menggulir', sb);
  await shot(ps, 'beranda-360x640'); await ps.context().close();
  const pk = await newPage({ viewport: { width: 360, height: 360 } }); await pk.goto(base); await ready(pk);
  await pk.fill('#q', 'iphone'); await sleep(50);
  const k = await pk.evaluate(() => ({ input: document.querySelector('#q').getBoundingClientRect().bottom, first: document.querySelector('.list li').getBoundingClientRect().bottom }));
  expect('A08', k.input <= 360 && k.first <= 360, 'Simulasi keyboard terbuka (tinggi 360): kotak pencarian dan hasil pertama tetap terlihat', k);
  await shot(pk, 'pencarian-keyboard-360x360'); await pk.context().close();
  const pp = await newPage({ viewport: { width: 360, height: 360 } }); await pp.goto(base + '?merek=iphone&tipe=11'); await ready(pp);
  await pp.click('.cta button'); await pp.waitForSelector('.sheet');
  await pp.focus('#panel-ket'); await sleep(450);
  const kp = await pp.evaluate(() => { const r = document.querySelector('#panel-ket').getBoundingClientRect(); const s = document.querySelector('.sheet'); return { top: r.top, bottom: r.bottom, sheetScrollable: s.scrollHeight > s.clientHeight }; });
  expect('A08', kp.top >= 0 && kp.bottom <= 360 && kp.sheetScrollable, 'Panel dengan keyboard (tinggi 360): isian keterangan terlihat dan panel bisa digulir', kp);
  await shot(pp, 'panel-keyboard-360x360'); await pp.context().close();
}

/* ---------- A08: emulasi perangkat seluler ---------- */
async function testMobileEmulation() {
  let devices;
  try { ({ devices } = require('playwright')); } catch (e) { ({ devices } = require('/opt/node22/lib/node_modules/playwright')); }
  for (const name of ['Pixel 7', 'iPhone 13']) {
    const d = devices[name];
    const p = await newPage({ viewport: d.viewport, dpr: d.deviceScaleFactor, touch: d.hasTouch, mobile: d.isMobile, ua: d.userAgent });
    await p.goto('about:blank'); await p.goto(base); await ready(p);
    await p.tap('.tile:has(b:text-is("Samsung"))'); await p.waitForSelector('.list');
    await p.tap('.list a:has-text("A50S")'); await p.waitForSelector('.dev h1');
    const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await p.tap('.var >> nth=1');
    const href = await p.getAttribute('.cta a.btn-pri', 'href');
    await p.goBack(); await p.waitForSelector('.list');
    expect('A08', over <= 0 && decodeWa(href).text.includes('Samsung A50S: Ganti LCD (OLED)') && p.url().endsWith('?merek=samsung'), `Emulasi ${name} (Chromium, sentuh): alur ketuk merek → tipe → harga → Back berjalan`, { over });
    await shot(p, 'emulasi-' + name.replace(/\s+/g, '-').toLowerCase());
    await p.context().close();
  }
  rec('A08', 'LULUS', 'Catatan: emulasi Chromium (ukuran, sentuh, user agent). Bukan Android/iPhone sungguhan; Safari/WebKit belum diuji.');
}

/* ---------- A09 ---------- */
async function testKeyboard() {
  const p = await newPage(); await p.goto(base); await ready(p);
  const seq = [];
  for (let i = 0; i < 6; i++) { await p.keyboard.press('Tab'); seq.push(await p.evaluate(() => { const e = document.activeElement; return (e.getAttribute('aria-label') || e.id || e.textContent || '').trim().slice(0, 24); })); }
  expect('A09', seq.includes('q') && seq.some((s) => s.startsWith('Infinix')), 'Tab mencapai kotak pencarian lalu kartu merek', seq);
  const outline = await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  expect('A09', outline !== 'none', 'Fokus keyboard terlihat (outline)', outline);
  await p.focus('.tile:has(b:text-is("iPhone"))'); await p.keyboard.press('Enter'); await p.waitForSelector('.list');
  expect('A09', p.url().includes('merek=iphone'), 'Enter pada kartu merek membuka daftar tipe');
  const focusH1 = await p.evaluate(() => document.activeElement.tagName);
  expect('A09', focusH1 === 'H1', 'Setelah pindah layar, fokus berada di judul halaman', focusH1);
  expect('A09', (await p.getAttribute('#f', 'id')) === 'f' && (await p.$('label[for="f"]')) !== null, 'Kotak cari tipe punya label untuk alat bantu');
  for (const url of ['', '?merek=iphone', '?merek=iphone&tipe=11']) {
    await p.goto(base + url); await ready(p);
    const small = await p.evaluate(() => [...document.querySelectorAll('header a, main a, main button, #fixed-layer a, #fixed-layer button')]
      .filter((e) => e.offsetParent !== null && !e.closest('.sprite'))
      .map((e) => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; })
      .filter((x) => x.h < 44 || x.w < 44));
    expect('A09', small.length === 0, `Area sentuh ≥ 44 px (${url || 'beranda'})`, small);
  }
  const contrast = await p.evaluate(() => {
    const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g).map(Number); const v = m.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const bgOf = (e) => { while (e) { const c = getComputedStyle(e).backgroundColor; if (c && !c.endsWith(', 0)') && c !== 'transparent') return c; e = e.parentElement; } return 'rgb(255,255,255)'; };
    const out = [];
    for (const sel of ['.hint', '.sub span', '.dev .m', '.q', '.price', '.crumb a', '.svc h2', '.box p', '.box li', '.ftr', '.ftr .ver', '.dev .eb']) {
      const e = document.querySelector(sel); if (!e) continue;
      const a = lum(getComputedStyle(e).color); const b = lum(bgOf(e));
      out.push({ sel, ratio: Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100 });
    }
    return out;
  });
  const low = contrast.filter((c) => c.ratio < 4.5);
  expect('A09', low.length === 0, 'Kontras teks ≥ 4,5:1 pada elemen detail yang diperiksa', low.length ? low : contrast);
  await p.context().close();
}

/* ---------- A13 ---------- */
async function testBackBrand() {
  const p = await newPage({ viewport: { width: 390, height: 640 } });
  await p.goto('about:blank'); await p.goto(base); await ready(p);
  await p.evaluate(() => window.scrollTo(0, 200)); await sleep(250);
  await p.click('.tile:has(b:text-is("Oppo"))'); await p.waitForSelector('.list');
  // Gulir sampai tautan A77S terlihat, lalu catat posisi tepat sebelum klik (klik tidak menggulir lagi).
  await p.evaluate(() => [...document.querySelectorAll('.list a')].find((a) => a.textContent.includes('A77S')).scrollIntoView({ block: 'center' })); await sleep(250);
  const y1 = await p.evaluate(() => window.scrollY);
  expect('A13', y1 > 300, 'Daftar tipe digulir jauh sebelum membuka detail', y1);
  await p.click('.list a:has-text("A77S")'); await p.waitForSelector('.dev h1');
  await p.goBack(); await p.waitForSelector('.list'); await sleep(200);
  const back1 = await p.evaluate(() => ({ url: location.search, y: window.scrollY }));
  expect('A13', back1.url === '?merek=oppo' && Math.abs(back1.y - y1) <= 2, 'Back dari detail → daftar tipe Oppo dengan posisi gulir sama', { back1, y1 });
  await p.goBack(); await p.waitForSelector('.tile'); await sleep(200);
  const back2 = await p.evaluate(() => ({ url: location.search, y: window.scrollY }));
  expect('A13', back2.url === '' && Math.abs(back2.y - 200) <= 2, 'Back berikutnya → Beranda dengan posisi gulir grid sama', back2);
  await p.goBack(); await sleep(300);
  expect('A13', p.url() === 'about:blank', 'Back ketiga keluar ke halaman sebelum website (tidak keluar terlalu awal)', p.url());
  await p.goForward(); await p.waitForSelector('.tile'); await p.goForward(); await p.waitForSelector('.list'); await sleep(200);
  const fw = await p.evaluate(() => ({ url: location.search, y: window.scrollY }));
  expect('A13', fw.url === '?merek=oppo' && Math.abs(fw.y - y1) <= 2, 'Forward mengikuti riwayat yang sama dan memulihkan posisi gulir', fw);
  expect('A13', p.__errors.length === 0, 'Tidak ada error JavaScript', p.__errors);
  rec('A13', 'LULUS', 'Catatan: diuji dengan Back/Forward Chromium (emulasi). Gestur Back Android dan geser tepi iPhone belum diuji di perangkat sungguhan.');
  await p.context().close();
}

/* ---------- A14 ---------- */
async function testBackSearch() {
  const p = await newPage({ viewport: { width: 390, height: 640 } });
  await p.goto('about:blank'); await p.goto(base); await ready(p);
  await p.click('#q'); await p.keyboard.type('a', { delay: 30 }); await sleep(400);
  const count = await p.$$eval('.list li', (e) => e.length);
  await p.evaluate(() => window.scrollTo(0, 900)); await sleep(250);
  const y = await p.evaluate(() => window.scrollY);
  const target = await p.$$eval('.list a', (as) => { const vis = as.find((a) => a.getBoundingClientRect().top > 60); return vis.getAttribute('href'); });
  await p.click(`.list a[href="${target}"]`); await p.waitForSelector('.dev h1');
  await p.goBack(); await p.waitForSelector('.list'); await sleep(200);
  const st = await p.evaluate(() => ({ q: document.querySelector('#q').value, n: document.querySelectorAll('.list li').length, y: window.scrollY, focusedInput: document.activeElement === document.querySelector('#q'), url: location.search }));
  expect('A14', st.q === 'a' && st.n === count && st.url === '?q=a', 'Back → kata pencarian dan daftar hasil pulih', st);
  expect('A14', Math.abs(st.y - y) <= 2, 'Posisi gulir hasil pulih', { y, st: st.y });
  expect('A14', !st.focusedInput, 'Keyboard tidak muncul sendiri (kotak pencarian tidak difokus)');
  await p.goBack(); await sleep(300);
  expect('A14', p.url() === 'about:blank', 'Satu kali Back lagi keluar; huruf yang diketik tidak menambah riwayat', p.url());
  await p.context().close();
}

/* ---------- A15 ---------- */
async function testDirectEntry() {
  const p = await newPage();
  await p.goto('about:blank'); await p.goto(base + '?merek=iphone&tipe=11'); await ready(p);
  const len = await p.evaluate(() => history.length);
  expect('A15', (await p.textContent('.dev h1')) === 'iPhone 11', 'Link langsung ke detail menampilkan iPhone 11');
  await p.goBack(); await sleep(300);
  expect('A15', p.url() === 'about:blank', 'Back mengikuti riwayat asli (tidak ada layar merek/tipe buatan)', { url: p.url(), len });
  await p.goForward(); await ready(p);
  await p.click('.crumb a:text-is("Semua merek")'); await p.waitForSelector('.tile');
  expect('A15', (await p.$$('.tile')).length === 10, '"Semua merek" berfungsi setelah masuk langsung');
  await p.goto('about:blank'); await p.goto(base); await ready(p);
  await p.click('#q'); await p.keyboard.type('samsunga5x', { delay: 40 }); await sleep(450);
  await p.goBack(); await sleep(300);
  expect('A15', p.url() === 'about:blank', 'Mengetik 10 huruf lalu satu Back langsung keluar dari layar (tanpa riwayat per huruf)', p.url());
  // Mengetik di saringan lalu Back dalam < 300 ms tidak boleh menimpa alamat beranda
  await p.goto(base); await ready(p);
  await p.click('.tile:has(b:text-is("Vivo"))'); await p.waitForSelector('#f');
  await p.click('#f'); await p.keyboard.type('y9', { delay: 20 });
  await p.goBack(); await sleep(450);
  const back = await p.evaluate(() => ({ search: location.search, tiles: document.querySelectorAll('.tile').length }));
  expect('A15', back.search === '' && back.tiles === 10, 'Mengetik lalu langsung Back: beranda tetap beranda (alamat tidak tertimpa saringan yang belum tersimpan)', back);
  await p.goForward(); await ready(p); await sleep(100);
  expect('A15', /merek=vivo/.test(p.url()) && (await p.$('#f')) !== null, 'Forward kembali ke daftar tipe Vivo', p.url());
  await p.goto(base + '?merek=nokia&tipe=3310'); await ready(p);
  const t = await p.textContent('main');
  expect('A15', t.includes('belum tercantum') && (await p.$('.crumb a')) !== null, 'Link ke tipe yang tidak ada → pesan "belum tercantum" + "Semua merek"');
  rec('A15', 'BELUM DIUJI', 'Membuka link dari aplikasi WhatsApp sungguhan belum diuji (hanya emulasi lewat about:blank).');
  await p.context().close();
}

/* ---------- A16 ---------- */
async function testSticky() {
  const p = await newPage({ data: 'bad', viewport: { width: 360, height: 640 } });
  await p.goto(base + '?merek=oppo&tipe=' + encodeURIComponent('reno super panjang sekali edisi ultra pro max 5g plus limited')); await ready(p);
  const h1 = await p.evaluate(() => { const e = document.querySelector('.dev h1'); return { text: e.textContent, over: e.scrollWidth - e.clientWidth, w: e.getBoundingClientRect().right }; });
  expect('A16', h1.text === 'Oppo Reno Super Panjang Sekali Edisi Ultra Pro Max 5G Plus Limited' && h1.over <= 0 && h1.w <= 360, 'Nama model panjang terbaca utuh di detail (360 px)', h1);
  await p.evaluate(() => window.scrollTo(0, 420)); await sleep(250);
  const sticky = await p.evaluate(() => { const s = document.querySelector('.sticky-dev'); const r = s.getBoundingClientRect(); return { hidden: s.hidden, text: s.querySelector('.nm').textContent, bottom: Math.round(r.bottom), over: s.querySelector('.nm').scrollWidth - s.querySelector('.nm').clientWidth }; });
  expect('A16', !sticky.hidden && sticky.text.includes('Reno Super Panjang Sekali Edisi Ultra Pro Max 5G Plus Limited') && sticky.over <= 0, 'Header kecil muncul saat menggulir dan nama panjang tetap utuh', sticky);
  await shot(p, 'header-identitas-360');
  const f = await p.evaluate(() => {
    const st = document.querySelector('.sticky-dev').getBoundingClientRect().bottom;
    const btn = [...document.querySelectorAll('.var')].find((b) => b.getBoundingClientRect().top < st);
    const target = btn || document.querySelector('.var');
    target.focus();
    const r = target.getBoundingClientRect();
    const cta = document.querySelector('.cta').getBoundingClientRect().top;
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), stickyBottom: Math.round(document.querySelector('.sticky-dev').getBoundingClientRect().bottom), ctaTop: Math.round(cta) };
  });
  expect('A16', f.top >= f.stickyBottom && f.bottom <= f.ctaTop, 'Elemen yang mendapat fokus tidak tertutup header kecil maupun tombol bawah', f);
  await p.context().close();
}

/* ---------- A17 ---------- */
async function testGanti() {
  const p = await newPage();
  await p.goto(base + '?merek=iphone'); await ready(p);
  await p.click('.list a:has-text("11")'); await p.waitForSelector('.dev h1');
  await p.click('.dev .btn-sec'); await p.waitForSelector('.notice');
  expect('A17', (await p.textContent('.notice')).includes('Ganti dari iPhone 11') && (await p.textContent('.li.cur')).includes('Sedang dilihat'), '"Ganti tipe HP" membuka daftar iPhone dengan tanda tipe asal');
  await p.click('.list a:has-text("XR")'); await p.waitForSelector('.dev h1');
  expect('A17', (await p.textContent('.dev h1')) === 'iPhone XR' && (await p.$$('.var')).length === 3, 'Identitas dan daftar layanan berganti ke iPhone XR');
  await p.click('.cta button'); await p.waitForSelector('.sheet');
  expect('A17', (await p.textContent('#panel-judul')) === 'Tanya service iPhone XR' && (await p.textContent('.preview')).includes('iPhone XR'), 'Panel WhatsApp memakai konteks iPhone XR');
  await p.keyboard.press('Escape'); await sleep(250);
  await p.click('.var >> nth=0');
  expect('A17', decodeWa(await p.getAttribute('.cta a.btn-pri', 'href')).text.includes('service iPhone XR: Ganti LCD (Incel)'), 'Pesan layanan terpilih memakai iPhone XR');
  await p.goBack(); await p.waitForSelector('.notice');
  expect('A17', p.url().endsWith('?merek=iphone'), 'Back → daftar tipe (layar yang dilalui)');
  await p.goBack(); await p.waitForSelector('.dev h1');
  expect('A17', (await p.textContent('.dev h1')) === 'iPhone 11', 'Back berikutnya → detail iPhone 11');
  await p.context().close();
}

/* ---------- A18 ---------- */
async function testNotFound() {
  const p = await newPage(); await p.goto(base); await ready(p);
  await p.fill('#q', 'samsung a55'); await sleep(50);
  const t = await p.textContent('main .state');
  expect('A18', t.includes('Harga untuk “samsung a55” belum tercantum') && t.includes('masih terus dilengkapi'), 'Pesan menyebut kata pencarian dan harga belum tercantum');
  await shot(p, 'tidak-ditemukan-390');
  await p.click('main .state button:has-text("Tanyakan lewat WhatsApp")'); await p.waitForSelector('.sheet');
  const skip = decodeWa(await p.getAttribute('.skip', 'href')).text;
  expect('A18', skip === 'Halo BERKAH CELL, saya mencari harga service samsung a55, tetapi belum menemukannya di website. Saya ingin menanyakan layanan dan harganya.', '"Tanyakan lewat WhatsApp" → pesan sesuai PRD', skip);
  await p.click('.opt[data-need="lcd"]');
  expect('A18', decodeWa(await p.getAttribute('.sheet .btn-pri', 'href')).text === 'Halo BERKAH CELL, saya ingin menanyakan harga ganti LCD atau layar samsung a55. Harganya belum tercantum di website.', 'Dengan kebutuhan LCD → pesan sesuai contoh PRD');
  await p.click('.x-btn'); await sleep(250);
  await p.click('main .state button:has-text("Cari tipe lain")');
  const sel = await p.evaluate(() => { const i = document.querySelector('#q'); return { focused: document.activeElement === i, s: i.selectionStart, e: i.selectionEnd, len: i.value.length }; });
  expect('A18', sel.focused && sel.s === 0 && sel.e === sel.len, '"Cari tipe lain" memfokuskan pencarian dengan teks terpilih (siap diubah/dihapus)', sel);
  await p.click('.clear'); await sleep(50);
  expect('A18', (await p.inputValue('#q')) === '' && (await p.$$('.tile')).length === 10, 'Tombol × menghapus pencarian');
  await p.context().close();
}

/* ---------- A19, A20, panel ---------- */
async function testPanel() {
  const p = await newPage({ viewport: { width: 390, height: 700 } });
  await p.goto('about:blank'); await p.goto(base + '?merek=iphone'); await ready(p);
  await p.click('.list a:has-text("11")'); await p.waitForSelector('.dev h1');
  // A19 bantuan layanan belum tercantum
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(150);
  await p.click('button:has-text("Tanyakan layanan lain")'); await p.waitForSelector('.sheet');
  const pv = await p.textContent('.preview');
  expect('A19', pv.includes('iPhone 11') && !/tidak ditemukan|belum menemukannya/.test(pv) && !/Rp/.test(pv), 'Pesan membawa iPhone 11 tanpa menyebut tipe tidak ditemukan atau menebak harga', pv);
  expect('A19', (await p.$$('.sheet .opt')).length === 4, 'Bantuan layanan tersedia tanpa filter (F12 tetap P1)');
  await shot(p, 'panel-layanan-belum-ada-390');
  await p.click('.x-btn'); await sleep(250);

  // A20 pilihan opsional dan pesan
  await p.evaluate(() => window.scrollTo(0, 300)); await sleep(200);
  const yBefore = await p.evaluate(() => window.scrollY);
  await p.click('.cta button'); await p.waitForSelector('.sheet');
  const opts = await p.$$eval('.opt', (e) => e.map((x) => x.textContent.trim()));
  expect('A20', JSON.stringify(opts) === JSON.stringify(['Ganti LCD atau layar', 'Ganti baterai', 'Layanan lainnya', 'Belum tahu, ingin menjelaskan keluhan']), 'Empat pilihan kebutuhan sesuai PRD', opts);
  expect('A20', decodeWa(await p.getAttribute('.skip', 'href')).text === 'Halo BERKAH CELL, saya ingin menanyakan service iPhone 11.', '"Lewati" langsung ke WhatsApp tanpa memilih');
  const msgs = {};
  for (const id of ['lcd', 'baterai', 'lainnya', 'keluhan']) {
    await p.click(`.opt[data-need="${id}"]`);
    msgs[id] = decodeWa(await p.getAttribute('.sheet .btn-pri', 'href')).text;
  }
  expect('A20', msgs.keluhan === 'Halo BERKAH CELL, saya ingin menanyakan service iPhone 11. Kebutuhan: belum tahu, ingin menjelaskan keluhan.' && msgs.lcd.endsWith('Kebutuhan: ganti LCD atau layar.'), 'Setiap pilihan menghasilkan pesan berkonteks; "Belum tahu" tanpa teks tambahan tetap bisa dikirim', msgs);
  expect('A20', (await p.$$('.sheet [required]')).length === 0, 'Tidak ada isian wajib');
  await p.click('.opt[data-need="baterai"]'); await p.fill('#panel-ket', 'Baterai cepat habis');
  expect('A20', (await p.textContent('.preview')).endsWith('Kebutuhan: ganti baterai. Keterangan: Baterai cepat habis'), 'Keterangan tambahan masuk ke pesan');
  await shot(p, 'panel-whatsapp-390');

  // Tutup: X
  const focusName = async () => p.evaluate(() => document.activeElement && document.activeElement.textContent.trim());
  await p.click('.x-btn'); await sleep(250);
  let s = await p.evaluate(() => ({ open: !document.getElementById('panel-layer').hidden, y: window.scrollY, url: location.search }));
  expect('PANEL', !s.open && Math.abs(s.y - yBefore) <= 2 && s.url === '?merek=iphone&tipe=11', 'X menutup panel; perangkat dan posisi gulir tetap', { s, yBefore });
  expect('PANEL', (await focusName()) === 'Tanya service via WhatsApp', 'Fokus kembali ke tombol pembuka setelah X');
  // Isian tetap untuk perangkat yang sama
  await p.click('.cta button'); await p.waitForSelector('.sheet');
  expect('PANEL', (await p.getAttribute('.opt[data-need="baterai"]', 'aria-pressed')) === 'true' && (await p.inputValue('#panel-ket')) === 'Baterai cepat habis', 'Isian dipertahankan selama perangkat sama');
  // Escape
  await p.keyboard.press('Escape'); await sleep(250);
  s = await p.evaluate(() => ({ open: !document.getElementById('panel-layer').hidden, y: window.scrollY }));
  expect('PANEL', !s.open && Math.abs(s.y - yBefore) <= 2, 'Escape menutup panel tanpa mengubah posisi gulir', s);
  // Area gelap
  await p.click('.cta button'); await p.waitForSelector('.sheet');
  await p.mouse.click(195, 20); await sleep(250);
  expect('PANEL', await p.evaluate(() => document.getElementById('panel-layer').hidden), 'Ketuk area gelap menutup panel');
  // Fokus terkunci di panel
  await p.click('.cta button'); await p.waitForSelector('.sheet');
  for (let i = 0; i < 14; i++) await p.keyboard.press('Tab');
  expect('PANEL', await p.evaluate(() => !!document.activeElement.closest('#panel-layer')), 'Tab tetap berada di dalam panel');
  expect('PANEL', (await p.getAttribute('.x-btn', 'aria-label')) === 'Tutup pilihan kebutuhan' && (await p.$eval('.x-btn', (e) => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; })), 'Tombol Tutup: label aksesibel dan area 44×44 px');
  expect('PANEL', (await p.getAttribute('.sheet', 'role')) === 'dialog' && (await p.getAttribute('.sheet', 'aria-modal')) === 'true', 'Panel bertanda dialog modal');
  // Back menutup panel sekali, lalu Back berikutnya berpindah layar
  await p.goBack(); await sleep(250);
  s = await p.evaluate(() => ({ open: !document.getElementById('panel-layer').hidden, url: location.search, y: window.scrollY }));
  expect('PANEL', !s.open && s.url === '?merek=iphone&tipe=11' && Math.abs(s.y - yBefore) <= 2, 'Back pertama menutup panel saja', s);
  await p.goBack(); await p.waitForSelector('.list'); await sleep(150);
  expect('PANEL', p.url().endsWith('?merek=iphone'), 'Back berikutnya kembali ke daftar tipe (tidak terjebak)', p.url());
  await p.goForward(); await p.waitForSelector('.dev h1'); await p.goForward(); await sleep(250);
  expect('PANEL', await p.evaluate(() => document.getElementById('panel-layer').hidden), 'Forward tidak membuka panel lagi');
  // Pilihan harga tetap setelah panel ditutup
  await p.click('.var >> nth=1');
  await p.click('button:has-text("Tanyakan layanan lain")'); await p.waitForSelector('.sheet');
  await p.click('.x-btn'); await sleep(250);
  expect('PANEL', (await p.getAttribute('.var >> nth=1', 'aria-pressed')) === 'true' && (await p.textContent('.cta .ctx')).includes('Ganti Kamera Belakang'), 'Pilihan layanan tetap setelah panel ditutup');
  expect('A20', (await p.$('.cta a.btn-pri[href*="wa.me"]')) !== null, 'Layanan terpilih: tombol utama langsung ke WhatsApp tanpa panel');
  // Ganti perangkat → isian dibersihkan
  await p.click('.dev .btn-sec'); await p.waitForSelector('.notice');
  await p.click('.list a:has-text("XR")'); await p.waitForSelector('.dev h1');
  await p.click('.cta button'); await p.waitForSelector('.sheet');
  expect('PANEL', (await p.$$eval('.opt[aria-pressed="true"]', (e) => e.length)) === 0 && (await p.inputValue('#panel-ket')) === '', 'Isian dibersihkan saat perangkat berubah');
  await p.keyboard.press('Escape'); await sleep(200);
  expect('PANEL', p.__errors.length === 0, 'Tidak ada error JavaScript', p.__errors);
  await p.context().close();
}

/* ---------- A10 ---------- */
async function testNetwork() {
  const p = await newPage(); await p.goto(base); await ready(p);
  await p.click('.tile:has(b:text-is("iPhone"))'); await p.waitForSelector('.list');
  await p.click('.list a:has-text("11")'); await p.waitForSelector('.dev h1');
  const ext = p.__requests.filter((u) => !u.startsWith(base));
  expect('A10', ext.length > 0 && ext.every((u) => u.startsWith('https://docs.google.com/spreadsheets/d/1mgN8N15Tu-KvNLs2IblKTKVbbtoIiaPOBd-MiFoL5gA/')), 'Satu-satunya permintaan luar adalah file publik (bukan file utama)', ext);
  const files = fs.readdirSync(path.join(__dirname, '..', 'site-live')).filter((f) => /\.(html|js|css)$/.test(f));
  const leak = files.filter((f) => /harga_modal|1XliPDpr5B6P03NsWQmt/i.test(fs.readFileSync(path.join(__dirname, '..', 'site-live', f), 'utf8')));
  expect('A10', leak.length === 0, 'Aset publik tidak memuat Harga_Modal atau ID file utama', leak);
  rec('A10', 'LULUS', 'Respons asli file publik diperiksa terpisah: ekspor 6 Okt 2026 hanya 7 kolom pelanggan; file utama berakses Dibatasi (dicek lewat Google Drive).');
  await p.context().close();
}

/* ---------- A22: Bagikan harga (F11) ---------- */
async function testShare() {
  const origin = new URL(base).origin;
  const want = origin + '/?merek=iphone&tipe=11';
  // 1. Menu berbagi HP tersedia: navigator.share dipanggil dengan tautan detail.
  let p = await newPage();
  await p.addInitScript(() => { navigator.share = (d) => { window.__shared = d; return Promise.resolve(); }; });
  await p.goto(base + '?merek=iphone&tipe=11'); await ready(p);
  const btn = p.locator('button.share');
  expect('A22', (await btn.textContent()).includes('Bagikan harga ini'), 'Tombol "Bagikan harga ini" ada di detail');
  const box = await btn.boundingBox();
  expect('A22', box && box.height >= 44, 'Area sentuh tombol Bagikan ≥ 44 px', box);
  await btn.click(); await sleep(100);
  const shared = await p.evaluate(() => window.__shared);
  expect('A22', shared && shared.url === want && /iPhone 11/.test(shared.title) && /iPhone 11/.test(shared.text), 'Menu berbagi menerima tautan detail iPhone 11 beserta judul', shared);
  expect('A22', await p.locator('.share-note').isHidden(), 'Setelah berbagi lewat menu HP tidak ada pesan tambahan');
  await p.context().close();
  // 2. Pelanggan membatalkan menu berbagi: tidak ada pesan, tidak menyalin.
  p = await newPage();
  await p.addInitScript(() => { navigator.share = () => Promise.reject(new DOMException('batal', 'AbortError')); navigator.clipboard.writeText = () => { window.__copied = true; return Promise.resolve(); }; });
  await p.goto(base + '?merek=iphone&tipe=11'); await ready(p);
  await p.click('button.share'); await sleep(100);
  expect('A22', (await p.locator('.share-note').isHidden()) && !(await p.evaluate(() => window.__copied)), 'Batal berbagi tidak memunculkan pesan dan tidak menyalin');
  await p.context().close();
  // 3. Tanpa menu berbagi (desktop): tautan disalin ke clipboard.
  p = await newPage();
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  await p.addInitScript(() => { try { delete Navigator.prototype.share; } catch (e) { /* abaikan */ } });
  await p.goto(base + '?merek=iphone&tipe=xs%20max'); await ready(p);
  await p.click('button.share'); await p.waitForSelector('.share-note:not(:empty)');
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  const wantMax = origin + '/?merek=iphone&tipe=xs+max';
  expect('A22', clip === wantMax && (await p.textContent('.share-note')).includes('Tautan disalin'), 'Tanpa menu berbagi: tautan disalin dan ada konfirmasi', { clip, wantMax });
  // Tautan yang disalin membuka detail yang sama di tab baru.
  const p2 = await newPage(); await p2.goto('about:blank'); await p2.goto(clip); await ready(p2);
  expect('A22', (await p2.textContent('.dev h1')) === 'iPhone XS Max', 'Tautan bersalin membuka detail iPhone XS Max');
  await p2.goBack(); await sleep(300);
  expect('A22', p2.url() === 'about:blank', 'Back dari tautan yang dibuka mengikuti riwayat asli (A15)', p2.url());
  await p2.context().close();
  await p.context().close();
  // 4. Clipboard ditolak: tampilkan tautan untuk disalin manual.
  p = await newPage();
  await p.addInitScript(() => { try { delete Navigator.prototype.share; } catch (e) { /* abaikan */ } navigator.clipboard.writeText = () => Promise.reject(new Error('ditolak')); });
  await p.goto(base + '?merek=iphone&tipe=11'); await ready(p);
  await p.click('button.share'); await p.waitForSelector('.share-note input');
  const v = await p.evaluate(() => { const i = document.querySelector('.share-note input'); return { value: i.value, focused: document.activeElement === i }; });
  expect('A22', v.value === want && v.focused, 'Clipboard ditolak: tautan tampil di kotak terpilih untuk disalin manual', v);
  await shot(p, 'a22-bagikan-salin-manual');
  await p.context().close();
  // 5. Tautan ke tipe yang sudah tidak ada.
  p = await newPage(); await p.goto(base + '?merek=iphone&tipe=99'); await ready(p);
  expect('A22', (await p.textContent('main')).includes('belum tercantum'), 'Tautan ke tipe yang tidak ada lagi menampilkan pesan "belum tercantum"');
  expect('A22', p.__errors.length === 0, 'Tanpa error JS', p.__errors);
  await p.context().close();
}

/* ---------- A23: Tampilan tautan dan ikon (F18) ---------- */
async function testMeta() {
  const p = await newPage(); await p.goto(base); await ready(p);
  const meta = await p.evaluate(() => {
    const g = (s) => { const e = document.querySelector(s); return e ? (e.getAttribute('content') || e.getAttribute('href')) : null; };
    return {
      title: g('meta[property="og:title"]'), desc: g('meta[property="og:description"]'), img: g('meta[property="og:image"]'),
      w: g('meta[property="og:image:width"]'), h: g('meta[property="og:image:height"]'), alt: g('meta[property="og:image:alt"]'),
      card: g('meta[name="twitter:card"]'), url: g('meta[property="og:url"]'), touch: g('link[rel="apple-touch-icon"]'), manifest: g('link[rel="manifest"]'),
    };
  });
  expect('A23', meta.title && meta.desc && meta.alt && meta.card === 'summary_large_image', 'Judul, deskripsi, teks alternatif gambar, dan jenis kartu tersedia', meta);
  expect('A23', /^https:\/\/[^/]+\/assets\/og-cover\.jpg$/.test(meta.img || '') && meta.w === '1200' && meta.h === '630', 'og:image memakai alamat absolut https dan ukuran 1200×630', meta);
  expect('A23', meta.url === null, 'Tidak ada og:url tetap, sehingga tautan detail yang dibagikan tidak dialihkan ke beranda');
  const localImg = new URL(meta.img).pathname;
  const dims = async (src) => p.evaluate((s) => new Promise((res) => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = () => res(null); i.src = s; }), src);
  expect('A23', JSON.stringify(await dims(base.replace(/\/$/, '') + localImg)) === '[1200,630]', 'Gambar tautan termuat dari website dengan ukuran 1200×630');
  expect('A23', fs.statSync(path.join(__dirname, '..', 'site-live', localImg)).size < 300 * 1024, 'Ukuran gambar tautan < 300 KB (batas aman WhatsApp)');
  expect('A23', JSON.stringify(await dims(meta.touch)) === '[180,180]', 'Ikon layar utama iPhone 180×180 termuat');
  // Diambil lewat Playwright: CSP halaman (connect-src) memang tidak mengizinkan fetch ke situs sendiri.
  const mr = await p.context().request.get(new URL(meta.manifest, p.url()).href);
  const man = mr.ok() ? await mr.json() : null;
  expect('A23', man && man.display === 'browser' && man.short_name === 'BERKAH CELL', 'Manifest termuat; mode browser (tombol Back tetap ada di HP)', man);
  for (const ic of (man && man.icons) || []) {
    const [w] = ic.sizes.split('x').map(Number);
    expect('A23', JSON.stringify(await dims(ic.src)) === JSON.stringify([w, w]), 'Ikon manifest ' + ic.sizes + ' termuat dengan ukuran benar');
  }
  const sw = await p.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.controller);
  expect('A23', !sw, 'Tanpa service worker atau cache offline (harga lama tidak tampil)');
  const ext = p.__requests.filter((u) => !u.startsWith(base) && !u.startsWith('data:'));
  expect('A23', ext.every((u) => u.startsWith('https://docs.google.com/spreadsheets/')), 'Tidak ada permintaan jaringan baru selain sumber data', ext);
  rec('A23', 'LULUS', 'Kartu link WhatsApp untuk berkahcellbatam.com tampil dengan gambar (laporan pemilik, 8 Okt 2026). Facebook belum dicek.');
  await p.context().close();
}

/* ---------- A24: Informasi toko (F19) ---------- */
// Data persis dari pemilik, 6 Okt 2026.
const STORE = { address: 'Avava Jodoh, Lantai Dasar, Batam', hours: 'Setiap hari, 11.00–20.00 WIB', maps: 'https://maps.app.goo.gl/9f942hFJcCKjUKnj9' };
async function testStore() {
  const linkOk = (l) => l && l.href === STORE.maps && l.target === '_blank' && /noopener/.test(l.rel);
  const readLink = (p, sel) => p.$eval(sel, (a) => ({ href: a.href, target: a.target, rel: a.rel })).catch(() => null);
  const p = await newPage();
  const csp = []; p.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text()); });
  await p.goto(base); await ready(p);
  // Beranda
  const home = await p.$eval('main .store', (s) => ({ addr: s.querySelector('.addr').textContent.trim(), hours: s.querySelector('.hours').textContent.trim(), title: s.querySelector('h2').textContent }));
  expect('A24', home.addr === STORE.address && home.hours === STORE.hours && home.title === 'Kunjungi toko', 'Beranda: blok "Kunjungi toko" dengan alamat dan jam persis data pemilik', home);
  expect('A24', linkOk(await readLink(p, 'main .store a')), 'Beranda: tombol "Buka di Google Maps" ke tautan pemilik, tab baru, rel=noopener');
  const box = await (await p.$('main .store a')).boundingBox();
  expect('A24', box.height >= 44, 'Tombol Maps area sentuh ≥ 44 px', box);
  await p.fill('#q', 'iphone 11'); await sleep(150);
  expect('A24', (await p.$('main .store')) === null, 'Saat mencari, blok toko tidak mengganggu hasil pencarian');
  // Footer (statis, terbaca tanpa JavaScript)
  const ftr = await p.$eval('.ftr', (f) => ({ addr: f.querySelector('.addr').textContent.trim(), hours: f.querySelector('.hours').textContent.trim() }));
  expect('A24', ftr.addr === STORE.address && ftr.hours === STORE.hours && linkOk(await readLink(p, '.ftr a')), 'Footer: alamat, jam, dan tautan Maps sama', ftr);
  const fwa = await p.$eval('.ftr a[href^="https://wa.me/"]', (a) => ({ href: a.href, text: a.textContent.trim(), target: a.target, rel: a.rel })).catch(() => null);
  expect('A24', fwa && fwa.href === 'https://wa.me/6289625050525' && fwa.text === 'WhatsApp 0896-2505-0525' && fwa.target === '_blank' && /noopener/.test(fwa.rel), 'Footer: tautan WhatsApp toko dengan nomor yang mudah dibaca', fwa);
  // JSON-LD
  const ld = await p.$eval('script[type="application/ld+json"]', (s) => s.textContent).then((x) => { try { return JSON.parse(x); } catch (e) { return null; } });
  const oh = ld && ld.openingHoursSpecification && ld.openingHoursSpecification[0];
  expect('A24', ld && ld.name === 'BERKAH CELL' && ld.address.streetAddress + ', ' + ld.address.addressLocality === STORE.address && ld.hasMap === STORE.maps && ld.telephone === '+6289625050525',
    'Data lokal (JSON-LD) valid: nama, alamat, Maps, dan telepon sama', ld);
  expect('A24', oh && oh.opens === '11:00' && oh.closes === '20:00' && oh.dayOfWeek.length === 7, 'JSON-LD: buka setiap hari 11:00–20:00', oh);
  expect('A24', !('aggregateRating' in (ld || {})) && !('review' in (ld || {})), 'Tanpa rating atau ulasan karangan');
  // Bantuan dan detail
  await p.goto(base + '?bantuan=1'); await ready(p);
  const help = await p.$eval('main .store .addr', (e) => e.textContent.trim()).catch(() => null);
  expect('A24', (await p.textContent('main .phone-no')) === '0896-2505-0525', 'Bantuan: nomor WhatsApp ditulis 0896-2505-0525');
  expect('A24', help === STORE.address && linkOk(await readLink(p, 'main .store a')), 'Bantuan: blok toko dan tautan Maps tampil');
  await p.goto(base + '?merek=iphone&tipe=11'); await ready(p);
  const mini = await p.$eval('main .store-mini', (e) => e.textContent).catch(() => '');
  expect('A24', mini.includes(STORE.address) && mini.includes(STORE.hours) && linkOk(await readLink(p, 'main a.link-btn[href^="https://maps.app.goo.gl"]')), 'Detail: kotak Bantuan memuat alamat, jam, dan tautan Maps');
  expect('A24', csp.length === 0 && p.__errors.length === 0, 'Tanpa pelanggaran CSP dan tanpa error JS', { csp, errors: p.__errors });
  const ext = p.__requests.filter((u) => !u.startsWith(base) && !u.startsWith('data:'));
  expect('A24', ext.every((u) => u.startsWith('https://docs.google.com/spreadsheets/')), 'Tidak ada permintaan jaringan baru (tautan Maps hanya dibuka saat diketuk)', ext);
  await shot(p, 'a24-detail-bantuan-toko');
  await p.goto(base + '?bantuan=1'); await ready(p); await shot(p, 'a24-bantuan-toko', true);
  await p.context().close();
  // Status buka/tutup dihitung dari jam pemilik dalam WIB, bukan dari zona waktu HP.
  for (const [iso, tz, want] of [
    ['2026-10-08T05:30:00Z', undefined, 'Buka sekarang · sampai 20.00 WIB'],
    ['2026-10-08T04:00:00Z', undefined, 'Buka sekarang · sampai 20.00 WIB'],
    ['2026-10-08T02:00:00Z', undefined, 'Tutup sekarang · buka hari ini pukul 11.00 WIB'],
    ['2026-10-08T13:00:00Z', undefined, 'Tutup sekarang · buka besok pukul 11.00 WIB'],
    ['2026-10-08T05:30:00Z', 'America/New_York', 'Buka sekarang · sampai 20.00 WIB'],
  ]) {
    const pc = await newPage({ tz }); await pc.clock.setFixedTime(new Date(iso));
    await pc.goto(base); await ready(pc);
    const os = await pc.$eval('main .store .open-status', (e) => ({ text: e.textContent.trim(), open: e.classList.contains('is-open') })).catch(() => null);
    const wib = new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(11, 16);
    expect('A24', os && os.text === want && os.open === want.startsWith('Buka'), `Status toko pukul ${wib} WIB${tz ? ' (HP di zona ' + tz + ')' : ''}: "${want}"`, os);
    await pc.context().close();
  }
  // Saat data gagal dimuat atau katalog kosong, alamat toko tetap tersedia sebagai alternatif.
  for (const mode of ['abort', 'empty']) {
    const pe = await newPage({ data: mode }); await pe.goto(base);
    await pe.waitForSelector(mode === 'abort' ? '#retry' : 'main .state');
    const a = await pe.$eval('main .store .addr', (e) => e.textContent.trim()).catch(() => null);
    expect('A24', a === STORE.address, (mode === 'abort' ? 'Data gagal dimuat' : 'Katalog kosong') + ': blok toko tetap tampil', a);
    await pe.context().close();
  }
  // Tanpa data toko: blok tidak tampil.
  const src = fs.readFileSync(path.join(__dirname, '..', 'site-live', 'katalog.js'), 'utf8');
  const noStore = src.replace(/STORE: \{[\s\S]*?\n    \},/, 'STORE: null,');
  const q = await newPage();
  expect('A24', noStore !== src, 'Fixture tanpa data toko berhasil dibuat');
  await q.route('**/katalog.js*', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: noStore }));
  await q.goto(base); await ready(q);
  const h1 = (await q.$('main .store')) === null && (await q.$('.open-status')) === null;
  const step3 = await q.$eval('.steps li:nth-child(3) p', (e) => e.textContent).catch(() => null);
  expect('A24', step3 === 'Pemeriksaan gratis.', 'Tanpa data toko: langkah 3 tanpa alamat', step3);
  await q.goto(base + '?bantuan=1'); await ready(q);
  const h2 = (await q.$('main .store')) === null;
  await q.goto(base + '?merek=iphone&tipe=11'); await ready(q);
  const h3 = (await q.$('main .store-mini')) === null && (await q.$('main a[href^="https://maps.app.goo.gl"]')) === null;
  expect('A24', h1 && h2 && h3 && q.__errors.length === 0, 'Tanpa data toko (STORE: null), blok toko tidak tampil di beranda, bantuan, dan detail', { h1, h2, h3, errors: q.__errors });
  // Android Chrome: tautan Maps membuka aplikasi Google Maps (intent) dengan cadangan tautan yang sama.
  const want = 'intent://maps.app.goo.gl/9f942hFJcCKjUKnj9#Intent;scheme=https;package=com.google.android.apps.maps;S.browser_fallback_url=' + encodeURIComponent(STORE.maps) + ';end';
  const uaAndroid = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
  const uaWebView = 'Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36';
  const uaIphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
  for (const [label, ua, intent] of [['Android Chrome', uaAndroid, true], ['WebView aplikasi Android', uaWebView, false], ['iPhone', uaIphone, false]]) {
    const pa = await newPage({ ua, mobile: true, touch: true }); await pa.goto(base); await ready(pa);
    const links = await pa.$$eval('main .store a, .ftr a[data-maps]', (as) => as.map((a) => ({ href: a.getAttribute('href'), target: a.getAttribute('target') })));
    const ok = links.length === 2 && links.every((l) => (intent ? l.href === want && l.target === null : l.href === STORE.maps && l.target === '_blank'));
    expect('A24', ok, label + ': tombol Maps dan footer ' + (intent ? 'membuka aplikasi Google Maps (intent, cadangan tautan yang sama)' : 'memakai tautan Maps biasa'), links);
    await pa.context().close();
  }
  // Versi 3.4: setelah memilih layanan, bar bawah berisi [Tanya via WhatsApp] [Lokasi] (pemilik 9 Okt 2026)
  for (const w of [360, 390]) {
    const pl = await newPage({ viewport: { width: w, height: 740 } }); await pl.goto(base + '?merek=iphone&tipe=11'); await ready(pl);
    await pl.click('.var >> nth=0'); await sleep(100);
    const bar = await pl.evaluate(() => {
      const wa = document.querySelector('.cta a.btn-pri'); const loc = document.querySelector('.cta a.btn-loc');
      if (!wa || !loc) return null;
      const a = wa.getBoundingClientRect(); const b = loc.getBoundingClientRect();
      return { fits: wa.scrollWidth <= wa.clientWidth + 1 && loc.scrollWidth <= loc.clientWidth + 1, wa: wa.textContent.trim(), loc: loc.textContent.trim(), href: loc.getAttribute('href'), target: loc.target, rel: loc.rel, sameRow: Math.abs(a.top - b.top) < 2, waH: Math.round(a.height), locH: Math.round(b.height), right: Math.round(b.right), wide: document.documentElement.scrollWidth > innerWidth };
    });
    const msg = bar && decodeWa(await pl.getAttribute('.cta a.btn-pri', 'href')).text;
    expect('A24', bar && bar.wa === 'Tanya via WhatsApp' && bar.loc === 'Lokasi' && bar.href === STORE.maps && bar.target === '_blank' && /noopener/.test(bar.rel)
      && bar.fits && bar.sameRow && bar.waH <= 60 && bar.locH >= 44 && bar.right <= w && !bar.wide && msg === 'Halo BERKAH CELL, saya ingin menanyakan service iPhone 11: Ganti LCD (Incel). Harga di website Rp300.000.',
      `Layanan terpilih (${w} px): tombol WhatsApp dan Lokasi sebaris, tidak terpotong, pesan WhatsApp tetap sama`, { bar, msg });
    await pl.context().close();
  }
  const pla = await newPage({ ua: uaAndroid, mobile: true, touch: true }); await pla.goto(base + '?merek=iphone&tipe=11'); await ready(pla);
  await pla.click('.var >> nth=0'); await sleep(100);
  expect('A24', (await pla.getAttribute('.cta a.btn-loc', 'href')) === want, 'Android Chrome: tombol Lokasi membuka aplikasi Google Maps');
  await pla.context().close();
  await q.goto(base + '?merek=iphone&tipe=11'); await ready(q);
  await q.click('.var >> nth=0'); await sleep(100);
  const nl = await q.evaluate(() => ({ loc: !!document.querySelector('.cta a.btn-loc'), wa: document.querySelector('.cta a.btn-pri').textContent.trim() }));
  expect('A24', !nl.loc && nl.wa === 'Tanya service ini via WhatsApp', 'Tanpa data toko: tidak ada tombol Lokasi, label WhatsApp kembali penuh', nl);
  rec('A24', 'LULUS', 'Tautan Maps dari pemilik (diganti 7 Okt 2026 ke maps.app.goo.gl). Tautan pendek tidak bisa dibuka dari sesi ini; tujuannya dicek pemilik di HP setelah rilis.');
  await q.context().close();
}

/* ---------- DOMAIN: berkahcellbatam.com dan www (D08) ---------- */
// Domain resmi disimulasikan: permintaan ke berkahcellbatam.com dilayani dari server uji lokal.
async function testDomain() {
  const p = await newPage();
  await p.context().route(/^https:\/\/(www\.)?berkahcellbatam\.com\//, async (route) => {
    const u = new URL(route.request().url());
    const res = await route.fetch({ url: base.replace(/\/$/, '') + u.pathname + u.search });
    await route.fulfill({ response: res });
  });
  await p.goto('https://www.berkahcellbatam.com/?merek=iphone&tipe=11'); await p.waitForURL('https://berkahcellbatam.com/**'); await ready(p);
  expect('DOMAIN', p.url() === 'https://berkahcellbatam.com/?merek=iphone&tipe=11', 'www.berkahcellbatam.com dialihkan ke berkahcellbatam.com dengan tautan yang sama', p.url());
  expect('DOMAIN', (await p.textContent('.dev h1')) === 'iPhone 11', 'Detail iPhone 11 tampil di domain resmi');
  const meta = await p.evaluate(() => ({
    og: document.querySelector('meta[property="og:image"]').content,
    ld: JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent),
  }));
  expect('DOMAIN', meta.og === 'https://berkahcellbatam.com/assets/og-cover.jpg' && meta.ld.url === 'https://berkahcellbatam.com/' && /^https:\/\/berkahcellbatam\.com\//.test(meta.ld.logo) && /^https:\/\/berkahcellbatam\.com\//.test(meta.ld.image),
    'og:image dan JSON-LD memakai https://berkahcellbatam.com', meta);
  expect('DOMAIN', p.__errors.length === 0, 'Tanpa error JS', p.__errors);
  await p.context().close();
  rec('DOMAIN', 'LULUS', 'Domain sungguhan (DNS, sertifikat, www → apex, 404) aman di HP dan PC (laporan pemilik, 8 Okt 2026). Laptop yang sempat mencoba sebelum domain aktif perlu flush DNS sekali.');
}

/* ---------- POLES: review sebelum rilis domain (tampilan & kelengkapan situs) ---------- */
async function testPolish() {
  const p = await newPage({ viewport: { width: 390, height: 844 } });
  await p.goto(base + '?merek=oppo'); await ready(p);
  const row = await p.$eval('.list .li', (a) => { const t = a.querySelector('.t').getBoundingClientRect(); const s = a.querySelector('.s').getBoundingClientRect(); return { tBottom: Math.round(t.bottom), sTop: Math.round(s.top) }; });
  expect('POLES', row.sTop >= row.tBottom - 1, 'Daftar tipe: nama tipe dan jumlah layanan di baris terpisah (tidak menempel "A1K2 layanan")', row);
  await p.goto(base + '?merek=iphone&tipe=11'); await ready(p);
  const ws = await p.evaluate(() => ({ body: getComputedStyle(document.body).wordSpacing, btn: getComputedStyle(document.querySelector('.var')).wordSpacing, link: getComputedStyle(document.querySelector('.dev button')).wordSpacing }));
  expect('POLES', ws.btn === ws.body && ws.link === ws.body && ws.body !== '0px', 'Spasi kata di tombol sama dengan teks biasa (tidak "Garansi7hari")', ws);
  await p.goto(base); await ready(p);
  const font = await p.evaluate(async () => { await document.fonts.ready; return { family: getComputedStyle(document.body).fontFamily, loaded: document.fonts.check('700 16px "Plus Jakarta Sans"') }; });
  expect('POLES', /Plus Jakarta Sans/.test(font.family) && font.loaded, 'Font Plus Jakarta Sans termuat dari situs sendiri', font);
  const motif = await p.evaluate(async () => {
    const bg = (el, pseudo) => getComputedStyle(el, pseudo).backgroundImage;
    const urls = ['assets/motif-emboss-terang.svg', 'assets/motif-emboss-gelap.svg'];
    const ok = await Promise.all(urls.map((u) => new Promise((res) => { const i = new Image(); i.onload = () => res(i.naturalWidth === 240); i.onerror = () => res(false); i.src = u; })));
    return { body: bg(document.body), hero: bg(document.querySelector('.hero'), '::before'), ftr: bg(document.querySelector('.ftr')), ok };
  });
  expect('POLES', /motif-emboss-terang\.svg/.test(motif.body) && /motif-emboss-gelap\.svg/.test(motif.hero) && /motif-emboss-gelap\.svg/.test(motif.ftr) && motif.ok.every(Boolean),
    'Motif emboss (permintaan pemilik 8 Okt 2026) termuat dari situs sendiri di latar halaman, hero, dan footer', motif);
  const steps = await p.$$eval('.steps li', (e) => e.map((x) => x.querySelector('b').textContent + ' | ' + x.querySelector('p').textContent));
  expect('POLES', JSON.stringify(steps) === JSON.stringify(['Cek harga di sini | Cari tipe HP kamu, lalu pilih layanan yang dibutuhkan.', 'Tanya lewat WhatsApp | Pesan sudah berisi tipe HP dan layanan pilihanmu.', 'Bawa HP ke toko | ' + STORE.address + '. Pemeriksaan gratis.']),
    'Beranda: "Cara service" 3 langkah, hanya berisi fakta (cara kerja situs, alamat, pemeriksaan gratis)', steps);
  const trust = await p.$$eval('.hero .trust li', (e) => e.map((x) => x.textContent.trim()));
  expect('POLES', JSON.stringify(trust) === JSON.stringify(['Pemeriksaan gratis', 'Harga termasuk jasa pemasangan', 'Garansi tertera per layanan']), 'Baris kepercayaan hanya berisi ketentuan yang diputuskan pemilik', trust);
  const badge = await p.$eval('a.andalan', (a) => ({ text: a.textContent.trim(), href: a.getAttribute('href'), h: a.getBoundingClientRect().height })).catch(() => null);
  expect('POLES', badge && badge.text === 'Andalan kami: Bypass iCloud iPhone' && /\?q=bypass$/.test(badge.href) && badge.h >= 44, 'Badge andalan "Bypass iCloud iPhone" tampil di hero (area sentuh ≥ 44 px)', badge);
  await p.click('a.andalan'); await p.waitForSelector('.list');
  const bp = await p.evaluate(() => ({ q: document.querySelector('#q').value, n: document.querySelectorAll('.list li').length, url: location.search }));
  expect('POLES', bp.q === 'bypass' && bp.n === 2 && bp.url === '?q=bypass', 'Mengetuk badge menampilkan semua harga bypass', bp);
  await p.goBack(); await p.waitForSelector('.tile');
  expect('POLES', (await p.inputValue('#q')) === '' && (await p.$('a.andalan')) !== null, 'Back dari hasil badge kembali ke beranda');
  await p.fill('#q', 'iphone'); await sleep(100);
  expect('POLES', await p.locator('.hero .trust').isHidden(), 'Baris kepercayaan disembunyikan saat mencari');
  expect('POLES', await p.locator('.hero .andalan').isHidden(), 'Badge andalan disembunyikan saat mencari');
  const nb = await newPage({ data: 'bad' }); await nb.goto(base); await ready(nb);
  expect('POLES', (await nb.$('a.andalan')) === null && (await nb.$$('.tile')).length > 0, 'Tanpa layanan Bypass di daftar harga, badge tidak tampil');
  await nb.context().close();
  // Halaman 404 bermerek
  const nf = await newPage({ viewport: { width: 360, height: 740 } });
  const r = await nf.goto(base + '404.html');
  const info = await nf.evaluate(() => ({ h1: document.querySelector('h1').textContent, home: document.querySelector('.btn-pri').getAttribute('href'), wa: document.querySelector('.btn-ghost').getAttribute('href'), css: getComputedStyle(document.querySelector('.hdr')).backgroundColor, wide: document.documentElement.scrollWidth > innerWidth }));
  expect('POLES', r.ok() && info.home === '/' && info.wa === 'https://wa.me/6289625050525' && info.css === 'rgb(10, 26, 51)' && !info.wide, 'Halaman 404: bergaya situs, tombol ke beranda dan WhatsApp toko, tanpa gulir ke samping', info);
  await shot(nf, 'poles-404-360');
  await nf.context().close();
  // Kebijakan Privasi & Syarat Layanan (Versi 3.5): halaman statis dari draft pemilik, link kecil di footer
  for (const [slug, title] of [['privacy', 'Kebijakan Privasi'], ['terms', 'Syarat Layanan']]) {
    const lp = await newPage({ viewport: { width: 360, height: 740 } });
    const errs = []; lp.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); lp.on('pageerror', (e) => errs.push(String(e)));
    const lr = await lp.goto(base + slug);
    const li = await lp.evaluate(() => ({ h1: document.querySelector('h1').textContent, en: !!document.querySelector('#en[lang=en]'), text: document.body.innerText, mail: [...document.querySelectorAll('a[href^="mailto:"]')].map((a) => a.getAttribute('href')), canon: document.querySelector('link[rel=canonical]').href, css: getComputedStyle(document.querySelector('.hdr')).backgroundColor, cur: document.querySelector('.legal-links a[aria-current=page]')?.textContent, wide: document.documentElement.scrollWidth > innerWidth }));
    expect('POLES', lr.ok() && li.h1 === title && li.en && li.mail.length === 2 && li.mail.every((m) => m === 'mailto:bc@berkahcellbatam.com') && li.canon === 'https://berkahcellbatam.com/' + slug
      && !/\[EMAIL TOKO\]|\[SHOP EMAIL\]|EMAIL_TOKO_KAMU|DRAF/.test(li.text) && /berlaku 30 Oktober 2026/.test(li.text) && li.css === 'rgb(10, 26, 51)' && li.cur === title && !li.wide && errs.length === 0,
      `Halaman /${slug}: "${title}" Indonesia + English, email bc@berkahcellbatam.com, tanpa placeholder, tanpa gulir ke samping di 360 px`, { ...li, text: undefined, errs });
    await shot(lp, 'poles-' + slug + '-360');
    await lp.context().close();
  }
  const ftrLinks = async (pg) => pg.$$eval('.ftr .legal-links a', (as) => as.map((a) => a.textContent + '=' + a.getAttribute('href')).join(','));
  const fl = await newPage(); await fl.goto(base); await ready(fl);
  const flHome = await ftrLinks(fl); await fl.goto(base + '404.html'); const fl404 = await ftrLinks(fl);
  expect('POLES', [flHome, fl404].every((x) => x === 'Kebijakan Privasi=/privacy,Syarat Layanan=/terms'), 'Link kecil "Kebijakan Privasi" dan "Syarat Layanan" ada di footer beranda dan 404', { flHome, fl404 });
  await fl.context().close();
  // Judul hero (pemilik 26 Nov 2026) dan kata "service" di semua teks
  const hj = await newPage({ viewport: { width: 360, height: 640 } }); await hj.goto(base); await ready(hj);
  const hv = await hj.evaluate(() => ({ h1: document.querySelector('.hero h1').textContent, sb: Math.round(document.querySelector('.searchbox').getBoundingClientRect().bottom), wide: document.documentElement.scrollWidth > innerWidth, servis: /servis/i.test(document.body.innerText + document.title) }));
  await shot(hj, 'hero-judul-360x640'); await hj.context().close();
  expect('POLES', hv.h1 === 'Service iPhone & Android di Batam' && hv.sb <= 640 && !hv.wide && !hv.servis, 'Judul hero "Service iPhone & Android di Batam"; kolom cari tetap di layar pertama 360×640; tidak ada kata "servis"', hv);
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'site-live', f), 'utf8');
  expect('POLES', /Sitemap: https:\/\/berkahcellbatam\.com\/sitemap\.xml/.test(read('robots.txt')) && ['/', '/privacy', '/terms'].every((u) => read('sitemap.xml').includes('<loc>https://berkahcellbatam.com' + u + '</loc>')), 'robots.txt dan sitemap.xml mengarah ke domain resmi');
  const hdrs = read('_headers');
  expect('POLES', ['X-Content-Type-Options: nosniff', 'X-Frame-Options: DENY', 'Referrer-Policy:', 'Strict-Transport-Security:'].every((x) => hdrs.includes(x)), 'Header keamanan disiapkan di _headers');
  await shot(p, 'poles-beranda-cari-390');
  await p.context().close();
  rec('POLES', 'LULUS', 'Tampilan premium dinilai lewat tangkapan layar emulasi Chromium; perlu dilihat pemilik di HP sungguhan.');
}


/* ---------- SEO: halaman layanan statis (Versi 3.7, Des 2026) ---------- */
async function testSeo() {
  const pages = [['ganti-lcd-batam', 'Ganti LCD HP di Batam', 'lcd'], ['ganti-baterai-batam', 'Ganti Baterai HP di Batam', 'baterai'],
    ['ganti-backdoor-iphone-batam', 'Ganti Backdoor iPhone di Batam', 'backdoor'], ['bypass-icloud-iphone-batam', 'Bypass iCloud iPhone di Batam', 'bypass']];
  for (const [slug, title, q] of pages) {
    const p = await newPage({ viewport: { width: 360, height: 740 } });
    const errs = []; p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    const r = await p.goto(base + slug);
    const v = await p.evaluate(() => ({ h1: document.querySelector('h1').textContent, canon: document.querySelector('link[rel=canonical]').href,
      ld: (() => { try { return JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@type']; } catch (e) { return null; } })(),
      all: document.querySelector('.acts .btn-pri').getAttribute('href'), wa: document.querySelector('.acts .btn-ghost').getAttribute('href'),
      maps: !!document.querySelector('a[href="https://maps.app.goo.gl/9f942hFJcCKjUKnj9"]'), text: document.body.innerText, wide: document.documentElement.scrollWidth > innerWidth }));
    expect('SEO', r.ok() && v.h1 === title && v.canon === 'https://berkahcellbatam.com/' + slug && v.ld === 'Service' && v.all === '/?q=' + q
      && /^https:\/\/wa\.me\/6289625050525\?text=Halo%20BERKAH%20CELL/.test(v.wa) && v.maps && !/servis|Rp ?\d/i.test(v.text) && !v.wide && errs.length === 0,
    `/${slug}: "${title}", canonical, JSON-LD Service, tombol harga, WhatsApp dan Maps; tanpa angka harga di HTML; tanpa gulir ke samping`, { ...v, text: undefined, errs });
    // Tombol "Lihat harga semua tipe" membuka hasil layanan di beranda
    await p.click('.acts .btn-pri'); await p.waitForSelector('.list .li');
    const n = await p.$$eval('.list .li', (l) => l.length);
    expect('SEO', n > 0, `/${slug}: "Lihat harga semua tipe" menampilkan ${n} tipe`, n);
    await p.context().close();
  }
  // Form tanpa JavaScript: /ganti-lcd-batam → ketik "iphone 11" → beranda dengan hasilnya
  const f = await newPage(); await f.goto(base + 'ganti-lcd-batam');
  await f.fill('#q', 'iphone 11'); await f.click('.svc-go'); await f.waitForSelector('.list .li');
  const ff = await f.evaluate(() => ({ url: location.search, first: document.querySelector('.list .li .t').textContent }));
  await shot(f, 'seo-form-hasil'); await f.context().close();
  expect('SEO', ff.url === '?q=iphone+11' && ff.first === 'iPhone 11', 'Kolom "Ketik tipe HP" di halaman layanan membuka hasil pencarian di beranda', ff);
  const s = await newPage({ viewport: { width: 360, height: 740 } }); await s.goto(base + 'ganti-backdoor-iphone-batam'); await shot(s, 'seo-backdoor-360', true); await s.context().close();
  const h = await newPage(); await h.goto(base); await ready(h);
  const links = await h.$$eval('.ftr .svc-links a', (as) => as.map((a) => a.getAttribute('href')));
  await h.context().close();
  const sm = fs.readFileSync(path.join(__dirname, '..', 'site-live', 'sitemap.xml'), 'utf8');
  expect('SEO', JSON.stringify(links) === JSON.stringify([...pages.map((x) => '/' + x[0]), '/harga']) && pages.every((x) => sm.includes('<loc>https://berkahcellbatam.com/' + x[0] + '</loc>')),
    'Footer beranda menautkan 4 halaman layanan dan daftar harga per tipe; sitemap memuat keempat halaman layanan', links);
  rec('SEO', 'LULUS', 'Dinilai di server uji dan emulasi Chromium; pengindeksan Google dicek pemilik lewat Search Console setelah rilis.');
}

/* ---------- LACAK: pencatat Sheet, Meta Pixel, Cloudflare Web Analytics (Versi 3.7) ---------- */
async function testTracking() {
  const ext = (u) => /script\.google\.com|facebook\.(net|com)|cloudflareinsights/.test(u);
  // Konfigurasi kosong (keadaan rilis): tidak ada request pelacakan sama sekali
  const p = await newPage();
  await p.goto(base); await ready(p);
  await p.fill('#q', 'zzzz99'); await sleep(1900);
  await p.goto(base + '?merek=iphone&tipe=11'); await ready(p);
  await p.click('.var:has-text("Incel")'); await p.click('.cta a.btn-pri');
  await sleep(400);
  expect('LACAK', !p.__requests.some(ext) && !(await p.evaluate(() => 'fbq' in window)), 'Konfigurasi kosong: tidak ada request ke Google Apps Script, Meta, atau Cloudflare Insights', p.__requests.filter(ext));
  await p.context().close();
  // Konfigurasi diisi (seperti setelah aktivasi): app.js dimodifikasi lewat route
  const src = fs.readFileSync(path.join(__dirname, '..', 'site-live', 'app.js'), 'utf8');
  const on = src.replace("LOG_URL: '',", "LOG_URL: 'https://script.google.com/macros/s/UJI/exec',")
    .replace("META_PIXEL_ID: '',", "META_PIXEL_ID: '123456789012345',").replace("CF_BEACON_TOKEN: '',", "CF_BEACON_TOKEN: 'tokenuji',");
  expect('LACAK', (on.match(/UJI|123456789012345|tokenuji/g) || []).length === 3, 'Fixture konfigurasi aktif berhasil dibuat');
  const q = await newPage();
  const csp = []; q.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text()); });
  const beacons = [];
  // Saat aktivasi, CSP di index.html diperluas persis seperti di docs/PANDUAN-META-PIXEL.md.
  const html = fs.readFileSync(path.join(__dirname, '..', 'site-live', 'index.html'), 'utf8');
  const guide = fs.readFileSync(path.join(__dirname, '..', 'docs', 'PANDUAN-META-PIXEL.md'), 'utf8');
  const activeCsp = (guide.match(/`(default-src 'self'; script-src[^`]+)`/) || [])[1];
  const htmlOn = html.replace(/(<meta http-equiv="Content-Security-Policy" content=")[^"]+/, (m, a) => a + activeCsp);
  await q.route((u) => u.pathname === '/', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: htmlOn }));
  await q.route('**/app.js*', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: on }));
  await q.route('https://script.google.com/**', (r) => { beacons.push(JSON.parse(r.request().postData() || '{}')); r.fulfill({ status: 200, body: 'ok' }); });
  await q.route('https://connect.facebook.net/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.__fbLoaded = true;' }));
  await q.route('https://static.cloudflareinsights.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.__cfLoaded = true;' }));
  await q.goto(base + '?utm_source=instagram'); await ready(q);
  await q.evaluate(() => { window.__fbCalls = []; const f = window.fbq; window.fbq = function () { window.__fbCalls.push([...arguments]); return f.apply(this, arguments); }; });
  await q.fill('#q', 'zz'); await sleep(200); await q.fill('#q', 'zzzz99'); await sleep(1900);
  await q.fill('#q', ''); await q.fill('#q', 'zzzz99'); await sleep(1900); // kata sama: tidak dicatat dua kali
  await q.fill('#q', 'iphone 11'); await sleep(1900);
  await q.goto(base + '?merek=iphone&tipe=11&utm_source=instagram'); await ready(q);
  await q.evaluate(() => { window.__fbCalls = []; const f = window.fbq; window.fbq = function () { window.__fbCalls.push([...arguments]); return f.apply(this, arguments); }; });
  await q.click('a:has-text("Konfirmasi harga ke owner")'); await sleep(200); // komplain tidak dihitung
  await q.click('.var:has-text("Incel")'); await q.click('.cta a.btn-pri'); await sleep(500);
  const st = await q.evaluate(() => ({ fb: !!window.__fbLoaded, cf: !!window.__cfLoaded, calls: window.__fbCalls.map((c) => c.slice(0, 2).join(':')) }));
  const kosong = beacons.filter((b) => b.jenis === 'cari_kosong'); const wa = beacons.filter((b) => b.jenis === 'klik_wa');
  expect('LACAK', kosong.length === 1 && kosong[0].kata === 'zzzz99' && kosong[0].sumber === 'instagram',
    'Pencarian tanpa hasil dicatat sekali ("zzzz99", sumber instagram); kata pendek dan pencarian yang ada hasilnya tidak dicatat', kosong);
  expect('LACAK', wa.length === 1 && wa[0].konteks === 'iphone 11' && !('text' in wa[0]) && Object.keys(wa[0]).sort().join() === 'halaman,jenis,konteks,sumber',
    'Klik WhatsApp dicatat dengan konteks tipe, tanpa isi pesan atau data pribadi', wa);
  expect('LACAK', st.calls.filter((c) => c === 'track:Contact').length === 1, 'Tautan "Konfirmasi harga ke owner" (komplain) tidak dihitung sebagai calon pelanggan', st.calls);
  expect('LACAK', st.fb && st.cf && st.calls.includes('track:Contact'), 'Meta Pixel dan Cloudflare Web Analytics dimuat; klik WhatsApp mengirim event Contact', st);
  expect('LACAK', csp.length === 0 && q.__errors.length === 0, 'Tanpa pelanggaran CSP dan tanpa error JS saat pelacakan aktif', { csp, errors: q.__errors });
  await q.goto(base + 'ganti-lcd-batam'); await q.click('a:has-text("Lihat harga semua tipe")'); await ready(q);
  await q.fill('#q', 'qqqq11'); await sleep(1900);
  const dari = beacons.filter((b) => b.kata === 'qqqq11').map((b) => b.sumber);
  expect('LACAK', JSON.stringify(dari) === '["/ganti-lcd-batam"]', 'Kunjungan dari halaman layanan tercatat dengan sumber halamannya', dari);
  await q.context().close();
  // Cloudflare menyisipkan skrip statistik sendiri di website live; selama pelacakan mati harus diblokir CSP.
  const c = await newPage(); let ran = 0;
  await c.route('https://static.cloudflareinsights.com/**', (r) => { ran++; r.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.__cfLoaded = true;' }); });
  await c.route((u) => u.pathname === '/', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html.replace('</body>', '<script defer src="https://static.cloudflareinsights.com/beacon.min.js/x"></script></body>') }));
  await c.goto(base); await ready(c); await sleep(300);
  expect('LACAK', ran === 0 && !(await c.evaluate(() => window.__cfLoaded)), 'Skrip statistik yang disisipkan Cloudflare tetap diblokir selama teks privasi belum disetujui');
  await c.context().close();
  rec('LACAK', 'LULUS', 'Layanan pihak ketiga diganti stub di uji; data sungguhan di Sheet dan Meta Test Events dicek pemilik setelah aktivasi.');
}

/* ---------- JUMLAH: jumlah HP yang sudah dikerjakan (Versi 3.8, ide pemilik 25 Des 2026) ---------- */
async function testCounts() {
  const load = async (reply, url = '?merek=iphone&tipe=11') => {
    const p = await newPage(); await p.route((u) => u.href.includes(COUNT_GID), reply);
    await p.goto(base + url); await ready(p); await p.waitForSelector('.svc'); return p;
  };
  const shown = (p) => p.$$eval('.svc', (e) => e.map((x) => x.querySelector('h2').textContent + ' | ' + (x.querySelector('.svc-count').hidden ? '' : x.querySelector('.svc-count').textContent)));
  const note = (p) => p.locator('li:has-text("Jumlah HP dihitung dari catatan service toko sejak November 2025.")').isVisible();
  // Catatan toko ditulis bebas: beda huruf, spasi, dan akhiran harus dijumlahkan ke layanan yang sama.
  const messy = COUNT_HEAD + ['"iPhone 11","Ganti LCD","30"', '"iphone 11 ","ganti lcd","4"', '"iPhone 11 Pro","Ganti LCD","9"', '"iphone 11","Anti Gores","2"',
    '"iPhone 11","Ganti Kamera Belakang","<b>5</b>"', '"","Ganti LCD","9"', '"iPhone 8","Bypass Server","3"', '"iphone 8","Bypass Biasa (2 Unit)","1"', '"iPhone 8","Bypass","15"', '"iPhone 8+","Bypass","7"',
    '"Xiaomi Redmi Note 9","Ganti Batrai","6"'].join('\n');
  const csv = (body) => (r) => r.fulfill({ status: 200, contentType: 'text/csv', headers: { 'access-control-allow-origin': '*' }, body });
  let p = await load(csv(messy)); await sleep(100);
  let s = await shown(p);
  expect('JUMLAH', s.includes('Ganti LCD | 34 HP sudah ganti LCD di sini'), 'iPhone 11 Ganti LCD menampilkan "34 HP sudah ganti LCD di sini" (penulisan berbeda dijumlahkan, iPhone 11 Pro tidak ikut)', s);
  expect('JUMLAH', s.filter((x) => !x.endsWith(' | ')).length === 1 && await note(p), 'Jumlah di bawah 3 dan baris rusak tidak ditampilkan; keterangan asal angka tampil di Bantuan', s);
  expect('JUMLAH', (await p.$eval('.svc h2', (e) => e.textContent)) === 'Ganti LCD' && (await p.$$eval('.svc', (e) => e.every((x) => x.getAttribute('aria-labelledby') === x.querySelector('h2').id))), 'Judul layanan tetap bersih untuk pembaca layar');
  await p.goto(base + '?merek=iphone&tipe=8'); await ready(p); await sleep(100);
  s = await shown(p);
  expect('JUMLAH', s.includes('Bypass | 19 HP sudah dikerjakan di sini'), 'Bypass, Bypass Server, dan Bypass Biasa digabung menjadi Bypass; catatan "iPhone 8+" tidak ikut terhitung sebagai iPhone 8', s);
  await p.context().close();
  for (const [name, reply] of [['Google menolak', (r) => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: 'x' })], ['tab dihapus, Google membalas tab harga', csv(CSV)], ['jaringan putus', (r) => r.abort('failed')], ['isi bukan tabel', csv('<html>masuk</html>')]]) {
    p = await load(reply); await sleep(100); s = await shown(p);
    expect('JUMLAH', s.every((x) => x.endsWith(' | ')) && !(await note(p)) && p.__errors.length === 0 && (await p.$$('.var')).length === 7, `Jumlah gagal dimuat (${name}): harga tetap tampil lengkap tanpa angka dan tanpa error`, { s, e: p.__errors });
    await p.context().close();
  }
  p = await load(async (r) => { await sleep(1200); await r.fulfill({ status: 200, contentType: 'text/csv', headers: { 'access-control-allow-origin': '*' }, body: messy }).catch(() => {}); });
  const early = await shown(p); await p.waitForSelector('.svc-count:not([hidden])', { timeout: 4000 });
  expect('JUMLAH', early.every((x) => x.endsWith(' | ')) && (await shown(p)).includes('Ganti LCD | 34 HP sudah ganti LCD di sini'), 'Harga tampil lebih dulu; angka yang datang terlambat menyusul tanpa muat ulang');
  await p.context().close();
  // Sumbernya tab di file publik, bukan file utama, dan tidak ada potret angka lama yang ikut dirilis.
  const src = fs.readFileSync(path.join(__dirname, '..', 'site-live', 'katalog.js'), 'utf8');
  const [price, count] = ['SHEET_CSV_URL', 'COUNT_CSV_URL'].map((k) => new URL(src.match(new RegExp(k + ": '([^']+)'"))[1]));
  expect('JUMLAH', count.pathname === price.pathname && count.search.includes(COUNT_GID) && !fs.existsSync(path.join(__dirname, '..', 'site-live', 'data')),
    'Jumlah dibaca langsung dari tab Jumlah_Service di file publik yang sama dengan harga', count.href);
}

/* ---------- KOREKSI: jawaban pemilik 26 Des 2026 untuk data yang keliru di Sheet ---------- */
async function testOwnerFix() {
  const card = async (rows, url, name) => {
    const p = await newPage(); await p.route((u) => u.href.includes('gid=0'), (r) => r.fulfill({ status: 200, contentType: 'text/csv', headers: { 'access-control-allow-origin': '*' }, body: HEADER + rows.join('\n') }));
    await p.goto(base + url); await ready(p); await p.waitForSelector('.svc');
    const t = await p.$$eval('.svc', (e, n) => e.filter((x) => x.querySelector('h2').textContent === n).map((x) => x.textContent.replace(/\s+/g, ' ')).join(), name);
    await p.context().close(); return t;
  };
  const note10 = (q) => [`"samsung","Note 10 Plus","Ganti LCD","${q}","Rp1.500.000","30 menit","7 hari"`];
  const ip11 = (con, cam) => [`"iphone","11","Connector Cas","Premium","Rp180.000","30 menit","${con}"`, `"iphone","11","Ganti Kamera Belakang","Premium","Rp350.000","60 menit","${cam}"`,
    '"iphone","12","Connector Cas","Premium","Rp180.000","30 menit","7 hari"', '"iphone","11","Ganti LCD","IPS","Rp300.000","30 menit","3 hari"'];
  let t = await card(note10('IPS'), '?merek=samsung&tipe=note+10+plus', 'Ganti LCD');
  expect('KOREKSI', /OLED/.test(t) && !/IPS/.test(t) && /1\.500\.000/.test(t) && /Garansi 7 hari/.test(t), 'Samsung Note 10 Plus Ganti LCD tampil OLED; harga dan garansi tidak berubah', t);
  t = await card(note10('Incel'), '?merek=samsung&tipe=note+10+plus', 'Ganti LCD');
  expect('KOREKSI', /Incel/.test(t) && !/OLED/.test(t), 'Setelah Sheet diubah, isi Sheet yang dipakai', t);
  for (const n of ['Connector Cas', 'Ganti Kamera Belakang']) {
    t = await card(ip11('3 hari', '30 hari'), '?merek=iphone&tipe=11', n);
    expect('KOREKSI', /Tanpa garansi/.test(t) && !/\d+ hari/.test(t), `iPhone 11 ${n} tampil "Tanpa garansi"`, t);
  }
  t = await card(ip11('14 hari', '30 hari'), '?merek=iphone&tipe=11', 'Connector Cas');
  expect('KOREKSI', /Garansi 14 hari/.test(t), 'Garansi baru di Sheet langsung dipakai', t);
  t = await card(ip11('3 hari', '30 hari'), '?merek=iphone&tipe=12', 'Connector Cas') + await card(ip11('3 hari', '30 hari'), '?merek=iphone&tipe=11', 'Ganti LCD');
  expect('KOREKSI', /Garansi 7 hari/.test(t) && /Garansi 3 hari/.test(t), 'Baris yang tidak disebut pemilik tetap mengikuti Sheet', t);
  const row = (b, m, l, g) => `"${b}","${m}","${l}","Premium","Rp80.000","30 menit","${g}"`;
  for (const [b, m, l] of [['redmi', 'Note 9', 'Connector Cas'], ['redmi', 'Note 9 Pro', 'Connector Cas'], ['vivo', 'Y91', 'Connector Cas'], ['iphone', '13', 'Ganti Kamera Belakang'], ['iphone', '13 mini', 'Ganti Kamera Belakang']]) {
    t = await card([row(b, m, l, '7 hari')], '?merek=' + b + '&tipe=' + encodeURIComponent(m.toLowerCase()), l);
    expect('KOREKSI', /Tanpa garansi/.test(t) && !/\d+ hari/.test(t), `${b} ${m} ${l} tampil "Tanpa garansi"`, t);
  }
}

/* ---------- GABUNG: satu HP dengan dua nama di Sheet (pemilik 26 Des 2026) ---------- */
async function testSameModel() {
  const r = (b, m, l, h) => `"${b}","${m}","${l}","Premium","${h}","30 menit","7 hari"`;
  const rows = [r('redmi', 'Note 11', 'Ganti Batrai', 'Rp200.000'), r('redmi', 'Note 11 4G', 'Ganti LCD', 'Rp300.000'), r('redmi', 'Note 11 Pro', 'Ganti LCD', 'Rp280.000'), r('redmi', 'Note 11S 4G', 'Ganti LCD', 'Rp310.000'),
    r('poco', 'M4 Pro', 'Ganti LCD', 'Rp300.000'), r('poco', 'M4 Pro 4G', 'Ganti Batrai', 'Rp200.000'), r('oppo', 'A57', 'Ganti LCD', 'Rp230.000'), r('oppo', 'A57 2022 4G', 'Ganti Batrai', 'Rp180.000')];
  const p = await newPage(); const cors = { 'access-control-allow-origin': '*' };
  await p.route((u) => u.href.includes('gid=0'), (x) => x.fulfill({ status: 200, contentType: 'text/csv', headers: cors, body: HEADER + rows.join('\n') }));
  await p.route((u) => u.href.includes(COUNT_GID), (x) => x.fulfill({ status: 200, contentType: 'text/csv', headers: cors, body: COUNT_HEAD + '"redmi note 11","ganti lcd","3"\n"oppo a57 2022 4g","ganti baterai","1"\n"oppo a57","ganti baterai","4"' }));
  const names = () => p.$$eval('.list .t', (e) => e.map((x) => x.firstChild.textContent));
  for (const [brand, old, full, lcd, bat] of [['redmi', 'note 11', 'Note 11 4G', '300.000', '200.000'], ['poco', 'm4 pro', 'M4 Pro 4G', '300.000', '200.000'], ['oppo', 'a57', 'A57 2022 4G', '230.000', '180.000']]) {
    const seen = [];
    for (const t of [old, full.toLowerCase()]) {
      await p.goto(base + '?merek=' + brand + '&tipe=' + encodeURIComponent(t)); await ready(p); await p.waitForSelector('.svc'); await sleep(60);
      seen.push((await p.textContent('h1')) + ' ' + (await p.$$eval('.svc', (e) => e.map((x) => x.textContent.replace(/\s+/g, ' ')).join(' / '))));
    }
    expect('GABUNG', seen[0] === seen[1] && seen[0].includes(full) && seen[0].includes(lcd) && seen[0].includes(bat), `${brand} ${full}: LCD dan baterai di satu halaman, tautan lama tetap terbuka`, seen);
    await p.goto(base + '?q=' + encodeURIComponent(brand + ' ' + old)); await ready(p); await sleep(60);
    const n = await names();
    expect('GABUNG', n[0].toLowerCase() === (brand + ' ' + full).toLowerCase() && n.filter((x) => x.toLowerCase() === n[0].toLowerCase()).length === 1, `Mencari "${brand} ${old}" menemukannya di urutan pertama, sekali saja`, n);
  }
  await p.goto(base + '?merek=redmi'); await ready(p); await p.waitForSelector('.list');
  expect('GABUNG', JSON.stringify(await names()) === JSON.stringify(['Note 11 4G', 'Note 11 Pro', 'Note 11S 4G']), 'Note 11 Pro dan Note 11S tidak ikut tergabung', await names());
  await p.goto(base + '?merek=redmi&tipe=note+11'); await ready(p); await p.waitForSelector('.svc-count:not([hidden])');
  const c1 = await p.textContent('.svc-count:not([hidden])');
  await p.goto(base + '?merek=oppo&tipe=a57'); await ready(p); await p.waitForSelector('.svc-count:not([hidden])');
  const c2 = await p.textContent('.svc-count:not([hidden])');
  expect('GABUNG', c1.includes('3 HP sudah ganti LCD') && c2.includes('5 HP sudah ganti baterai'), 'Jumlah service dari kedua nama dijumlahkan', [c1, c2]);
  await p.context().close();
}

/* ---------- CARI: bahasa sehari-hari, salah ketik, dan data yang dirapikan (Versi 3.8) ---------- */
async function testSearchTalk() {
  const p = await newPage(); await p.goto(base); await ready(p);
  const rows = async (q) => { await p.fill('#q', q); await sleep(40); return p.$$eval('.list .li', (e) => e.map((x) => x.querySelector('.t').firstChild.textContent + ' | ' + x.querySelector('.s').textContent)); };
  const cases = [
    ['harga lcd iphone 11', 'iPhone 11 | Ganti LCD · Rp 300.000'], ['service lcd ipon 11', 'iPhone 11 | Ganti LCD · Rp 300.000'], ['berapa ganti lcd ip11 bang', 'iPhone 11 | Ganti LCD · Rp 300.000'],
    ['lcd original iphone 11', 'iPhone 11 | Ganti LCD · Rp 300.000'], ['layar pecah iphone 11', 'iPhone 11 | Ganti LCD · Rp 300.000'], ['tempered glass iphone 11', 'iPhone 11 | Anti Gores'],
    ['opo a77s', 'Oppo A77S'], ['samsul a10', 'Samsung A10'], ['sm a10', 'Samsung A10'], ['hp redmi note 9', 'Redmi Note 9'], ['xiomi redmi note 9', 'Redmi Note 9'], ['xiaomi note 9', 'Redmi Note 9'],
    ['lupa icloud', 'iPhone 7 plus | Bypass · Rp 60.000'], ['hello iphone', 'iPhone 7 plus | Bypass · Rp 60.000'], ['incel samsung a50s', 'Samsung A50S | Ganti LCD Incel'],
  ];
  const bad = [];
  for (const [q, first] of cases) { const r = await rows(q); if (!r[0] || !r[0].startsWith(first)) bad.push([q, r.slice(0, 2)]); }
  expect('CARI', !bad.length, cases.length + ' ketikan sehari-hari dan salah ketik menemukan harga yang benar di urutan pertama', bad);
  let r = await rows('mati total iphone 11');
  expect('CARI', r[0] === 'iPhone 11 | Layanan yang dicari belum tercantum' && /belum tercantum/.test(await p.textContent('#q-status')) && await p.locator('.helpcard:has-text("mati total iphone 11")').isVisible(),
    'Layanan yang belum ada harganya: tipe HP tetap tampil, dijelaskan belum tercantum, dengan ajakan bertanya', r);
  r = await rows('iphone 99');
  expect('CARI', r.length === 0 && await p.locator('h2:has-text("belum tercantum")').isVisible(), 'Tipe yang memang tidak ada tetap "belum tercantum", tidak diganti tipe lain', r);
  r = await rows('samsung a50s');
  expect('CARI', /^Samsung A50S \| LCD mulai Rp [\d.]+$/.test(r[0]), 'Hasil tipe langsung menampilkan harga LCD ("mulai" bila lebih dari satu pilihan)', r);
  r = await rows('iphone 11');
  expect('CARI', r[0] === 'iPhone 11 | LCD Rp 300.000 · 6 layanan', 'iPhone 11 menampilkan harga LCD dan jumlah layanan', r);
  // Data yang dirapikan: Xiaomi "Redmi Note 9" bergabung ke Redmi "Note 9"
  await p.goto(base + '?merek=xiaomi&tipe=redmi+note+9'); await ready(p);
  const d = await p.evaluate(() => ({ h1: document.querySelector('.dev h1').textContent, svc: [...document.querySelectorAll('.svc h2')].map((x) => x.textContent) }));
  expect('CARI', d.h1 === 'Redmi Note 9' && d.svc.length > 1 && d.svc.includes('Backdoor/Backglass'), 'Tautan lama Xiaomi "Redmi Note 9" membuka Redmi Note 9 dengan layanan dari kedua merek', d);
  await p.goto(base + '?merek=xiaomi'); await ready(p);
  expect('CARI', !(await p.$$eval('.list .t', (e) => e.map((x) => x.textContent))).some((x) => /redmi/i.test(x)), 'Redmi Note 9 tidak lagi muncul di bawah Xiaomi');
  await p.context().close();
}

/* ---------- STABIL: halaman tidak melompat, status toko terbaca (Versi 3.8) ---------- */
async function testStability() {
  for (const [name, url, vp] of [['beranda 390', '', { width: 390, height: 844 }], ['detail 390', '?merek=iphone&tipe=11', { width: 390, height: 844 }], ['beranda 1440', '', { width: 1440, height: 900 }]]) {
    const p = await newPage({ viewport: vp });
    await p.route('https://docs.google.com/**', async (r) => { await sleep(900); await r.fulfill({ status: 200, contentType: 'text/csv', headers: { 'access-control-allow-origin': '*' }, body: CSV }).catch(() => {}); });
    await p.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
    await p.goto(base + url); await sleep(300); await ready(p); await sleep(500);
    const cls = await p.evaluate(() => window.__cls);
    expect('STABIL', cls < 0.05, `Lompatan halaman saat harga dimuat (${name}): ${cls.toFixed(3)} (batas baik Google 0,1)`);
    await p.context().close();
  }
  for (const [name, time] of [['tutup', '2026-12-25T15:00:00Z'], ['buka', '2026-12-25T08:00:00Z']]) {
    const p = await newPage(); await p.clock.setFixedTime(new Date(time)); await p.goto(base); await ready(p);
    const c = await p.evaluate(() => {
      const el = document.querySelector('.open-status .txt'); const [r, g, b] = getComputedStyle(el).color.match(/\d+/g).map(Number);
      const lum = (v) => { const k = v.map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2]; };
      const bg = [36, 50, 73]; // navy kartu ditambah lapisan kapsul, perkiraan paling terang
      return { text: el.textContent, ratio: (lum([r, g, b]) + 0.05) / (lum(bg) + 0.05) };
    });
    expect('STABIL', c.text.toLowerCase().startsWith(name) && c.ratio >= 4.5, `Tulisan status toko saat ${name} terbaca jelas (kontras ${c.ratio.toFixed(1)}:1, minimal 4,5:1)`, c);
    await p.context().close();
  }
}

/* ---------- HARGA: halaman harga per tipe untuk Google (Versi 4.0, Paket 2, 26 Des 2026) ---------- */
const BUKA = (t) => t.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
async function testPricePages() {
  const p = await newPage(); const errs = []; p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const r = await p.goto(base + 'harga/iphone-11');
  const v = await p.evaluate(() => {
    const ld = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
    return { h1: document.querySelector('h1').textContent, title: document.title, canon: document.querySelector('link[rel=canonical]').href, desc: document.querySelector('meta[name=description]').content,
      ld: ld.map((x) => x['@type']).join(), offers: ld[0].offers.length, lcd: ld[0].offers.find((o) => /LCD/.test(o.name)), counts: [...document.querySelectorAll('.svc-count')].map((x) => x.textContent), wide: document.documentElement.scrollWidth > innerWidth,
      wa: new URL(document.querySelector('.var').href).searchParams.get('text'), cta: Math.round(document.querySelector('.acts.utama .btn-pri').getBoundingClientRect().height), text: document.body.innerText };
  });
  expect('HARGA', r.status() === 200 && v.h1 === 'Harga Service iPhone 11 di Batam' && v.title === 'Harga Ganti LCD & Service iPhone 11 di Batam | BERKAH CELL' && v.canon === 'https://berkahcellbatam.com/harga/iphone-11'
    && v.ld === 'Service,BreadcrumbList' && v.lcd.price === 300000 && v.lcd.priceCurrency === 'IDR' && !v.wide && !errs.length && !/servis/i.test(v.text), '/harga/iphone-11: judul, canonical, data terstruktur dengan harga; tanpa galat dan tanpa gulir ke samping', { ...v, text: undefined, errs });
  expect('HARGA', JSON.stringify(v.counts) === JSON.stringify(['51 HP sudah ganti LCD di sini']) && v.desc.includes('51 HP sudah ganti LCD di sini') && v.text.includes('sejak November 2025') && v.desc.length <= 160,
    'Jumlah service tampil di halaman dan di keterangan untuk Google (maks. 160 huruf); jumlah di bawah 3 tidak tampil', { c: v.counts, d: v.desc });
  expect('HARGA', v.cta <= 56, 'Tombol WhatsApp satu baris di layar 390', v.cta);
  await shot(p, 'harga-iphone-11-390', true);
  // Isi harus sama dengan halaman detail di website utama
  const baca = () => p.$$eval('.var', (e) => e.map((x) => [x.querySelector('.q') ? x.querySelector('.q').textContent : '', x.querySelector('.price').textContent, x.querySelector('.sub').textContent.trim()].join(' | ')));
  const contoh = ['iphone|11|iphone-11', 'samsung|a50s|samsung-a50s', 'redmi|note 9|redmi-note-9', 'iphone|7 plus|iphone-7-plus', 'vivo|y91|vivo-y91', 'oppo|a77s|oppo-a77s'];
  const beda = [];
  for (const c of contoh) {
    const [b, t, slug] = c.split('|');
    await p.goto(base + 'harga/' + slug); const a = await baca();
    await p.goto(base + '?merek=' + b + '&tipe=' + encodeURIComponent(t)); await ready(p); await p.waitForSelector('.svc');
    const d = await baca(); const canon = await p.$eval('link[rel=canonical]', (e) => e.getAttribute('href'));
    if (!a.length || JSON.stringify(a) !== JSON.stringify(d) || canon !== 'https://berkahcellbatam.com/harga/' + slug) beda.push({ c, a, d, canon });
  }
  expect('HARGA', !beda.length, contoh.length + ' tipe: kualitas, harga, estimasi, dan garansi sama persis dengan halaman detail, dan detail menunjuk ke /harga/<tipe>', beda);
  await p.click('.var:has-text("Rp")'); await p.waitForSelector('.cta a.btn-pri');
  const waDetail = decodeWa(await p.$eval('.cta a.btn-pri', (e) => e.href)).text;
  await p.goto(base + 'harga/oppo-a77s');
  expect('HARGA', decodeWa(await p.$eval('.var', (e) => e.href)).text === waDetail, 'Pesan WhatsApp dari halaman harga sama dengan website', waDetail);
  await p.goto(base); await ready(p);
  const home = await p.$eval('link[rel=canonical]', (e) => e.href); await p.goto(base + '?bantuan=1'); await ready(p);
  expect('HARGA', home === 'https://berkahcellbatam.com/' && !(await p.$('link[rel=canonical]')), 'Beranda menunjuk ke alamat utama');
  // Dari beranda sampai halaman tipe
  await p.goto(base); await ready(p); await p.click('.ftr a[href="/harga"]'); await p.waitForSelector('.merek');
  const d = await p.evaluate(() => ({ h1: document.querySelector('h1').textContent, m: document.querySelector('.dev .m').textContent, n: document.querySelectorAll('.lain .li').length, chips: document.querySelectorAll('.merek a').length, bad: [...document.querySelectorAll('.merek a')].filter((a) => !document.getElementById(a.getAttribute('href').slice(1))).length, wide: document.documentElement.scrollWidth > innerWidth }));
  await shot(p, 'harga-daftar-390');
  expect('HARGA', d.h1 === 'Harga Service HP di Batam per Tipe' && d.m === '110 tipe tercatat' && d.n === 110 && d.chips === 10 && !d.bad && !d.wide, '/harga dari footer beranda: 110 tipe, 10 merek, semua tautan merek berfungsi', d);
  await p.fill('#q', 'iphone 11'); await p.click('.svc-go'); await p.waitForSelector('.list .li');
  expect('HARGA', new URL(p.url()).search === '?q=iphone+11', 'Kolom cari di /harga membuka hasil pencarian di beranda');
  await p.goto(base + 'harga'); await p.click('.li:has-text("iPhone 11 Pro Max")'); await p.waitForSelector('.svc');
  expect('HARGA', new URL(p.url()).pathname === '/harga/iphone-11-pro-max' && (await p.textContent('h1')).includes('iPhone 11 Pro Max'), 'Klik satu tipe membuka halamannya');
  await p.context().close();
  // katalog.js gagal diunduh: halaman utama tetap memberi jalan ke WhatsApp
  const g = await newPage(); await g.route('**/katalog.js*', (x) => x.abort()); await g.goto(base); await sleep(150);
  expect('HARGA', /belum berhasil dimuat/.test(await g.textContent('#main')) && await g.locator('.ftr a[href^="https://wa.me/"]').isVisible() && !g.__errors.length, 'Bila katalog.js gagal diunduh, beranda menjelaskan dan WhatsApp tetap ada', g.__errors);
  await g.context().close();
}
async function testPriceWorker() {
  const minta = async (w, path, host = 'berkahcellbatam.com', opt) => { const r = await w(new Request('https://' + host + path, opt)); return { s: r.status, h: r.headers, t: await r.text() }; };
  const w = await buatWorker(sheetUji);
  // Semua tipe di data punya halaman yang benar dan masuk sitemap
  const peta = await minta(w, '/sitemap-harga.xml'); const alamat = [...peta.t.matchAll(/<loc>https:\/\/berkahcellbatam\.com([^<]+)<\/loc>/g)].map((x) => x[1]);
  const rusak = []; const judul = new Set();
  for (const a of alamat) {
    const r = await minta(w, a); const t = (r.t.match(/<title>(.*?)<\/title>/) || [])[1]; const ld = JSON.parse(r.t.match(/ld\+json">([\s\S]*?)<\/script>/)[1]);
    if (r.s !== 200 || judul.has(t) || !r.t.includes(`<link rel="canonical" href="https://berkahcellbatam.com${a}">`) || /undefined|NaN|\[object|null/.test(BUKA(r.t)) || !ld['@graph'].length) rusak.push(a);
    judul.add(t);
  }
  expect('HARGA', alamat.length === 111 && new Set(alamat).size === 111 && !rusak.length && /xml/.test(peta.h.get('content-type')), 'Sitemap memuat /harga dan 110 tipe; semuanya terbuka dengan judul yang unik', { n: alamat.length, rusak });
  const robots = fs.readFileSync(path.join(__dirname, '..', 'site-live', 'robots.txt'), 'utf8');
  expect('HARGA', robots.includes('Sitemap: https://berkahcellbatam.com/sitemap-harga.xml'), 'robots.txt menunjuk ke sitemap harga');
  // Penulisan lain dialihkan ke satu alamat resmi
  const alih = [];
  for (const [dari, ke] of [['/harga/', '/harga'], ['/harga/iphone-11/', '/harga/iphone-11'], ['/harga/iPhone-11', '/harga/iphone-11'], ['/harga/iphone11', '/harga/iphone-11'], ['/harga/iphone%2011', '/harga/iphone-11'], ['/harga/xiaomi-redmi-note-9', '/harga/redmi-note-9'], ['/harga/iphone-11/?utm_source=wa', '/harga/iphone-11?utm_source=wa']]) {
    const r = await minta(w, dari); if (r.s !== 301 || r.h.get('location') !== 'https://berkahcellbatam.com' + ke) alih.push([dari, r.s, r.h.get('location')]);
  }
  const www = await minta(w, '/harga/iphone-11', 'www.berkahcellbatam.com');
  expect('HARGA', !alih.length && www.s === 301 && www.h.get('location') === 'https://berkahcellbatam.com/harga/iphone-11', 'Huruf besar, tanpa spasi, garis miring, nama Xiaomi, dan www dialihkan ke satu alamat', { alih, www: www.h.get('location') });
  const kosong = await Promise.all(['/harga/iphone-99', '/harga/%E0%A4%A', '/harga/---', '/harga/iphone-11/lcd', '/harga/<script>'].map((x) => minta(w, x)));
  expect('HARGA', kosong.every((x) => x.s === 404 && x.t.includes('tidak ditemukan')), 'Tipe yang tidak ada dan alamat rusak membalas 404', kosong.map((x) => x.s));
  const utama = await minta(w, '/harga/iphone-11'); const pratinjau = await minta(w, '/harga/iphone-11', 'x.workers.dev');
  expect('HARGA', !utama.h.has('x-robots-tag') && pratinjau.h.get('x-robots-tag') === 'noindex' && ['x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy', 'strict-transport-security'].every((k) => utama.h.has(k)) && /script-src 'none'/.test(utama.t),
    'Header keamanan lengkap; alamat pratinjau tidak ikut masuk Google');
  const hdrs = fs.readFileSync(path.join(__dirname, '..', 'site-live', '_headers'), 'utf8').split('\n').filter((x) => /^\s+\S+:/.test(x)).map((x) => x.trim().split(/:\s*(.*)/));
  expect('HARGA', hdrs.length === 5 && hdrs.every(([k, val]) => utama.h.get(k) === val), 'Header keamanan sama dengan halaman lain (_headers)', hdrs);
  const kepala = await minta(w, '/harga/iphone-11', undefined, { method: 'HEAD' }); const kirim = await minta(w, '/harga', undefined, { method: 'POST' });
  expect('HARGA', kepala.s === 200 && kepala.t === '' && kirim.s === 405, 'HEAD tanpa isi; selain GET ditolak');
  // Data aneh dari Sheet tidak pernah menjadi HTML
  const jahat = HEADER + ['"iphone","<img src=x onerror=alert(1)>","Ganti <b>LCD</b>","\'\"\"IPS","Rp0","</script><script>1","\"\" onclick=1"', '"vivo","Y1","Ganti LCD","","Rp 1.500.000","","Tidak Ada"', '"vivo","Y1+","Ganti LCD","","Rp 1.500.000","",""', '"vivo","Y1 Plus","Ganti LCD","","Rp 1.600.000","",""'].join('\n');
  const wj = await buatWorker(async (u) => new Response(u.includes(COUNT_GID) ? COUNT_HEAD : jahat));
  const pj = await minta(wj, '/sitemap-harga.xml'); const aj = [...pj.t.matchAll(/<loc>https:\/\/berkahcellbatam\.com([^<]+)<\/loc>/g)].map((x) => x[1]);
  const isi = await Promise.all(aj.map((a) => minta(wj, a)));
  expect('HARGA', aj.length === 5 && new Set(aj).size === 5 && isi.every((x) => x.s === 200 && !/<img src=x|<b>LCD|<script>1|" onclick=1/.test(x.t)) && isi.some((x) => x.t.includes('Tanyakan harga')), 'Teks aneh dari Sheet tampil sebagai teks; harga kosong menjadi "Tanyakan harga"; alamat kembar tetap terpisah', aj);
  // Google gagal
  for (const [nama, sheet] of [['jaringan putus', async () => { throw new Error('x'); }], ['Google menolak', async () => new Response('x', { status: 429 })], ['halaman login', async () => new Response(LOGIN_HTML)], ['tabel kosong', async () => new Response(HEADER)]]) {
    const r = await minta(await buatWorker(sheet), '/harga/iphone-11');
    expect('HARGA', r.s === 503 && r.h.get('retry-after') === '300' && /no-store/.test(r.h.get('cache-control')) && r.t.includes('https://wa.me/6289625050525') && r.t.includes('noindex'), `Sheet gagal (${nama}): 503 "coba lagi nanti" dengan tombol WhatsApp, bukan halaman kosong`, r.s);
  }
  const tanpa = await minta(await buatWorker(async (u) => { if (u.includes(COUNT_GID)) throw new Error('x'); return new Response(CSV); }), '/harga/iphone-11');
  expect('HARGA', tanpa.s === 200 && tanpa.t.includes('Rp 300.000') && !tanpa.t.includes('HP sudah'), 'Tab jumlah gagal: harga tetap tampil tanpa angka');
  // Salinan: dipakai ulang 5 menit, diperbarui sesudahnya, dan jadi cadangan 24 jam saat Google gagal
  const simpan = new Map(); const asli = globalThis.caches; const sekarang = Date.now; let jam = sekarang(); let ambil = 0; let mode = 'ok';
  Object.defineProperty(globalThis, 'caches', { configurable: true, writable: true, value: { default: { 
    // Seperti Cloudflare: salinan hilang sendiri setelah max-age
    match: async (k) => { const e = simpan.get(k); return e && jam < e.habis ? e.x.clone() : undefined; },
    put: async (k, x) => { simpan.set(k, { x, habis: jam + 1000 * Number(x.headers.get('cache-control').match(/max-age=(\d+)/)[1]) }); } } } });
  Date.now = () => jam;
  try {
    const sheet = async (u) => { ambil++; if (mode === 'mati') throw new Error('x'); return new Response(u.includes(COUNT_GID) ? COUNT_UJI : mode === 'baru' ? CSV.replace(/Rp\s?300\.?000/g, 'Rp310.000') : CSV); };
    const lcd = async () => { const r = await minta(await buatWorker(sheet), '/harga/iphone-11'); return r.s + ' ' + (r.t.match(/Ganti LCD iPhone 11 Rp [\d.]+/) || [])[0]; }; // Worker baru setiap kali: hanya salinan yang dipakai bersama
    const hasil = [await lcd(), await lcd()]; const n1 = ambil; mode = 'baru'; hasil.push(await lcd()); jam += 6 * 60 * 1000; hasil.push(await lcd()); mode = 'mati'; jam += 60 * 60 * 1000; hasil.push(await lcd());
    // Worker yang tetap hidup dan mulai dari salinan berumur 4 menit tidak boleh menahan harga lama lebih dari 5 menit
    mode = 'ok'; jam += 60 * 60 * 1000; await lcd(); mode = 'baru'; jam += 4 * 60 * 1000; const tetap = await buatWorker(sheet);
    const tampil = async () => ((await minta(tetap, '/harga/iphone-11')).t.match(/Ganti LCD iPhone 11 (Rp [\d.]+)/) || [])[1];
    const umur = [await tampil()]; jam += 70 * 1000; umur.push(await tampil());
    // Halaman jadi dipakai ulang tanpa mengubah jawaban yang dilihat pengunjung
    const x1 = await minta(tetap, '/harga/iphone-11'); const n2 = ambil; const x2 = await minta(await buatWorker(sheet), '/harga/iphone-11');
    expect('HARGA', x1.t === x2.t && x1.s === x2.s && ambil === n2 && JSON.stringify([...x1.h]) === JSON.stringify([...x2.h]) && [...simpan.keys()].some((k) => k.includes('/__halaman/')), 'Halaman yang sudah jadi disimpan dan dijawab ulang sama persis tanpa membaca Sheet', [[...x1.h], [...x2.h]]);
    expect('HARGA', umur.join() === 'Rp 300.000,Rp 310.000', 'Worker yang terus hidup juga tidak menahan harga lama lebih dari 5 menit', umur);
    expect('HARGA', n1 === 2 && hasil.map((x) => x.replace('Ganti LCD iPhone 11 ', '')).join() === '200 Rp 300.000,200 Rp 300.000,200 Rp 300.000,200 Rp 310.000,200 Rp 310.000', 'Harga baru di Sheet tampil paling lama 5 menit kemudian; saat Google gagal, harga terakhir tetap tampil', { n1, hasil });
  } finally { Date.now = sekarang; Object.defineProperty(globalThis, 'caches', { configurable: true, writable: true, value: asli }); }
  const kode = ['harga.mjs', 'index.mjs'].map((f) => fs.readFileSync(path.join(__dirname, '..', 'worker', f), 'utf8')).join();
  expect('HARGA', !/harga_modal|1XliPDpr5B6P03NsWQmt|1EOepUJSJ6TG6OnsozPByO4xYp1z/i.test(kode + utama.t) && !/docs\.google\.com/.test(utama.t), 'Worker tidak menyentuh file utama atau Cash_In, dan halaman tidak memuat alamat Sheet');
}

run().catch((e) => { console.error(e); process.exitCode = 2; });
