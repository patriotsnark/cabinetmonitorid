// Version 4 of the profile data: three years on one scheme, performance accountability (SAKIP) and public service (IPP) results,
// and institutions grouped under the coordinating ministry that oversees them.
import { spiColumn } from './proxy.js';
import { relative } from './critical.js';
export const VERSION = 4;

// KPK SPI 2024: index | duties | budget | procurement | staff mgmt | influence | outreach | transparency | user:integrity | user:service | user:prevention | expert
// Ministries as they stood during the 2024 survey, before most of them were split.
const SPI24 = `kemenag|74.73|73.33|73.80|61.49|66.95|81.13|71.39|84.68|97.11|86.22|87.07|75.61
atrbpn|75.88|73.82|72.97|64.68|67.70|84.72|78.09|87.50|90.02|80.12|83.90|76.25
kbumn|73.50|85.08|83.13|61.98|77.46|90.79|81.04|89.39|98.88|87.29|85.22|67.44
kemendagri|75.23|72.02|68.37|59.36|60.71|77.40|68.32|80.64|96.58|81.43|85.71|80.97
kemendespdtt|78.76|72.79|72.02|65.41|67.78|78.60|75.67|83.09|96.76|82.72|86.07|78.33
esdm|77.21|78.31|74.18|65.49|72.81|84.72|76.46|87.20|96.39|83.26|86.33|79.95
kumham|78.40|76.44|76.01|63.60|72.83|90.71|85.15|92.46|96.15|87.16|88.33|79.94
bkpm|80.22|65.81|82.00|79.21|76.87|86.91|80.05|88.02|92.37|78.21|81.91|80.26
kkp|80.31|79.51|79.05|67.11|75.61|86.94|79.73|89.04|97.23|86.16|89.01|77.56
kemenkes|77.27|74.42|71.85|64.52|68.03|79.42|72.41|82.70|98.05|87.24|89.78|79.64
kemnaker|71.29|74.03|71.67|59.79|67.21|80.23|74.63|84.12|96.93|85.32|82.54|70.45
kemenkeu|83.36|84.79|86.59|72.14|82.47|93.70|89.11|94.52|98.38|86.14|89.70|86.94
komdigi|76.19|74.05|74.05|64.92|68.74|81.09|74.84|83.18|98.22|86.19|85.39|80.44
marves|82.36|71.68|76.62|71.05|71.37|86.50|78.62|88.00|99.25|87.25|88.54|81.16
menko-pmk|81.96|74.22|74.88|65.26|64.87|79.57|77.60|82.13|99.02|90.00|86.61|83.84
menko-ekon|81.81|70.49|82.23|63.81|76.84|90.06|83.24|89.25|99.46|87.53|89.44|87.24
polhukam|77.24|72.92|79.75|55.17|72.90|86.06|76.44|87.28|100.00|84.13|66.96|79.91
kopukm|79.56|80.35|73.20|66.17|68.08|79.82|71.88|81.49|96.37|80.41|88.23|79.95
lhk|80.33|75.53|71.38|65.82|69.01|82.47|73.42|84.08|97.06|85.62|86.19|77.93
kemlu|85.73|84.26|77.42|93.20|78.04|89.84|78.52|89.79|99.29|91.96|91.54|82.40
parekraf|79.24|74.83|75.93|63.12|72.02|83.88|76.91|85.25|98.64|86.25|87.84|83.90
pupr|79.54|77.50|73.90|66.86|73.23|85.92|76.47|87.64|98.02|86.46|90.08|82.30
kemenpppa|83.35|79.05|84.71|74.10|74.94|82.54|76.54|83.39|99.06|89.52|90.90|82.41
kemenpora|77.40|72.51|71.79|62.26|70.24|81.49|75.50|85.27|96.45|82.57|79.92|83.41
panrb|79.25|79.45|76.11|64.62|73.30|83.71|78.71|84.15|98.02|84.71|88.25|78.68
dikbudristek|78.84|72.05|69.25|59.26|65.73|77.81|69.95|81.40|98.35|88.59|87.86|80.56
kemendag|74.34|78.64|75.70|66.16|72.22|84.95|80.01|85.94|96.75|83.23|83.56|76.50
bappenas|85.35|84.04|78.47|75.88|76.31|88.16|82.16|87.60|99.11|87.36|85.57|84.05
kemenhub|73.49|75.17|72.46|62.11|68.95|83.07|76.99|86.23|95.43|86.09|86.63|73.70
kemenperin|83.03|75.04|72.98|59.47|73.48|84.75|79.72|86.36|98.11|85.06|87.59|86.15
kemhan|79.41|69.87|72.19|50.30|75.04|86.96|78.66|90.45|99.27|86.21|82.61|81.65
kementan|74.46|78.08|75.22|68.38|73.33|84.57|79.23|86.63|97.64|85.95|87.89|71.17
setneg|85.35|57.66|73.82|66.25|76.78|90.85|77.21|90.97|98.91|86.24|91.91|93.48
kemensos|79.16|79.22|75.24|67.66|73.12|84.93|76.12|86.69|98.67|87.53|87.08|82.93
bkkbn|78.10|72.85|73.46|66.56|67.63|84.33|75.88|87.48|97.43|85.49|88.49|73.20
kemenp2mi|78.56|79.52|72.17|53.04|73.29|83.34|77.73|86.26|94.36|80.95|80.61|78.30
bpkp|83.90|78.05|78.88|69.92|73.08|87.79|81.42|88.71|98.62|86.61|90.88|85.53
bps|84.31|83.90|82.16|70.06|77.09|90.67|84.10|90.14|98.77|86.61|86.88|81.61
bssn|82.76|85.15|76.26|65.65|72.09|85.20|80.46|86.99|98.74|88.32|86.43|81.94
kejagung|72.70|71.47|77.10|57.07|72.81|90.86|87.72|92.95|97.13|84.31|87.41|73.79
polri|70.99|71.04|75.18|68.41|69.67|91.16|82.01|93.21|93.47|86.36|86.44|72.25
setkab|85.00|88.82|85.21|68.08|72.58|88.56|81.55|89.22|99.02|89.16|88.35|84.55`;
const cols = ['index', 'duties', 'budget', 'procurement', 'staff', 'influence', 'outreach', 'transparency', 'user_integrity', 'user_service', 'user_prevention', 'expert'];
export const spi24 = new Map(SPI24.split('\n').map((l) => { const [c, ...n] = l.split('|'); return [c, Object.fromEntries(cols.map((k, i) => [k, Number(n[i])]))]; }));
/** Thresholds for 2024, taken from the 2024 results alone. KPK reworked several questions in 2025, so the raw figures of the two years do not compare. */
export const points24 = Object.fromEntries(Object.entries(spiColumn).filter(([k]) => k !== 'X0').map(([k, col]) => [k, relative([...spi24.values()].map((v) => v[col]))]));

// code of the row used for 2024 | p = ministry it was formed from, r = reference | name of that institution
const names24 = { kumham: ['Kementerian Hukum dan HAM', 'the Ministry of Law and Human Rights'], polhukam: ['Kemenko Polhukam', 'the Coordinating Ministry for Political, Legal, and Security Affairs'], marves: ['Kemenko Marves', 'the Coordinating Ministry for Maritime Affairs and Investment'], 'menko-ekon': ['Kemenko Perekonomian', 'the Coordinating Ministry for Economic Affairs'], 'menko-pmk': ['Kemenko PMK', 'the Coordinating Ministry for Human Development and Culture'], dikbudristek: ['Kemendikbudristek', 'the Ministry of Education, Culture, Research, and Technology'], pupr: ['Kementerian PUPR', 'the Ministry of Public Works and Housing'], lhk: ['Kementerian LHK', 'the Ministry of Environment and Forestry'], parekraf: ['Kemenparekraf', 'the Ministry of Tourism and Creative Economy'], kopukm: ['Kementerian Koperasi dan UKM', 'the Ministry of Cooperatives and SMEs'], kemendespdtt: ['Kemendes PDTT', 'the Ministry of Villages, Disadvantaged Regions, and Transmigration'], kemenag: ['Kementerian Agama', 'the Ministry of Religious Affairs'], kbumn: ['Kementerian BUMN', 'the Ministry of State-Owned Enterprises'], atrbpn: ['Kementerian ATR/BPN', 'the Ministry of Agrarian Affairs'], setneg: ['Kementerian Sekretariat Negara', 'the Ministry of State Secretariat'], kemenkes: ['Kementerian Kesehatan', 'the Ministry of Health'], kemhan: ['Kementerian Pertahanan', 'the Ministry of Defense'], kementan: ['Kementerian Pertanian', 'the Ministry of Agriculture'] };
const from24 = 'menko-polkam:polhukam:p;menko-hukum:polhukam:p;menko-pm:menko-pmk:p;menko-infra:marves:p;menko-pangan:menko-ekon:r;menko-hilirisasi:marves:r;kemenkum:kumham:p;kemenham:kumham:p;kemenimipas:kumham:p;kemendikdasmen:dikbudristek:p;kemdiktisaintek:dikbudristek:p;kemenbud:dikbudristek:p;kemenpu:pupr:p;kemenpkp:pupr:p;kemendes:kemendespdtt:p;kementrans:kemendespdtt:p;kemenhut:lhk:p;klh:lhk:p;kemenkop:kopukm:p;kemenumkm:kopukm:p;kemenpar:parekraf:p;ekraf:parekraf:p;kemenhaj:kemenag:p;bpbumn:kbumn:p;bran:atrbpn:p;ksp:setneg:r;bakom:setneg:r;den:setneg:r;bin:polhukam:r;tni:kemhan:r;barantin:kementan:p;pantura:marves:r;oikn:pupr:r;bgn:kemenkes:r';
export const stand24 = Object.fromEntries(from24.split(';').map((l) => { const [c, src, k] = l.split(':'), [a, b] = names24[src]; return [c, k === 'p' ? [src, 'predecessor', `Angka 2024 diukur pada ${a}, institusi asalnya.`, `The 2024 figure was measured at ${b}, its origin.`] : [src, 'reference', `Institusi ini tidak tercantum dalam survei 2024. Dipakai nilai ${a} sebagai rujukan.`, `This institution is not in the 2024 survey. The figures of ${b} are used as a reference.`]]; }));

// PANRB performance accountability (SAKIP). Grades 2024 / 2025. The 2026 result is not out yet.
const G = { AA: 7, A: 6, BB: 5, B: 4, CC: 3, C: 2, D: 1 };
export const sakip = 'bin|BB|BB;bpkp|A|A;bps|BB|BB;bssn|B|BB;kejagung|BB|BB;kemenag|BB|BB;atrbpn|BB|BB;kemendagri|BB|BB;esdm|BB|BB;kkp|A|A;bkkbn|BB|BB;kemenkes|BB|A;kemnaker|B|B;kemenkeu|A|A;komdigi|B|B;menko-pmk|BB|BB;menko-ekon|BB|BB;kemlu|A|A;kemenp2mi|BB|BB;kemenpppa|B|B;kemenpora|B|B;panrb|A|A;kemendag|BB|BB;bappenas|A|A;kemenhub|BB|A;kemenperin|BB|BB;kemhan|B|B;kementan|BB|BB;setneg|A|A;kemensos|BB|BB;polri|BB|BB;tni|B|BB;barantin||B'.split(';').map((l) => { const [c, a, b] = l.split('|'); return [c, G[a] ?? null, G[b] ?? null]; });
// PANRB public service index (IPP). Grades 2024 / 2025 / 2026.
const I = { A: 5, 'A-': 4, B: 3, 'B-': 2, C: 1 };
export const ipp = 'bin|A|B|A-;bpkp|A-|A|A;bps|A|A|A;bssn|A|A-|A-;kejagung|A-|A|A-;kemenag|A|A|A;atrbpn|A|A-|A;kemendagri|A|A|A;esdm|A|B|A;kkp|A|A|A;bkkbn|A-|B-|A-;kemenkes|A|A|A;kemnaker|A|A|A;kemenkeu|A|A|A;komdigi|A|A|A;menko-pmk|A|B|A;menko-ekon|A-|A-|A-;kemlu|A|A|A;kemenp2mi|A|A|A;kemenpppa|B|B|A-;kemenpora|A-|A|A;panrb|A-|A|A;kemendag|A|A-|A;bappenas|B-|B-|A-;kemenhub|A|A-|A;kemenperin|A|A|A;kemhan|A|B-|B;kementan|A|A|A;setneg|A-|A-|A-;kemensos|A-|A|A;polri|A|A|A;tni|A|A|A;barantin|||A-;bgn|||B-;bpbumn|||A-;kemendes|||A;ekraf|||A;kemenhaj|||B-;kemenham|||A-;kemenkum|||A;kemenimipas|||A;bkpm|||A;kemenbud|||A-;kemenhut|||A-;menko-hukum|||B-;menko-infra|||A-;menko-pangan|||B;menko-pm|||B;menko-polkam|||A;kemenkop|||A;klh|||A-;kemenpar|||A;kemenpu|||A;kemendikdasmen|||A;kemdiktisaintek|||A-;kemenpkp|||A-;kementrans|||A-;kemenumkm|||A'.split(';').map((l) => { const [c, ...g] = l.split('|'); return [c, ...g.map((x) => I[x] ?? null)]; });
// Ombudsman compliance 2024. Only the marks reported openly. 5 = highest quality, 4 = high, 3 = medium.
export const ombudsman24 = [['kemendes', 50, '93,33', 'p'], ['kementrans', 50, '93,33', 'p'], ['kemenkeu', 50, '92,57'], ['kemenkop', 50, '92,18', 'p'], ['kemenumkm', 50, '92,18', 'p'], ['bps', 50, '94,99'], ['kementan', 40, '87,94'], ['kemenkes', 40, '86,39'], ['kemensos', 40, '82,13'], ['polri', 40, '80,87'], ['kemendag', 30, '75,37'], ['kemenhub', 30, '75,02'], ['kemenpora', 30, '70,76']];
export const wdp24 = ['barantin'];

const lv = (rows) => rows.map(([value, id, score]) => ({ value, score, id, en: id }));
export const added = [
  ['X16', 'policy', 'implementation', 30, 'scale', { levels: lv([[7, 'AA', 95], [6, 'A', 85], [5, 'BB', 74], [4, 'B', 62], [3, 'CC', 50], [2, 'C', 35], [1, 'D', 15]]) }, ['predikat', 'grade'], 'akuntabilitas kinerja (SAKIP)', 'performance accountability (SAKIP)', ['Evaluasi Kementerian PANRB atas perencanaan, pengukuran, dan pencapaian kinerja. AA 95, A 85, BB 74, B 62, CC 50, C 35, D 15.', 'The Ministry of PANRB evaluation of how performance is planned, measured, and achieved. AA 95, A 85, BB 74, B 62, CC 50, C 35, D 15.']],
  ['X17', 'outcome', 'effectiveness', 25, 'scale', { levels: lv([[5, 'A', 84], [4, 'A-', 76], [3, 'B', 66], [2, 'B-', 56], [1, 'C', 40]]) }, ['predikat', 'grade'], 'indeks pelayanan publik', 'public service index', ['Pemantauan dan evaluasi pelayanan publik oleh Kementerian PANRB. A 84, A- 76, B 66, B- 56, C 40. Lebih dari separuh institusi memperoleh A, jadi nilainya bukan 100.', 'Monitoring and evaluation of public services by the Ministry of PANRB. A 84, A- 76, B 66, B- 56, C 40. More than half of the institutions hold an A, so it does not score 100.']],
];
export const weights = { X0: 45, X1: 15, X2: 10, X3: 30, X4: 15, X14: 30 };
const rel = ['Dibaca terhadap institusi lain yang disurvei KPK pada tahun yang sama. Institusi di median mendapat 70, sepersepuluh terbaik mulai 90, dan sepersepuluh terlemah 50 ke bawah.', 'Read against the other institutions KPK surveyed in the same year. The median institution gets 70, the best tenth starts at 90, and the weakest tenth is at 50 or below.'];
export const guides = { ...Object.fromEntries(['X1', 'X2', 'X3', 'X4', 'X5', 'X6', 'X7', 'X10', 'X11', 'X12', 'X13'].map((k) => [k, rel])) };
export const criteria = {
  policy: ['Integritas dan Akuntabilitas Kinerja', 'Integrity and Performance Accountability', 'Indeks integritas akhir KPK, predikat akuntabilitas kinerja dari Kementerian PANRB, serta penilaian pegawai atas pelaksanaan tugas yang bersih', 'The final KPK integrity index, the PANRB performance accountability grade, and staff assessment of clean conduct of duties'],
  outcome: ['Mutu Layanan Publik', 'Public Service Quality', 'Opini Ombudsman, indeks pelayanan publik, serta penilaian masyarakat dan mitra yang memakai layanan', 'The Ombudsman opinion, the public service index, and ratings by the public and partners who used the services'],
  budget: ['Pengelolaan Anggaran dan Pengadaan', 'Budget and Procurement Management', 'Penilaian pegawai atas pengelolaan anggaran serta pengadaan barang dan jasa', 'Staff assessment of how the budget and procurement are managed'],
  reform: ['Tata Kelola SDM dan Digital', 'People and Digital Governance', 'Pengelolaan sumber daya manusia dan kematangan pemerintahan digital', 'Human resource management and digital government maturity'],
  accountability: ['Akuntabilitas dan Transparansi', 'Accountability and Transparency', 'Opini audit BPK, keterbukaan informasi publik, dan transparansi menurut pegawai', 'The BPK audit opinion, public information disclosure, and transparency as seen by staff'],
  alignment: ['Keselarasan dengan Agenda Antikorupsi', 'Alignment with the Anti-Corruption Agenda', 'Upaya pencegahan, sosialisasi, dan penilaian ahli', 'Prevention efforts, outreach, and expert assessment'],
};

export const sources = {
  spi24: { title: 'Hasil Survei Penilaian Integritas 2024 per Instansi', publisher: 'Komisi Pemberantasan Korupsi', url: 'https://spi.kpk.go.id/dashboard/hasil/?tahun=2024', kind: 'official', published_at: '2025-01-22' },
  sakip: { title: 'Dataset Indeks SAKIP', publisher: 'Satu Data Aparatur Negara, Kementerian PANRB', url: 'https://satudata.menpan.go.id/datasets/sakip', kind: 'official', published_at: null },
  ipp: { title: 'Dataset Indeks Pelayanan Publik', publisher: 'Satu Data Aparatur Negara, Kementerian PANRB', url: 'https://satudata.menpan.go.id/datasets/ipp', kind: 'official', published_at: null },
  omb24: { title: 'Penilaian Kepatuhan Penyelenggaraan Pelayanan Publik Tahunan oleh Ombudsman Republik Indonesia', publisher: 'Wikipedia bahasa Indonesia', url: 'https://id.wikipedia.org/wiki/Penilaian_Kepatuhan_Penyelenggaraan_Pelayanan_Publik_Tahunan_oleh_Ombudsman_Republik_Indonesia', kind: 'reference', published_at: null },
  bpk24: { title: 'BPK: Laporan Keuangan Pemerintah Pusat 2024 Wajar Tanpa Pengecualian', publisher: 'ANTARA News', url: 'https://www.antaranews.com/berita/4861073/bpk-laporan-keuangan-pemerintah-pusat-2024-wajar-tanpa-pengecualian', kind: 'media', published_at: '2025-05-27' },
};
export const periodNotes = {
  2024: ['Kabinet Merah Putih dilantik pada Oktober 2024, jadi angka 2024 adalah titik awal yang diterima kabinet ini.', 'The Red and White Cabinet was sworn in during October 2024, so the 2024 figures are the starting point it inherited.'],
  2026: ['Sebagian survei 2026 belum terbit. Untuk indikator itu dipakai angka terakhir yang tersedia, dan tahunnya tertulis di setiap indikator.', 'Some 2026 surveys are not out yet. Those indicators use the latest figure available, and each one shows its year.'],
};
/** Notes that belong to 2026 rather than 2025. Matched by the start of the Indonesian text. */
export const notes2026 = ['Audit kinerja BPK tertanggal 9 Februari 2026', 'Mantan pimpinan lembaga ini ditetapkan', 'KPK menetapkan mantan menteri sebagai tersangka', 'Skor '];

// Coordinating ministry for each institution: Perpres 139/2024, with downstream industry and energy moved by Perpres 99/2026.
const groups = {
  polkam: 'menko-polkam kemendagri kemlu kemhan komdigi kejagung tni polri', hukum: 'menko-hukum kemenkum kemenham kemenimipas', ekonomi: 'menko-ekon kemnaker kemendag kemenpar', hilirisasi: 'menko-hilirisasi esdm bkpm kemenperin bpbumn',
  pmk: 'menko-pmk kemenag kemendikdasmen kemdiktisaintek kemenbud kemenkes kemenpppa bkkbn kemenpora', infra: 'menko-infra atrbpn kemenpu kemenpkp kementrans kemenhub', pm: 'menko-pm kemensos kemenp2mi kemendes kemenkop kemenumkm ekraf', pangan: 'menko-pangan kementan kemenhut kkp klh bgn',
};
export const sectorOf = new Map(Object.entries(groups).flatMap(([g, s]) => s.split(' ').map((c) => [c, g])));
export const sector = (code) => sectorOf.get(code) ?? 'lainnya';
export const sampleSector = { governance: 'lainnya', polsec: 'polkam', law: 'hukum', economy: 'ekonomi', human: 'pmk', infrastructure: 'infra', food: 'pangan' };
export const renamed = { code: 'menko-hilirisasi', name_id: 'Kementerian Koordinator Bidang Hilirisasi dan Energi', name_en: 'Coordinating Ministry for Downstream Industry and Energy', title_id: 'Menteri Koordinator Bidang Hilirisasi dan Energi', title_en: 'Coordinating Minister for Downstream Industry and Energy' };
