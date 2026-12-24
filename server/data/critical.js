// Version 3 of the profile data: a stricter proxy scheme, two more sources, critical notes, and institution logos.
// Raw survey values cluster between 65 and 99, so reading them as a grade made almost everyone look strong.
// Every indicator is now read against a threshold its own source publishes or against the other institutions.
import { spi_, spiColumn } from './proxy.js';
export const VERSION = 3;

const pct = (xs, p) => { const a = [...xs].sort((x, y) => x - y), k = (a.length - 1) * p, f = Math.floor(k); return a[f] + (a[Math.min(f + 1, a.length - 1)] - a[f]) * (k - f); };
const r2 = (n) => Math.round(n * 100) / 100;
/** Median institution 70, best tenth from 90, weakest tenth from 50. The slope goes on to 0 and 100. */
export function relative(xs) {
  const lo = pct(xs, 0.1), m = pct(xs, 0.5), hi = pct(xs, 0.9);
  return [[lo - 2.5 * (m - lo), 0], [lo, 50], [m, 70], [hi, 90], [hi + 0.5 * (hi - m), 100]].map(([x, s]) => [r2(x), s]);
}
const rel = (code) => relative([...spi_.values()].map((v) => v[spiColumn[code]]));

export const LOW_SPI = 73; // KPK: 0 to 72.9 Rentan, 73 to 77.9 Waspada, 78 to 100 Terjaga
export const CAP_LOW = 69.99, CAP_BORROWED = 79.99;
const quality = { 5: ['Kualitas Tertinggi', 'Highest Quality', 90], 4: ['Kualitas Tinggi', 'High Quality', 80], 3: ['Kualitas Sedang', 'Medium Quality', 65], 2: ['Kualitas Rendah', 'Low Quality', 45], 1: ['Kualitas Terendah', 'Lowest Quality', 20] };
const flaw = { 0: ['', '', 0], 1: [', dengan Potensi Maladministrasi', ', with Potential Maladministration', 10], 2: [', dengan Maladministrasi', ', with Maladministration', 20] };
const ombLevels = Object.entries(quality).flatMap(([q, [i, e, s]]) => Object.entries(flaw).map(([f, [fi, fe, d]]) => ({ value: q * 10 + +f, score: Math.max(0, s - d), id: i + fi, en: e + fe }))).reverse();

const relGuide = ['Dibaca terhadap 54 institusi yang disurvei KPK. Institusi di median mendapat 70, sepersepuluh terbaik mulai 90, sepersepuluh terlemah 50 ke bawah.', 'Read against the 54 institutions in the KPK survey. The median institution gets 70, the best tenth starts at 90, and the weakest tenth is at 50 or below.'];
/** code: [weight, method, params, guide_id, guide_en] */
export const rules = {
  X0: [60, 'points', { points: [[50, 0], [73, 60], [78, 75], [90, 100]], cap: { below: LOW_SPI, max: CAP_LOW, borrowed: CAP_BORROWED } }, 'Memakai kategori KPK. Di bawah 73 (Rentan) nilainya di bawah 60, 73 sampai 77,9 (Waspada) 60 sampai 75, dan 78 ke atas (Terjaga) mulai 75.', 'Uses the KPK categories. Below 73 (Vulnerable) scores under 60, 73 to 77.9 (Alert) scores 60 to 75, and 78 or more (Guarded) starts at 75.'],
  X1: [25, 'points', { points: rel('X1') }, ...relGuide], X2: [15, 'points', { points: rel('X2') }, ...relGuide],
  X3: [40, 'points', { points: rel('X3') }, ...relGuide], X4: [20, 'points', { points: rel('X4') }, ...relGuide],
  X5: [60, 'points', { points: rel('X5') }, ...relGuide], X6: [40, 'points', { points: rel('X6') }, ...relGuide],
  X7: [50, 'points', { points: rel('X7') }, ...relGuide],
  X8: [50, 'points', { points: [[1, 0], [2.6, 60], [3.5, 75], [4.2, 90], [5, 100]] }, 'Memakai predikat SPBE. Baik (2,6) mulai 60, Sangat Baik (3,5) mulai 75, Memuaskan (4,2) mulai 90.', 'Uses the SPBE grades. Good (2.6) starts at 60, Very Good (3.5) at 75, Satisfying (4.2) at 90.'],
  X9: [30, 'scale', { levels: [{ value: 4, score: 75, id: 'WTP', en: 'Unqualified (WTP)' }, { value: 3, score: 40, id: 'WDP', en: 'Qualified (WDP)' }, { value: 2, score: 10, id: 'TMP', en: 'Disclaimer (TMP)' }, { value: 1, score: 0, id: 'TW', en: 'Adverse (TW)' }] }, 'WTP adalah kewajiban minimum yang diraih hampir semua institusi, jadi nilainya 75, bukan 100.', 'An unqualified opinion is a minimum duty that nearly every institution meets, so it scores 75, not 100.'],
  X10: [40, 'points', { points: rel('X10') }, ...relGuide],
  X11: [25, 'points', { points: rel('X11') }, ...relGuide], X12: [15, 'points', { points: rel('X12') }, ...relGuide], X13: [60, 'points', { points: rel('X13') }, ...relGuide],
};
export const added = [
  ['X14', 'outcome', 'effectiveness', 40, 'scale', { levels: ombLevels }, ['opini', 'opinion'], 'opini Ombudsman atas pelayanan publik', 'Ombudsman opinion on public services', ['Tertinggi 90, Tinggi 80, Sedang 65, Rendah 45, Terendah 20. Dikurangi 10 bila ada potensi maladministrasi dan 20 bila ada maladministrasi.', 'Highest 90, High 80, Medium 65, Low 45, Lowest 20. Minus 10 for potential maladministration and 20 for maladministration.']],
  ['X15', 'accountability', 'governance', 30, 'scale', { levels: [{ value: 1, score: 75, id: 'Lolos Batas Minimum', en: 'Above the Minimum' }, { value: 0, score: 10, id: 'Tidak Informatif', en: 'Not Informative' }] }, ['hasil', 'result'], 'keterbukaan informasi publik', 'public information disclosure', ['Institusi yang ditetapkan Tidak Informatif oleh Komisi Informasi Pusat mendapat 10. Yang lain mendapat 75 karena nilai rincinya tidak tersedia untuk semua.', 'Institutions declared Not Informative by the Central Information Commission score 10. Others score 75, because their detailed marks are not available for all.']],
];

export const sources = {
  omb: { title: 'Opini Ombudsman RI: Penilaian Maladministrasi Pelayanan Publik Tahun 2025', publisher: 'Ombudsman RI', url: 'https://ombudsman.go.id/produk/lihat/1034/LP_file_20260129_104304.pdf', kind: 'official', published_at: '2026-01-29' },
  kip: { title: 'KI Pusat Mengumumkan Ratusan Badan Publik Tidak Informatif', publisher: 'Berita Buana', url: 'https://beritabuana.co/2025/12/15/133177/', kind: 'media', published_at: '2025-12-15' },
  celios: { title: 'Rapor CELIOS Dua Tahun Pemerintahan: Daftar Skor Menteri', publisher: 'Endoxa Asia', url: 'https://endoxa.asia/rapor-celios-dua-tahun-prabowo-gibran-purbaya-teratas-dan-bahlil-di-posisi-terbawah/', kind: 'media', published_at: '2026-10-13' },
  bpkcnbc: { title: 'BPK Temukan Kelebihan Bayar Proyek Pemerintah Rp268 M di 71 K/L', publisher: 'CNBC Indonesia', url: 'https://www.cnbcindonesia.com/news/20261013113454-4-775674/bpk-temukan-kelebihan-bayar-proyek-pemerintah-rp268-m-di-71-k-l', kind: 'media', published_at: '2026-10-13' },
  bpkq: { title: 'BPK Temukan Kelebihan Bayar Proyek Rp268,86 Miliar di 71 K/L', publisher: 'nasional.qoo10.co.id', url: 'https://nasional.qoo10.co.id/642522/bpk-temukan-kelebihan-bayar-proyek-rp268-86-miliar', kind: 'media', published_at: '2026-10-13' },
  serapan: { title: 'Realisasi Anggaran Sejumlah Kementerian dan Lembaga Masih Rendah, Tiga di Antaranya di Bawah 50 Persen', publisher: 'Fajar', url: 'https://fajar.co.id/2025/10/15/realisasi-anggaran-sejumlah-kementerian-dan-lembaga-masih-rendah-tiga-di-antaranya-di-bawah-50-persen/', kind: 'media', published_at: '2025-10-15' },
  bgnserap: { title: 'Kemenkeu Soroti BGN, Kementerian PU, dan Kementan, Serapan Anggaran Rendah', publisher: 'Republika', url: 'https://ekonomi.republika.co.id/berita/t44d1l484/kemenkeu-soroti-bgn-kementerian-pu-dan-kementan-serapan-anggaran-rendah', kind: 'media', published_at: '2025-10-14' },
  sawah: { title: 'Audit BPK: Lahan Cetak Sawah Jadi Perkebunan Sawit', publisher: 'Tempo', url: 'https://www.tempo.co/ekonomi/cetak-sawah-lumbung-pangan-audit-bpk-2253965', kind: 'media', published_at: null },
  k3: { title: 'Daftar Skandal Korupsi Besar yang Terkuak', publisher: 'Kompas.com', url: 'https://nasional.kompas.com/read/2025/10/20/07155321/daftar-skandal-korupsi-besar-yang-terkuak-di-era-prabowo-gibran?page=all', kind: 'media', published_at: '2025-10-20' },
  kasus26: { title: '5 Kasus Korupsi di Indonesia yang Jadi Sorotan Sepanjang 2026', publisher: 'Olenka', url: 'https://olenka.id/5-kasus-korupsi-di-indonesia-yang-jadi-sorotan-sepanjang-2026', kind: 'media', published_at: null },
  kasus25: { title: 'Deretan 5 Kasus Korupsi yang Disorot Sepanjang 2025', publisher: 'Hukumonline', url: 'https://www.hukumonline.com/berita/a/deretan-5-kasus-korupsi-yang-disorot-sepanjang-2025-lt69536c3d30714/', kind: 'media', published_at: null },
  kategori: { title: 'Kategori Skor SPI KPK', publisher: 'Databoks Katadata', url: 'https://databoks.katadata.co.id/datapublish/2026/08/31/10-unit-kerja-pemprov-bali-dengan-skor-spi-tertinggi-2025', kind: 'media', published_at: '2026-08-31' },
};

// Ombudsman 2025: institution | quality 5 (highest) to 1 (lowest) | 0 none noted, 1 potential, 2 maladministration
export const ombudsman = 'kemenag|4|0;kemendagri|5|1;kemendes|4|2;ekraf|3|0;kemenham|4|0;kemenkum|4|0;kemenimipas|3|0;bkpm|4|0;kemenbud|3|0;kemenhut|4|1;kkp|5|0;bkkbn|3|0;kemenkes|4|0;kemnaker|5|0;kemenkeu|5|0;komdigi|5|0;kemenkop|4|0;klh|4|1;kemlu|5|0;kemenpar|2|0;kemenpu|3|0;kemenp2mi|5|0;kemenpppa|2|0;kemenpora|3|0;kemendikdasmen|3|0;kemdiktisaintek|3|0;kemendag|4|1;kemenhub|4|0;kemenperin|4|2;kemhan|4|0;kementan|4|2;kemenpkp|3|0;setneg|4|0;kemensos|4|0;kementrans|5|0;kemenumkm|5|0;bgn|1|0;polri|3|1'.split(';').map((l) => l.split('|')).map(([c, q, f]) => [c, q * 10 + +f, null]);
ombudsman.push(['bpbumn', 30, 'Opini diberikan kepada Kementerian BUMN, institusi asalnya.', 'The opinion was given to the Ministry of State-Owned Enterprises, its origin.'], ['kemenhaj', 40, 'Opini diberikan kepada Kementerian Agama, yang sebelumnya menangani haji.', 'The opinion was given to the Ministry of Religious Affairs, which previously handled the hajj.']);
export const notInformative = ['kemenham', 'kemenpkp', 'menko-pangan', 'menko-pm', 'kemenhaj', 'tni', 'oikn'];
export const formedLater = ['menko-hilirisasi', 'bran', 'bakom'];

/** Notes about an institution. Never scored. Suspects are not named, and a case is not a conviction. */
export const notes = [
  ['kementan', 'BPK mencatat kelebihan pembayaran Rp277,68 miliar pada kegiatan cetak sawah tahun 2025.', 'BPK recorded overpayments of Rp277.68 billion in the 2025 rice field expansion.', 'bpkcnbc'],
  ['kementan', 'Audit kinerja BPK tertanggal 9 Februari 2026 menyebut tujuan cetak sawah berpotensi tidak tercapai pada 2029.', 'A BPK performance audit dated 9 February 2026 says the rice field expansion may miss its 2029 goal.', 'sawah'],
  ['kementan', 'Serapan anggaran baru 32,8 persen dari proyeksi sampai September 2025.', 'Budget use had reached only 32.8 percent of the projection by September 2025.', 'serapan'],
  ['kemenpu', 'Serapan anggaran baru 48,2 persen dari proyeksi sampai September 2025.', 'Budget use had reached only 48.2 percent of the projection by September 2025.', 'serapan'],
  ['bgn', 'Serapan anggaran baru 16,9 persen sampai September 2025, terendah di antara institusi beranggaran besar.', 'Budget use had reached only 16.9 percent by September 2025, the lowest among institutions with large budgets.', 'bgnserap'],
  ['bgn', 'Mantan pimpinan lembaga ini ditetapkan sebagai tersangka dalam perkara dugaan korupsi pengadaan pada 2026. Status perkara dapat berubah.', 'Former leaders of the agency were named suspects in a procurement corruption case in 2026. The status of the case may change.', 'kasus26'],
  ['komdigi', 'BPK mencatat kelebihan pembayaran Rp8,46 miliar pada peremajaan server dan perangkat uji layanan telekomunikasi.', 'BPK recorded overpayments of Rp8.46 billion for server renewal and telecom testing equipment.', 'bpkcnbc'],
  ['kemenhub', 'BPK mencatat kekurangan volume pekerjaan senilai Rp20,96 miliar di enam unit eselon I.', 'BPK recorded work shortfalls worth Rp20.96 billion across six directorates.', 'bpkq'],
  ['kemenag', 'BPK mencatat kekurangan volume pekerjaan senilai Rp9,56 miliar di delapan unit eselon I.', 'BPK recorded work shortfalls worth Rp9.56 billion across eight directorates.', 'bpkq'],
  ['kemenag', 'KPK menetapkan mantan menteri sebagai tersangka dalam perkara kuota haji 2023 sampai 2024 pada 9 Januari 2026. Perkara ini terjadi sebelum kabinet sekarang dan statusnya dapat berubah.', 'On 9 January 2026 the KPK named a former minister a suspect in the 2023 to 2024 hajj quota case. It predates this cabinet and its status may change.', 'kasus26'],
  ['esdm', 'BPK mencatat kelebihan pembayaran Rp26,21 miliar pada pipa gas Cirebon-Semarang Tahap II.', 'BPK recorded overpayments of Rp26.21 billion on the Cirebon-Semarang gas pipeline, phase II.', 'bpkq'],
  ['kemnaker', 'KPK menetapkan wakil menteri saat itu dan 10 orang lain sebagai tersangka pemerasan sertifikasi K3 pada Agustus 2025. Status perkara dapat berubah.', 'In August 2025 the KPK named the then deputy minister and 10 others suspects in extortion over safety certification. The status of the case may change.', 'k3'],
  ...['kemendikdasmen', 'kemdiktisaintek'].map((c) => [c, 'Institusi asalnya, Kemendikbudristek, menjadi objek perkara pengadaan Chromebook 2019 sampai 2022. Perkara ini terjadi sebelum kabinet sekarang dan statusnya dapat berubah.', 'Its predecessor ministry is the subject of the 2019 to 2022 Chromebook procurement case. It predates this cabinet and its status may change.', 'kasus25']),
];
/** CELIOS public survey, 994 respondents, 2026: best minus worst ratings. The ten highest and ten lowest, serving officials only. */
export const celios = 'Agus Harimurti Yudhoyono|127;Sjafrie Sjamsoeddin|12;Maman Abdurrahman|11;Budi Gunadi Sadikin|8;Maruarar Sirait|6;Yusril Ihza Mahendra|6;Abdul Mu\'ti|5;Muhammad Tito Karnavian|4;Bahlil Lahadalia|-159;Natalius Pigai|-158;Raja Juli Antoni|-103;Sudaryono|-47;Zulkifli Hasan|-43;Nusron Wahid|-24;Saifullah Yusuf|-17;Abdul Muhaimin Iskandar|-16;Fadli Zon|-16'.split(';').map((l) => l.split('|')).map(([n, v]) => [n, Number(v)]);
