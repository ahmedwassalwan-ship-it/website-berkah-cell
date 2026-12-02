/**
 * BERKAH CELL — pencatat pencarian website (Google Apps Script, Des 2026)
 *
 * Dipasang di Google Sheet "Pencarian Website" (BUKAN file harga). Website mengirim satu baris
 * setiap kali:
 *   - cari_kosong : pelanggan mencari tipe HP yang belum ada di daftar harga
 *   - klik_wa     : pelanggan menekan tombol WhatsApp
 * Tidak ada data pribadi: tanpa nomor HP, nama, atau isi pesan.
 *
 * Cara pasang: lihat PANDUAN.md di folder yang sama.
 */
var JENIS = { cari_kosong: true, klik_wa: true };
var MAX = 80;

function doPost(e) {
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!JENIS[d.jenis]) return ok_('diabaikan');
    var sh = sheet_('Log', ['Waktu (WIB)', 'Jenis', 'Kata dicari', 'Konteks', 'Sumber', 'Halaman']);
    sh.appendRow([
      Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm'),
      d.jenis, aman_(d.kata), aman_(d.konteks), aman_(d.sumber), aman_(d.halaman),
    ]);
    return ok_('ok');
  } catch (err) {
    return ok_('gagal');
  }
}

// Teks dari website dipotong dan tidak boleh dijalankan sebagai rumus Sheet.
function aman_(v) {
  var s = String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, MAX);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function sheet_(name, header) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(header);
    sh.setFrozenRows(1);
  }
  return sh;
}

function ok_(msg) {
  return ContentService.createTextOutput(msg).setMimeType(ContentService.MimeType.TEXT);
}

/** Jalankan sekali dari editor (pilih "siapkan" lalu Run) untuk membuat tab Log dan Ringkasan. */
function siapkan() {
  sheet_('Log', ['Waktu (WIB)', 'Jenis', 'Kata dicari', 'Konteks', 'Sumber', 'Halaman']);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var r = ss.getSheetByName('Ringkasan') || ss.insertSheet('Ringkasan');
  r.clear();
  r.getRange('A1').setValue('Tipe HP paling dicari tapi belum ada harganya (30 hari terakhir)');
  r.getRange('A2').setFormula(
    "=IFERROR(QUERY(Log!A:F,\"select lower(C), count(C) where B = 'cari_kosong' and A >= '\"&TEXT(TODAY()-30,\"yyyy-MM-dd\")&\"' group by lower(C) order by count(C) desc label lower(C) 'Kata dicari', count(C) 'Jumlah'\",1),\"Belum ada data\")");
  r.getRange('D1').setValue('Klik WhatsApp per sumber (30 hari terakhir)');
  r.getRange('D2').setFormula(
    "=IFERROR(QUERY(Log!A:F,\"select E, count(B) where B = 'klik_wa' and A >= '\"&TEXT(TODAY()-30,\"yyyy-MM-dd\")&\"' group by E order by count(B) desc label E 'Sumber', count(B) 'Klik WA'\",1),\"Belum ada data\")");
}
