/* BERKAH CELL — data dan aturan harga yang dipakai bersama.
 * Dimuat oleh app.js (browser) dan worker/harga.mjs (halaman /harga/<tipe>), supaya harga, garansi,
 * koreksi pemilik, dan jumlah service selalu sama di keduanya. Tidak menyentuh DOM dan jaringan.
 */
((root) => {
  'use strict';

  const CONFIG = {
    // File publik "Berkah Cell - Harga Publik (website)": hanya kolom pelanggan,
    // disalin dari file utama lewat IMPORTRANGE. JANGAN arahkan ke file utama.
    SHEET_CSV_URL: 'https://docs.google.com/spreadsheets/d/1mgN8N15Tu-KvNLs2IblKTKVbbtoIiaPOBd-MiFoL5gA/gviz/tq?tqx=out:csv&gid=0',
    WA_NUMBER: '6289625050525', // satu nomor toko untuk service dan komplain (PRD v0.4)
    WA_DISPLAY: '0896-2505-0525',
    // Data toko dari pemilik (6 Okt 2026). Harus sama dengan footer dan JSON-LD di index.html.
    // Kosongkan (null) untuk menyembunyikan blok toko.
    STORE: {
      address: 'Avava Jodoh, Lantai Dasar, Batam',
      hours: 'Setiap hari, 11.00–20.00 WIB',
      mapsUrl: 'https://maps.app.goo.gl/9f942hFJcCKjUKnj9',
      // Jam yang sama dalam bentuk data, untuk status "Buka sekarang" (setiap hari, WIB).
      open: '11:00', close: '20:00', tz: 'Asia/Jakarta',
    },
    // Jumlah HP yang sudah dikerjakan per tipe dan layanan (ide pemilik 25 Des 2026), dihitung dari
    // seluruh catatan service toko berstatus "Diambil". Kolom: Tipe, Layanan, Jumlah. Kosong = fitur mati.
    // Tab "Jumlah_Service" di file publik yang sama, terisi otomatis oleh rumus (26 Des 2026).
    // Hanya angka gabungan: tanpa harga, modal, teknisi, atau data pelanggan.
    COUNT_CSV_URL: 'https://docs.google.com/spreadsheets/d/1mgN8N15Tu-KvNLs2IblKTKVbbtoIiaPOBd-MiFoL5gA/gviz/tq?tqx=out:csv&headers=1&gid=260526',
    COUNT_MIN: 3, // jumlah di bawah ini tidak ditampilkan
    COUNT_SINCE: 'November 2025', // catatan pertama 26 Nov 2025, buku lama digabung 26 Des 2026
  };

  // Nama tampilan merek, sama dengan daftar bot Telegram (Price List Manager).
  const BRAND_DISPLAY = {
    iphone: 'iPhone', samsung: 'Samsung', oppo: 'Oppo', vivo: 'Vivo', xiaomi: 'Xiaomi',
    redmi: 'Redmi', poco: 'Poco', realme: 'Realme', infinix: 'Infinix', tecno: 'Tecno',
    itel: 'Itel', honor: 'Honor', huawei: 'Huawei', asus: 'Asus', nokia: 'Nokia', sony: 'Sony',
    motorola: 'Motorola', lenovo: 'Lenovo', 'google pixel': 'Google Pixel', nothing: 'Nothing',
    oneplus: 'OnePlus',
  };
  // Keputusan pemilik 6 Okt 2026: "Xiomi" ditampilkan sebagai Xiaomi; Redmi & Poco tetap terpisah.
  const BRAND_ALIAS = { xiomi: 'xiaomi' };
  // Ejaan layanan yang dirapikan saat ditampilkan (pemilik 25 Des 2026); isi Sheet tidak diubah.
  const SERVICE_DISPLAY = { 'ganti batrai': 'Ganti Baterai', 'papan/flexibel cas': 'Papan/Fleksibel Cas' };
  const SERVICE_ICONS = [
    [['lcd', 'layar', 'touchscreen', 'kaca'], 'screen'],
    [['batrai', 'baterai', 'battery'], 'battery'],
    [['kamera', 'camera'], 'camera'],
    [['cas', 'charger', 'connector', 'konektor', 'fleksibel'], 'plug'],
    [['backdoor', 'backglass', 'housing'], 'back'],
    [['anti gores', 'antigores'], 'layers'],
    [['tombol'], 'btn'],
    [['speaker'], 'speaker'],
    [['kunci', 'bypass'], 'lock'],
  ];

  /* ================= Data ================= */
  const clean = (s) => String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim();
  const lower = (s) => clean(s).toLowerCase();
  const compact = (s) => s.replace(/[^a-z0-9]/g, '');
  const collator = new Intl.Collator('id', { numeric: true, sensitivity: 'base' });
  const byModel = (x, y) => collator.compare(x.sortKey, y.sortKey);

  function parseCSV(text) {
    const rows = []; let row = []; let cur = ''; let inQ = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQ) {
        if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') inQ = false;
        else cur += c;
      } else if (c === '"') inQ = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (c !== '\r') cur += c;
    }
    if (cur.length || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }

  function brandKeyOf(raw) { const k = lower(raw); return BRAND_ALIAS[k] || k; }
  // Merek dan tipe yang dirapikan: "Xiaomi | Redmi Note 9" menjadi "Redmi | Note 9", supaya layanan
  // satu HP tidak terpecah di dua merek. Dipakai juga untuk tautan lama.
  // Satu HP yang tercatat dengan dua nama (pemilik 26 Des 2026). Nama lengkap yang dipakai, supaya tidak
  // tertukar dengan versi lain yang layarnya berbeda (Note 11 5G, M4 Pro 5G, A57 lama).
  const SAME_MODEL = { 'redmi|note 11': 'Note 11 4G', 'poco|m4 pro': 'M4 Pro 4G', 'oppo|a57': 'A57 2022 4G' };
  function canonical(brandRaw, modelRaw) {
    let brand = brandKeyOf(brandRaw); let model = clean(modelRaw);
    if (brand === 'xiaomi') brand = ['redmi', 'poco'].find((b) => lower(model).startsWith(b + ' ')) || brand;
    if (lower(model).startsWith(brand + ' ')) model = model.slice(brand.length + 1);
    return { brand, model: SAME_MODEL[brand + '|' + lower(model)] || model };
  }
  const serviceName = (raw) => SERVICE_DISPLAY[lower(raw)] || raw;
  function brandNameOf(key) {
    return BRAND_DISPLAY[key] || key.replace(/(^|\s)\S/g, (m) => m.toUpperCase());
  }
  function parsePrice(raw) {
    const s = clean(raw);
    const t = s.replace(/^rp\.?\s*/i, '').replace(/\s+/g, '');
    if (/^\d{1,3}([.,]\d{3})+$/.test(t) || /^\d+$/.test(t)) {
      const value = Number(t.replace(/[.,]/g, ''));
      if (value > 0) return { ok: true, value, raw: s };
    }
    return { ok: false, value: null, raw: s }; // kosong, nol, atau format tidak dikenal
  }
  function formatRp(v) { return 'Rp ' + String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function formatRpCompact(v) { return 'Rp' + String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function kualitasInfo(raw) {
    const k = lower(raw);
    if (!k || k === 'tidak ada') return { kind: 'none', text: '' };
    if (k === 'jasa') return { kind: 'jasa', text: 'Jasa service' };
    return { kind: 'quality', text: clean(raw) };
  }
  function garansiText(raw) {
    const k = lower(raw);
    if (!k) return 'Garansi: tanyakan ke toko';
    if (k === 'tidak ada') return 'Tanpa garansi';
    return 'Garansi ' + clean(raw);
  }
  function upperCount(s) { return (s.match(/[A-Z]/g) || []).length; }

  // Jawaban pemilik 26 Des 2026 untuk data yang keliru di Sheet (konektor dan kamera semua tipe tanpa
  // garansi; daftar ini semua baris yang ada saat itu). Tiap koreksi hanya berlaku selama
  // Sheet masih berisi nilai lama persis itu; begitu Sheet diubah, isi Sheet yang dipakai.
  const OWNER_FIX = [
    { row: 'samsung|note 10 plus|ganti lcd', col: 'kualitas', from: 'ips', to: 'OLED' },
    { row: 'iphone|11|connector cas', col: 'gar', from: '3 hari', to: 'Tidak Ada' },
    { row: 'redmi|note 9|connector cas', col: 'gar', from: '7 hari', to: 'Tidak Ada' },
    { row: 'redmi|note 9 pro|connector cas', col: 'gar', from: '7 hari', to: 'Tidak Ada' },
    { row: 'vivo|y91|connector cas', col: 'gar', from: '7 hari', to: 'Tidak Ada' },
    { row: 'iphone|11|ganti kamera belakang', col: 'gar', from: '30 hari', to: 'Tidak Ada' },
    { row: 'iphone|13|ganti kamera belakang', col: 'gar', from: '7 hari', to: 'Tidak Ada' },
    { row: 'iphone|13 mini|ganti kamera belakang', col: 'gar', from: '7 hari', to: 'Tidak Ada' },
  ];
  function buildCatalog(rows) {
    const header = (rows[0] || []).map(lower);
    const col = (n) => header.indexOf(n);
    const ci = {
      brand: col('brand'), model: col('model'), layanan: col('layanan'), kualitas: col('kualitas'),
      harga: col('harga_jual'), est: col('estimasi_waktu') >= 0 ? col('estimasi_waktu') : col('estimasi'), gar: col('garansi'),
    };
    const issues = [];
    const brands = new Map();
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const get = (k) => (ci[k] >= 0 && r[ci[k]] !== undefined ? clean(r[ci[k]]) : '');
      const brandRaw = get('brand'); const modelCell = get('model'); const layanan = serviceName(get('layanan'));
      if (!brandRaw && !modelCell && !layanan) continue;
      if (!brandRaw || !modelCell || !layanan) { issues.push({ type: 'baris-tidak-lengkap', line: i + 1 }); continue; }
      const { brand: bKey, model: modelRaw } = canonical(brandRaw, modelCell);
      const moved = bKey !== brandKeyOf(brandRaw);
      if (moved) issues.push({ type: 'merek-dipindah', line: i + 1, dari: brandRaw + ' ' + modelCell, ke: bKey + ' ' + modelRaw });
      let b = brands.get(bKey);
      if (!b) { b = { key: bKey, name: brandNameOf(bKey), raw: new Set(), models: new Map() }; brands.set(bKey, b); }
      if (!moved) b.raw.add(lower(brandRaw));
      const mKey = modelRaw.toLowerCase();
      let m = b.models.get(mKey);
      if (!m) { m = { key: mKey, brand: b, spellings: new Map(), rows: [] }; b.models.set(mKey, m); }
      m.spellings.set(modelRaw, (m.spellings.get(modelRaw) || 0) + 1);
      const fixed = (c) => {
        const v = get(c); const f = OWNER_FIX.find((x) => x.col === c && x.row === bKey + '|' + mKey + '|' + lower(layanan) && x.from === lower(v));
        if (f) issues.push({ type: 'dikoreksi-website', line: i + 1, dari: v, ke: f.to });
        return f ? f.to : v;
      };
      const kualitas = fixed('kualitas'); const gar = fixed('gar');
      m.rows.push({
        line: i + 1, layanan, kualitasRaw: kualitas, kualitas: kualitasInfo(kualitas),
        price: parsePrice(get('harga')), est: get('est'), garansiRaw: gar, garansi: garansiText(gar),
      });
    }
    const models = [];
    for (const b of brands.values()) {
      for (const m of b.models.values()) {
        let best = null;
        for (const [name, n] of m.spellings) {
          if (!best || n > best.n || (n === best.n && upperCount(name) > upperCount(best.name))) best = { name, n };
        }
        m.name = best.name;
        if (m.spellings.size > 1) issues.push({ type: 'model-beda-penulisan', brand: b.key, spellings: [...m.spellings.keys()] });
        m.fullName = lower(m.name).startsWith(lower(b.name) + ' ') ? m.name : b.name + ' ' + m.name;
        const groups = new Map();
        const seen = new Map();
        for (const row of m.rows) {
          const gKey = row.layanan.toLowerCase();
          if (!groups.has(gKey)) groups.set(gKey, { name: row.layanan, variants: [] });
          const sig = [gKey, lower(row.kualitasRaw), row.price.raw, lower(row.est), lower(row.garansiRaw)].join('|');
          if (seen.has(sig)) { issues.push({ type: 'baris-identik', lines: [seen.get(sig), row.line] }); continue; }
          seen.set(sig, row.line);
          groups.get(gKey).variants.push(row);
          if (!row.price.ok) issues.push({ type: 'harga-tidak-valid', line: row.line, value: row.price.raw });
        }
        m.services = [...groups.values()];
        m.optionCount = m.services.reduce((n, s) => n + s.variants.length, 0);
        // iPhone X = 10: X, XR, XS, XS Max diurutkan di antara 8 Plus dan 11 (pemilik 8 Okt 2026).
        m.sortKey = b.key === 'iphone' ? m.name.replace(/^x(r|s)?\b/i, (_, v) => '10 ' + (v || '')) : m.name;
        models.push(m);
      }
      b.list = [...b.models.values()].sort(byModel);
    }
    const brandList = [...brands.values()].sort((x, y) => collator.compare(x.name, y.name));
    // Alamat halaman per tipe: "Oppo A3 4G (CPH2669)" menjadi "oppo-a3-4g-cph2669". Selalu unik.
    const slugs = new Set();
    for (const b of brandList) {
      for (const m of b.list) {
        const base = lower(m.fullName).replace(/\+/g, ' plus ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tipe';
        m.slug = base;
        for (let n = 2; slugs.has(m.slug); n++) m.slug = base + '-' + n;
        slugs.add(m.slug);
      }
    }
    return { brands, brandList, models, issues };
  }

  /* ================= Jumlah pengerjaan ================= */
  // Catatan toko ditulis bebas ("Bypass server", "Bypass (3 unit)", "Xiaomi Redmi 9A"), jadi
  // disamakan dulu dengan nama di daftar harga. "8+" adalah 8 Plus, bukan 8. Aturannya sama dengan
  // rumus di tab Jumlah_Service; ubah keduanya bersamaan (docs/PANDUAN-JUMLAH-SERVICE.md).
  const deviceKey = (s) => compact(lower(s).replace(/\+/g, 'plus')).replace(/^xiaomi(?=redmi|poco)/, '').replace(/^samsunggalaxy/, 'samsung')
    .replace(/^(redminote11|pocom4pro|oppoa57)(2022)?4g$/, '$1'); // pasangan SAME_MODEL
  function serviceKey(s) {
    const k = lower(s).replace(/\s*\(\d+ unit\)$/, '');
    return k.startsWith('bypass') ? 'bypass' : lower(serviceName(k));
  }
  function buildCounts(rows) {
    const header = (rows[0] || []).map(lower);
    const [ti, li, ji] = ['tipe', 'layanan', 'jumlah'].map((c) => header.indexOf(c));
    const counts = new Map();
    if (ti < 0 || li < 0 || ji < 0) return counts;
    for (const r of rows.slice(1)) {
      const n = Number(clean(r[ji]));
      if (!clean(r[ti]) || !clean(r[li]) || !Number.isInteger(n) || n <= 0) continue;
      const key = deviceKey(r[ti]) + '|' + serviceKey(r[li]);
      counts.set(key, (counts.get(key) || 0) + n);
    }
    return counts;
  }
  // "34 HP sudah ganti LCD di sini", atau '' bila belum ada catatan yang cukup.
  function countText(m, g, counts) {
    const n = counts.get(deviceKey(m.brand.key + m.key) + '|' + serviceKey(g.name)) || 0;
    if (n < CONFIG.COUNT_MIN) return '';
    return n + ' HP sudah ' + (/^ganti /i.test(g.name) ? g.name.replace(/[A-Z][a-z]+/g, lower) : 'dikerjakan') + ' di sini';
  }

  /* ================= Ringkasan dan pesan ================= */
  function priceRange(variants) {
    const prices = variants.filter((v) => v.price.ok).map((v) => v.price.value);
    return prices.length ? [Math.min(...prices), Math.max(...prices)] : null;
  }
  // Layanan yang paling sering dicari untuk satu tipe: LCD, lalu baterai, lalu layanan berharga pertama.
  function mainService(m) {
    const priced = m.services.filter((g) => priceRange(g.variants));
    return priced.find((x) => /\blcd\b/i.test(x.name)) || priced.find((x) => /baterai/i.test(x.name)) || priced[0] || null;
  }
  // Ringkasan satu tipe: "LCD Rp 300.000 · 8 layanan".
  function modelSummary(m) {
    const count = m.services.length + ' layanan';
    const g = mainService(m);
    if (!g) return count;
    const [lo, hi] = priceRange(g.variants);
    return g.name.replace(/^ganti /i, '') + (lo === hi ? ' ' : ' mulai ') + formatRp(lo) + (m.services.length > 1 ? ' · ' + count : '');
  }
  function serviceIcon(name) {
    const n = name.toLowerCase();
    for (const [keys, ic] of SERVICE_ICONS) if (keys.some((k) => n.includes(k))) return ic;
    return 'tool';
  }
  function qualPart(v) {
    if (v.kualitas.kind === 'quality') return ' (' + v.kualitas.text + ')';
    if (v.kualitas.kind === 'jasa') return ' (jasa service)';
    return '';
  }
  function selectedMessage(m, sel) {
    let t = 'Halo BERKAH CELL, saya ingin menanyakan service ' + m.fullName + ': ' + sel.service.name + qualPart(sel.variant) + '.';
    if (sel.variant.price.ok) t += ' Harga di website ' + formatRpCompact(sel.variant.price.value) + '.';
    return t;
  }

  // Isi yang bukan tabel harga (mis. halaman login Google) harus dianggap gagal, bukan katalog kosong.
  function isPriceTable(rows) {
    const header = (rows[0] || []).map(lower);
    return ['brand', 'model', 'layanan', 'harga_jual'].every((c) => header.includes(c));
  }

  root.BC_KATALOG = {
    CONFIG, clean, lower, compact, collator, byModel, parseCSV, isPriceTable, brandKeyOf, canonical,
    formatRp, formatRpCompact, buildCatalog, buildCounts, countText, deviceKey, priceRange, mainService, modelSummary,
    serviceIcon, qualPart, selectedMessage,
  };
})(typeof self !== 'undefined' ? self : globalThis);
