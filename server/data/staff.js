// Civil servants (ASN, meaning PNS and PPPK) at each institution. Context only, never part of a score.
// Institutions without a published figure are in `absent`, with the reason the comparison page shows instead.
export const VERSION = 6;
export const sources = {
  bkn: { title: 'Surat Deputi BKN Nomor 6177/B-SI.02.01/SD/E/2025, Lampiran Jumlah Pegawai per Instansi (salinan di Scribd)', publisher: 'Badan Kepegawaian Negara', url: 'https://www.scribd.com/document/849962917/Instansi-Progres-Penerapan-Multi-Factor-Authentication-MFA', kind: 'official', published_at: '2025-04-11' },
  haji: { title: 'Ditjen Haji Kemenag Bubar, 3.935 ASN Dialihkan ke Kemenhaj', publisher: 'Tirto', url: 'https://tirto.id/ditjen-haji-kemenag-bubar-3935-asn-dialihkan-ke-kemenhaj-hswj', kind: 'media', published_at: '2026-03-12' },
  bgn: { title: 'Sebanyak 32 Ribu Pegawai BGN Bakal Jadi PPPK Mulai 1 Februari 2026', publisher: 'Republika', url: 'https://news.republika.co.id/berita/t9746z348/sebanyak-32-ribu-pegawai-bgn-bakal-jadi-pppk-mulai-1-februari-2026', kind: 'media', published_at: '2026-01-20' },
};
const twice = (n) => [`BKN mencantumkan nama ini dua kali. Angka yang dipakai adalah yang lebih besar, baris satunya berisi ${n}.`, `BKN lists this name twice. The larger figure is used, the other row shows ${n.replace('.', ',')}.`];
const was = (a, b) => [`Tercatat di BKN dengan nama lama, ${a}.`, `Listed by BKN under its former name, ${b}.`];
const join = (...xs) => [xs.map((x) => x[0]).join(' '), xs.map((x) => x[1]).join(' ')];
export const notes = {
  kemenhaj: ['ASN yang dialihkan dari Kementerian Agama. Pegawai pindahan dari instansi lain belum termasuk.', 'Civil servants moved from the Ministry of Religious Affairs. Transfers from other institutions are not included.'],
  kkp: twice('4.540'), kemenhub: twice('1.085'),
  komdigi: join(was('Kementerian Komunikasi dan Informatika', 'the Ministry of Communication and Informatics'), twice('3.003')),
  bkkbn: was('Badan Kependudukan dan Keluarga Berencana Nasional', 'the National Population and Family Planning Agency'),
  kemenp2mi: was('Badan Pelindungan Pekerja Migran Indonesia', 'the Indonesian Migrant Worker Protection Agency'),
  bkpm: was('Badan Koordinasi Penanaman Modal', 'the Investment Coordinating Board'),
  bpbumn: ['Angka Kementerian BUMN, sebelum menjadi Badan Pengaturan BUMN.', 'Figure for the Ministry of State-Owned Enterprises, before it became the SOE Regulatory Agency.'],
  polri: ['Hanya pegawai ASN, tidak termasuk anggota Polri.', 'Civil servants only, police officers are not included.'],
  kemhan: ['Hanya pegawai ASN, tidak termasuk prajurit TNI.', 'Civil servants only, military personnel are not included.'],
  bgn: ['ASN yang sudah bertugas menurut Kepala BGN, sebelum pengangkatan 32.000 PPPK berikutnya.', 'Civil servants in post according to the Head of BGN, before the next 32,000 contract staff were appointed.'],
};
// code|number|source|date, in the order of the BKN table
export const staff = `kemensos|3076
menko-polkam|266
kemenpar|1896
bps|18097
bappenas|1103
kemenhut|17558
kemendes|1649
klh|1910
kemnaker|3551
bssn|1699
kemenpppa|476
kemenimipas|57541
bkkbn|20759
kemenpu|20575
kemenpora|1164
kemenag|263246
ekraf|389
kkp|12295
komdigi|5205
kemendag|2848
kemenham|1094
menko-ekon|622
kemenpkp|1216
kemenkes|56778
atrbpn|20903
menko-hukum|268
kementrans|390
kemendikdasmen|9507
kemenkum|6571
kemdiktisaintek|115322
esdm|5239
kemenumkm|488
menko-infra|334
kemenhub|37481
kemenp2mi|1158
bkpm|689
panrb|720
menko-pmk|375
kemlu|3508
menko-pangan|144
kementan|11728
kemenbud|2708
polri|18459
kemenkop|328
kemhan|44933
kemenperin|5878
setneg|2152
kemendagri|5503
oikn|312
kejagung|35205
bpkp|5817
kemenkeu|77826
bpbumn|517
menko-pm|36
bgn|2080|bgn|2026-01-20
kemenhaj|3935|haji|2026-03-10`.split('\n').map((l) => { const [code, n, s = 'bkn', d = '2025-04-11'] = l.split('|'); return [code, Number(n), s, d]; });
const later = ['Dibentuk setelah daftar pegawai BKN April 2025 terbit.', 'Formed after the April 2025 staff list of BKN.'], unlisted = ['Tidak tercantum dalam daftar pegawai BKN.', 'Not in the staff list of BKN.'];
export const absent = { 'menko-hilirisasi': later, bran: later, bakom: later, pantura: later, bin: unlisted, ksp: unlisted, setkab: unlisted, den: unlisted, barantin: unlisted, tni: ['ASN di lingkungan TNI tercatat di Kementerian Pertahanan.', 'Civil servants in the armed forces are counted under the Ministry of Defense.'] };
