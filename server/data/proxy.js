// Proxy scheme: indicators published for nearly every institution, so every serving official can be shown with a result.
// The result describes the institution, not the person. See docs/METHODOLOGY.md.
export const VERSION = '4.0-proxy';
export const criteria = {
  policy: ['Integritas Pelaksanaan Tugas', 'Integrity in Carrying Out Duties', 'Indeks integritas akhir KPK serta penilaian pegawai atas pelaksanaan tugas yang bersih dan bebas perdagangan pengaruh. Proxy untuk pelaksanaan kebijakan.', 'The final KPK integrity index and staff assessment of clean conduct of duties, free from trading in influence. Proxy for policy delivery.'],
  outcome: ['Mutu Layanan Menurut Pengguna', 'Service Quality According to Users', 'Penilaian masyarakat dan mitra yang memakai layanan institusi. Proxy untuk hasil dan dampak.', 'Assessment by the public and partners who used the institution\'s services. Proxy for outcome and impact.'],
  budget: ['Pengelolaan Anggaran dan Pengadaan', 'Budget and Procurement Management', 'Penilaian pegawai atas pengelolaan anggaran serta pengadaan barang dan jasa.', 'Staff assessment of how the budget and procurement are managed.'],
  reform: ['Tata Kelola SDM dan Digital', 'People and Digital Governance', 'Pengelolaan sumber daya manusia dan kematangan pemerintahan digital.', 'Human resource management and digital government maturity.'],
  accountability: ['Akuntabilitas dan Transparansi', 'Accountability and Transparency', 'Opini audit BPK dan transparansi menurut pegawai.', 'BPK audit opinion and transparency as seen by staff.'],
  alignment: ['Keselarasan dengan Agenda Antikorupsi', 'Alignment with the Anti-Corruption Agenda', 'Upaya pencegahan, sosialisasi, dan penilaian ahli. Proxy untuk keselarasan strategis.', 'Prevention efforts, outreach, and expert assessment. Proxy for strategic alignment.'],
};
const S = ['nilai 0 sampai 100', 'score 0 to 100'];
const spi = (a, b) => [`${a} dalam Survei Penilaian Integritas KPK 2025, rentang 0 sampai 100.`, `${b} in the KPK Integrity Assessment Survey 2025, from 0 to 100.`];
// code, criterion, dimension, weight, method, params, unit, name_id, name_en, [guide_id, guide_en]
export const indicators = [
  ['X0', 'policy', 'implementation', 50, 'higher', {}, S, 'indeks integritas akhir setelah koreksi', 'final integrity index after correction', ['Indeks akhir Survei Penilaian Integritas KPK 2025, sudah dikurangi untuk kasus korupsi dan upaya memengaruhi survei.', 'Final KPK Integrity Assessment Survey 2025 index, already reduced for corruption cases and attempts to influence the survey.']],
  ['X1', 'policy', 'implementation', 30, 'higher', {}, S, 'integritas dalam pelaksanaan tugas', 'integrity in performing duties', spi('Penilaian responden internal', 'Internal respondents\' rating')],
  ['X2', 'policy', 'implementation', 20, 'higher', {}, S, 'bebas dari perdagangan pengaruh', 'freedom from trading in influence', spi('Penilaian responden internal', 'Internal respondents\' rating')],
  ['X3', 'outcome', 'effectiveness', 60, 'higher', {}, S, 'transparansi dan keadilan layanan', 'transparency and fairness of services', spi('Penilaian pengguna layanan', 'Service users\' rating')],
  ['X4', 'outcome', 'effectiveness', 40, 'higher', {}, S, 'integritas pegawai menurut pengguna layanan', 'staff integrity according to service users', spi('Penilaian pengguna layanan', 'Service users\' rating')],
  ['X5', 'budget', 'efficiency', 60, 'higher', {}, S, 'pengelolaan anggaran', 'budget management', spi('Penilaian responden internal', 'Internal respondents\' rating')],
  ['X6', 'budget', 'efficiency', 40, 'higher', {}, S, 'pengelolaan pengadaan barang dan jasa', 'procurement management', spi('Penilaian responden internal', 'Internal respondents\' rating')],
  ['X7', 'reform', 'governance', 50, 'higher', {}, S, 'pengelolaan SDM', 'human resource management', spi('Penilaian responden internal', 'Internal respondents\' rating')],
  ['X8', 'reform', 'governance', 50, 'higher', {}, ['indeks 1 sampai 5', 'index 1 to 5'], 'indeks pemerintahan digital (SPBE)', 'digital government index (SPBE)', ['Indeks SPBE 2024 dari Kementerian PANRB dibagi 5.', 'SPBE 2024 index from the Ministry of PANRB divided by 5.']],
  ['X9', 'accountability', 'governance', 50, 'scale', { levels: [{ value: 4, score: 100, id: 'WTP', en: 'Unqualified (WTP)' }, { value: 3, score: 60, id: 'WDP', en: 'Qualified (WDP)' }, { value: 2, score: 20, id: 'TMP', en: 'Disclaimer (TMP)' }, { value: 1, score: 0, id: 'TW', en: 'Adverse (TW)' }] }, ['opini', 'opinion'], 'opini BPK atas laporan keuangan', 'BPK audit opinion', ['Opini BPK atas laporan keuangan tahun 2025.', 'BPK opinion on the 2025 financial statements.']],
  ['X10', 'accountability', 'governance', 50, 'higher', {}, S, 'transparansi menurut pegawai', 'transparency according to staff', spi('Penilaian responden internal', 'Internal respondents\' rating')],
  ['X11', 'alignment', 'alignment', 40, 'higher', {}, S, 'upaya pencegahan korupsi', 'corruption prevention efforts', spi('Penilaian pengguna layanan', 'Service users\' rating')],
  ['X12', 'alignment', 'alignment', 20, 'higher', {}, S, 'sosialisasi antikorupsi', 'anti-corruption outreach', spi('Penilaian responden internal', 'Internal respondents\' rating')],
  ['X13', 'alignment', 'alignment', 40, 'higher', {}, S, 'integritas instansi menurut ahli', 'institutional integrity according to experts', spi('Penilaian responden ahli', 'Expert respondents\' rating')],
];

export const sources = {
  spi: { title: 'Hasil Survei Penilaian Integritas 2025 per Instansi', publisher: 'Komisi Pemberantasan Korupsi', url: 'https://spi.kpk.go.id/dashboard/hasil/', kind: 'official', published_at: '2025-12-09' },
  spbe: { title: 'Keputusan Menteri PANRB Nomor 663 Tahun 2024 tentang Hasil Evaluasi SPBE 2024', publisher: 'Kementerian PANRB', url: 'https://diskominfo.tulungagung.go.id/wp-content/uploads/regulasi/KEPMENPAN-RB%20No%20663%20Tahun%202024%20tentang%20Hasil%20Evaluasi%20SPBE%202024.pdf', kind: 'official', published_at: '2024-12-31' },
};

// KPK SPI 2025: index | duties | budget | procurement | staff mgmt | influence | outreach | transparency | user:integrity | user:service | user:prevention | expert | internal respondents | external respondents
const SPI = `kemenag|72.62|69.32|80.10|82.92|70.44|73.25|65.98|82.02|97.18|86.55|85.47|70.18|6490|2830
kemenkeu|82.27|83.25|92.30|95.27|82.34|88.19|84.97|92.83|98.50|85.57|86.75|81.41|12125|5496
kemenkes|75.06|71.94|80.99|84.53|74.57|75.09|68.67|81.77|98.27|86.15|85.36|68.42|6612|1626
kemensos|75.79|76.29|85.60|89.40|76.34|76.33|73.17|86.48|99.30|85.09|84.44|69.94|112|68
kemnaker|66.12|69.93|81.30|84.32|72.77|75.41|69.73|82.94|97.15|84.74|81.38|58.37|1569|1325
kemenperin|77.89|77.02|84.64|87.18|78.77|81.00|74.53|86.25|97.88|83.06|83.80|71.40|1525|1063
kemendag|69.97|78.61|85.06|89.85|76.92|81.51|76.85|86.37|97.26|84.49|85.27|68.05|1482|523
esdm|73.91|77.67|85.74|90.25|81.05|79.74|72.53|87.56|97.02|84.58|84.69|69.31|2071|274
kemenhub|65.04|75.37|82.44|87.29|74.85|76.11|70.31|84.99|96.89|85.76|85.56|63.98|7754|770
kementan|70.81|79.59|85.43|90.59|80.50|80.64|73.13|86.91|96.55|86.38|87.16|65.45|5772|3122
kkp|76.85|83.23|87.96|92.81|82.00|80.81|72.70|88.80|96.86|85.54|86.73|69.77|4349|220
atrbpn|71.30|80.95|87.53|92.56|77.61|80.93|75.15|88.16|88.81|77.10|80.39|63.89|2758|4501
polri|71.49|78.70|81.69|86.70|74.87|77.38|69.72|88.69|92.21|84.25|85.23|59.78|34380|11550
kejagung|71.34|74.48|87.13|91.37|77.59|80.12|77.04|90.92|96.38|89.06|89.25|55.91|894|376
bkkbn|82.12|78.76|85.53|90.83|80.08|80.91|76.01|86.12|98.85|86.47|89.13|74.00|1485|528
kemenp2mi|78.68|80.70|86.59|89.44|77.22|78.21|72.10|86.60|94.90|84.97|82.77|69.26|567|460
bpkp|79.94|80.11|87.24|91.74|78.95|84.17|79.69|88.17|99.26|86.95|89.19|77.19|1380|829
bps|79.39|85.17|90.96|93.69|82.11|86.69|80.54|89.92|99.23|86.56|87.88|74.07|4586|626
kemendagri|69.99|66.24|76.04|78.70|62.76|70.87|62.52|79.28|98.39|83.68|87.15|63.78|601|1754
kemenkum|77.17|80.83|85.97|89.69|79.14|80.92|73.92|89.31|97.77|86.58|88.03|68.32|2057|496
kemenimipas|75.96|82.49|85.96|90.48|80.11|81.44|77.61|89.68|97.14|89.26|89.67|67.00|7877|1683
kemenhut|74.28|75.57|82.92|88.63|73.43|76.87|67.82|84.24|97.35|85.19|84.53|67.80|4698|599
komdigi|70.26|73.80|83.64|86.27|74.68|78.88|71.50|83.99|98.63|86.95|83.48|67.03|1878|890
kemenumkm|80.43|80.44|84.42|87.81|78.08|76.78|71.91|85.13|96.56|84.44|87.00|76.56|263|47
klh|76.52|77.22|83.91|88.35|74.08|76.97|68.32|83.03|97.67|83.22|85.22|72.77|822|60
kemenpu|72.01|77.37|85.29|90.76|80.02|80.34|72.40|87.23|98.39|86.38|89.05|68.18|7529|685
kemdiktisaintek|71.09|66.39|76.82|79.19|68.88|71.79|66.22|78.99|97.15|83.67|81.49|67.55|14061|72
kemendikdasmen|74.70|76.30|84.18|88.47|77.92|77.94|70.02|86.35|98.19|87.76|85.69|67.56|1985|1243
kemenpkp|75.71|80.34|87.06|93.45|79.75|80.67|75.16|87.35|97.60|84.34|88.35|66.13|420|416
kemenham|77.31|83.15|84.88|91.00|79.20|80.67|74.57|85.79|96.65|84.03|87.73|74.32|550|64
kemenkop|74.69|83.43|86.57|90.29|81.57|78.18|70.41|85.71|93.63|77.42|77.13|69.33|135|44
kemenpar|78.03|76.84|84.69|86.23|77.28|78.72|69.13|84.81|94.59|86.16|84.12|72.07|1108|547
kemenbud|73.70|76.62|81.87|85.71|75.79|73.71|60.76|81.53|95.99|83.21|81.99|63.54|753|83
ekraf|82.77|83.94|88.28|90.28|79.87|80.56|76.62|86.13|97.90|88.51|83.21|75.93|319|417
kemlu|79.73|80.48|91.09|93.26|79.24|84.20|77.75|86.90|96.67|86.49|78.74|76.51|262|80
kemendes|75.20|71.73|79.93|82.26|70.10|72.10|70.29|81.26|97.13|81.08|84.49|64.41|1532|694
panrb|77.38|76.39|85.71|87.37|75.36|77.80|76.24|84.60|99.03|84.60|89.38|70.96|269|103
kbumn|75.73|88.23|91.51|94.06|83.06|86.21|74.36|89.31|92.91|82.25|87.33|68.90|149|50
kemenpora|78.00|77.99|82.95|87.32|77.92|72.81|72.23|84.56|97.86|84.76|84.43|71.89|323|240
bkpm|76.58|84.73|89.15|90.28|81.70|82.94|77.94|88.01|96.21|79.62|80.01|69.82|275|449
bssn|83.71|80.33|87.17|88.77|80.52|82.14|78.65|88.53|99.41|87.75|81.87|78.82|563|384
kementrans|79.89|80.30|85.08|88.02|78.33|77.90|73.24|85.29|98.16|86.18|84.62|70.66|337|109
menko-ekon|81.77|84.14|90.02|92.56|80.49|84.08|78.05|89.24|99.65|86.97|84.63|74.97|211|63
menko-pmk|79.77|80.09|86.35|89.88|79.46|83.42|74.09|86.70|99.10|84.96|83.87|76.40|197|117
setneg|83.26|82.91|92.37|92.46|83.69|82.60|77.38|92.68|99.53|86.37|87.52|74.24|64|139
kemhan|76.03|84.13|87.58|90.76|82.89|82.01|64.97|89.41|97.08|85.77|88.03|75.10|258|48
bappenas|79.56|79.55|86.64|89.03|78.75|83.20|75.88|86.80|99.37|87.53|84.01|74.94|356|153
kemenpppa|80.44|74.37|86.67|86.59|72.71|79.37|73.84|83.61|97.52|85.79|89.34|71.90|166|111
menko-polkam|79.17|78.49|83.75|87.13|78.90|77.38|69.14|85.00|98.84|84.57|85.00|73.36|115|30
menko-pangan|80.15|81.61|84.78|87.19|76.69|78.62|70.39|84.90|97.68|79.23|82.31|74.50|90|32
menko-infra|79.80|78.58|86.10|86.33|76.39|79.94|74.32|87.44|100.00|88.00|86.90|72.17|122|38
menko-pm|82.61|87.78|89.83|92.54|80.81|82.02|77.61|86.74|98.35|87.63|85.15|74.20|92|58
menko-hukum|80.02|88.30|88.79|92.68|80.51|84.05|77.82|89.26|98.91|81.16|78.81|73.78|125|32
bgn|74.58|76.81|81.74|82.60|71.20|72.92|70.41|80.73|97.46|81.86|83.37|73.19|80|309`;
export const spi_ = new Map(SPI.split('\n').map((l) => { const [code, ...n] = l.split('|'); const v = n.map(Number); return [code, { index: v[0], duties: v[1], budget: v[2], procurement: v[3], staff: v[4], influence: v[5], outreach: v[6], transparency: v[7], user_integrity: v[8], user_service: v[9], user_prevention: v[10], expert: v[11], n_int: v[12], n_ext: v[13] }]; }));
export const spiColumn = { X0: 'index', X1: 'duties', X2: 'influence', X3: 'user_service', X4: 'user_integrity', X5: 'budget', X6: 'procurement', X7: 'staff', X10: 'transparency', X11: 'user_prevention', X12: 'outreach', X13: 'expert' };

// Institutions the KPK survey does not list separately. [code of the institution used, basis, reason id, reason en]
export const stand = {
  kemenhaj: ['kemenag', 'predecessor', 'Kementerian Haji dan Umrah belum disurvei terpisah. Dipakai nilai Kementerian Agama, yang sebelumnya menangani haji.', 'The Ministry of Hajj has not been surveyed separately. The Ministry of Religious Affairs, which previously handled the hajj, is used.'],
  bpbumn: ['kbumn', 'predecessor', 'BP BUMN belum disurvei terpisah. Dipakai nilai Kementerian BUMN, institusi asalnya.', 'BP BUMN has not been surveyed separately. The Ministry of State-Owned Enterprises, its origin, is used.'],
  bran: ['atrbpn', 'predecessor', 'Badan Reforma Agraria Nasional baru dibentuk 2026. Dipakai nilai Kementerian ATR/BPN, yang menangani urusan agraria.', 'The National Agrarian Reform Agency was formed in 2026. The Ministry of Agrarian Affairs is used.'],
  'menko-hilirisasi': ['esdm', 'reference', 'Kementerian koordinator ini baru dibentuk 2026. Dipakai nilai Kementerian ESDM sebagai rujukan.', 'This coordinating ministry was formed in 2026. The Ministry of Energy is used as a reference.'],
  ksp: ['setneg', 'reference', 'Kantor Staf Presiden tidak tercantum dalam survei. Dipakai nilai Kementerian Sekretariat Negara sebagai rujukan lingkungan kepresidenan.', 'The Presidential Staff Office is not in the survey. The Ministry of State Secretariat is used as the reference for the presidency.'],
  setkab: ['setneg', 'reference', 'Sekretariat Kabinet tidak tercantum dalam survei 2025. Dipakai nilai Kementerian Sekretariat Negara sebagai rujukan.', 'The Cabinet Secretariat is not in the 2025 survey. The Ministry of State Secretariat is used as a reference.'],
  bakom: ['setneg', 'reference', 'Badan Komunikasi Pemerintah tidak tercantum dalam survei. Dipakai nilai Kementerian Sekretariat Negara sebagai rujukan.', 'The Government Communication Agency is not in the survey. The Ministry of State Secretariat is used as a reference.'],
  den: ['setneg', 'reference', 'Dewan Ekonomi Nasional tidak tercantum dalam survei. Dipakai nilai Kementerian Sekretariat Negara sebagai rujukan.', 'The National Economic Council is not in the survey. The Ministry of State Secretariat is used as a reference.'],
  bin: ['menko-polkam', 'reference', 'Badan Intelijen Negara tidak tercantum dalam survei. Dipakai nilai Kemenko Polkam sebagai rujukan bidang.', 'The State Intelligence Agency is not in the survey. The Coordinating Ministry for Political and Security Affairs is used as the field reference.'],
  tni: ['kemhan', 'reference', 'TNI tidak tercantum terpisah dalam survei. Dipakai nilai Kementerian Pertahanan sebagai rujukan.', 'The Armed Forces are not listed separately in the survey. The Ministry of Defense is used as a reference.'],
  barantin: ['kementan', 'predecessor', 'Badan Karantina Indonesia tidak tercantum dalam survei. Dipakai nilai Kementerian Pertanian, asal fungsi karantina pertanian.', 'The Quarantine Agency is not in the survey. The Ministry of Agriculture, origin of the agricultural quarantine function, is used.'],
  pantura: ['menko-infra', 'reference', 'Otorita Pantura tidak tercantum dalam survei. Dipakai nilai Kemenko Infrastruktur sebagai rujukan bidang.', 'The North Java Coast Authority is not in the survey. The Coordinating Ministry for Infrastructure is used as the field reference.'],
  oikn: ['kemenpu', 'reference', 'Otorita IKN tidak tercantum dalam survei. Dipakai nilai Kementerian Pekerjaan Umum sebagai rujukan bidang.', 'The Nusantara Capital Authority is not in the survey. The Ministry of Public Works is used as the field reference.'],
};
// SPBE 2024 was measured before the ministries were split. code | index | institution measured, empty when it is the same one
export const spbe = `menko-polkam|3.08|Kemenko Polhukam
menko-hukum|3.08|Kemenko Polhukam
menko-ekon|4.00|
menko-pmk|3.46|
menko-pm|3.46|Kemenko PMK
menko-infra|3.92|Kemenko Marves
menko-pangan|4.00|Kemenko Perekonomian
menko-hilirisasi|3.92|Kemenko Marves
setneg|3.95|
kemendagri|4.21|
kemlu|3.93|
kemhan|3.88|
kemenag|4.63|
kemenkum|4.36|Kementerian Hukum dan HAM
kemenham|4.36|Kementerian Hukum dan HAM
kemenimipas|4.36|Kementerian Hukum dan HAM
kemenkeu|4.74|
kemendikdasmen|4.02|Kemendikbudristek
kemdiktisaintek|4.02|Kemendikbudristek
kemenbud|4.02|Kemendikbudristek
kemenkes|3.73|
kemensos|3.58|
kemnaker|3.42|
kemenp2mi|3.38|BP2MI
kemenperin|3.44|
kemendag|4.22|
esdm|3.60|
kemenpu|4.35|Kementerian PUPR
kemenpkp|4.35|Kementerian PUPR
kemendes|4.46|Kemendes PDTT
kementrans|4.46|Kemendes PDTT
kemenhub|4.60|
komdigi|4.75|Kementerian Kominfo
kementan|4.00|
kemenhut|3.99|Kementerian LHK
kkp|3.99|
atrbpn|4.10|
bappenas|4.15|
panrb|4.33|
bkkbn|3.51|BKKBN
klh|3.99|Kementerian LHK
bkpm|3.54|
kemenkop|3.98|Kementerian Koperasi dan UKM
kemenumkm|3.98|Kementerian Koperasi dan UKM
kemenpar|4.68|Kemenparekraf
ekraf|4.68|Kemenparekraf
kemenpppa|3.63|
kemenpora|3.75|
kemenhaj|4.63|Kementerian Agama
bpbumn|4.64|Kementerian BUMN
kejagung|4.13|
bin|4.20|
ksp|3.93|
bakom|3.95|Kemensetneg
setkab|2.90|
bgn|3.73|Kementerian Kesehatan
bran|4.10|Kementerian ATR/BPN
barantin|4.00|Kementerian Pertanian
den|3.95|Kemensetneg
bssn|4.06|
bpkp|4.31|
bps|4.53|
pantura|3.92|Kemenko Marves
tni|3.88|Kementerian Pertahanan
polri|3.47|
oikn|4.35|Kementerian PUPR`.split('\n').map((l) => l.split('|'));
/** Older names count as predecessors. The rest are only references. */
export const spbeReference = new Set(['bakom', 'den', 'bgn', 'pantura', 'tni', 'oikn', 'menko-hilirisasi']);
