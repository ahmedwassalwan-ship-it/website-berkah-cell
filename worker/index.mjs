// Pintu masuk Worker. Hanya /harga, /harga/<tipe>, dan /sitemap-harga.xml yang dilayani di sini
// (lihat run_worker_first di wrangler.jsonc); halaman lain tetap berkas statis di site-live/.
import indexHtml from '../site-live/index.html';
import { buatPenangan } from './harga.mjs';

export default buatPenangan({ indexHtml });
