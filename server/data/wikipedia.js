// Education and earlier posts read from Indonesian Wikipedia infoboxes on 23 December 2026. Enters as 'pending'.
export const VERSION = 2;
const T = `Dudung Abdurachman|Dudung Abdurachman
Muhammad Sarmuji|Muhammad Sarmuji
Iftitah Sulaiman Suryanagara|Muhammad Iftitah Sulaiman Suryanagara
Mohammad Jumhur Hidayat|Jumhur Hidayat
Arifatul Choiri Fauzi|Arifah Choiri Fauzi
Lodewijk F. Paulus|Lodewijk Freidrich Paulus
Drajad Hari Wibowo|Drajad Wibowo
Muhammad Anis Matta|Anis Matta
Donny Ermawan Taufanto|Donny Ermawan
Edward Omar Sharif Hiariej|Eddy Hiariej
M. Maulana Bungaran|Maulana Bungaran
Giring Ganesha Djumaryo|Giring Ganesha
Ni Luh Enik Ermawati|Ni Luh Puspa
Sugiono|Sugiono (politikus)
Abdul Muhaimin Iskandar|Muhaimin Iskandar
Muhammad Tito Karnavian|Tito Karnavian
Budi Santoso|Budi Santoso (birokrat)
Meutya Viada Hafid|Meutya Hafid
Rosan Perkasa Roeslani|Rosan Roeslani
Maman Abdurrahman|Maman Abdurrahman (politikus)
Ratu Ayu Isyana Bagoes Oka|Isyana Bagoes Oka
Diaz Faisal Malik Hendropriyono|Diaz Hendropriyono
Sanitiar Burhanuddin|ST Burhanuddin
Didit Herdiawan Ashaf|Didit Herdiawan`;
const TITLES = Object.fromEntries(T.split('\n').map((l) => l.split('|')));
export const pageUrl = (name) => `https://id.wikipedia.org/wiki/${encodeURI((TITLES[name] ?? name).replace(/ /g, '_'))}`;
export const pageTitle = (name) => TITLES[name] ?? name;

// name | level:campus:year ; ...   An empty level means the source names only the campus.
export const education = `Dudung Abdurachman|:Akademi Militer:1988
Natalius Pigai|:Sekolah Tinggi Pembangunan Masyarakat Desa APMD:;:Universitas Indonesia:
Mukhtarudin|:Universitas Lambung Mangkurat:
Muhammad Sarmuji|:Universitas Jember:;:Universitas Indonesia:
Dody Hanggodo|S1:Institut Teknologi Bandung:1989;S2:University of Tulsa:1992
Iftitah Sulaiman Suryanagara|:Akademi Militer:
Mohammad Jumhur Hidayat|:Institut Teknologi Bandung:;S1:Universitas Nasional:;S2:Universitas Indonesia:
Arifatul Choiri Fauzi|:UIN Sunan Kalijaga:;:Universitas Indonesia:
Mochamad Irfan Yusuf|S1:Universitas Brawijaya:1985;S2:Universitas Brawijaya:;S3:UIN Maulana Malik Ibrahim:
Lodewijk F. Paulus|:AKABRI:1981
Drajad Hari Wibowo|S1:Institut Pertanian Bogor:;S2:University of Queensland:;S3:University of Queensland:
Bambang Eko Suhariyanto|:Sepamilwa:1987;:Universitas Jember:;:Universitas Indonesia:;:Universitas Brawijaya:
Ribka Haluk|S1:Universitas Cenderawasih:;S2:Universitas Garut:;S3:Universitas Cenderawasih:
Akhmad Wiyagus|:Akademi Kepolisian:1989
Muhammad Anis Matta|:Lembaga Ilmu Pengetahuan Islam dan Arab:;:Lembaga Ketahanan Nasional:
Donny Ermawan Taufanto|:Akademi Angkatan Udara:1988
Yusuf Jauhari|:Akademi Angkatan Udara:1990
Richard Taruli Horja Tampubolon|:Akademi Militer:1992
Muhammad Syafi'i|S1:Universitas Sumatera Utara:1988;S2:Universitas Sumatera Utara:2007;S3:Universitas PTIQ Jakarta:2026
Edward Omar Sharif Hiariej|S1:Universitas Gadjah Mada:1998;S2:Universitas Gadjah Mada:2004;S3:Universitas Gadjah Mada:2009
Mugiyanto|:Universitas Gadjah Mada:
M. Maulana Bungaran|S1:Universitas Lampung:;S2:Universitas Indonesia:
Juda Agung|:Institut Pertanian Bogor:;:University of Birmingham:
Nurkholisoh Ibnu Aman|S1:Institut Teknologi Bandung:;S2:Chalmers University of Technology:;S2:University of Chicago:;S3:University of Edinburgh:
Fauzan|:Universitas Muhammadiyah Malang:;:Universitas Negeri Malang:;:Universitas Negeri Surabaya:
Giring Ganesha Djumaryo|S1:Universitas Terbuka:
Benjamin Paulus Octavianus|:Universitas Kristen Indonesia:;:Universitas Brawijaya:
Agus Jabo Priyono|:Universitas Sebelas Maret:
Afriansyah Noor|S1:Institut Sains dan Teknologi Nasional:1997;S2:STIAMI:2010;S3:Universitas Sriwijaya:2024
Christina Aryani|:STIE IPWI Jakarta:;:Universitas Katolik Indonesia Atma Jaya:;:Universitas Indonesia:
Dzulfikar Ahmad Tawalla|S1:Universitas Muhammadiyah Makassar:2013;S2:STIKOM InterStudi:2021
Yuliot Tanjung|S1:Universitas Andalas:;S2:Sekolah Tinggi Manajemen PPM:2013
Diana Kusumastuti|S1:Universitas Diponegoro:;S2:Institut Teknologi Bandung:
Ahmad Riza Patria|:Institut Sains dan Teknologi Nasional:;:Institut Teknologi Bandung:
Suntana|:Akademi Kepolisian:1989
Angga Raka Prabowo|:Universitas Jayabaya:
Muhammad Saleh Mustafa|:Akademi Militer:1991
Alim Setiawan Slamet|S1:Institut Pertanian Bogor:;S2:Institut Pertanian Bogor:;S3:Ehime University:
Rohmat Marzuki|S1:Universitas Gadjah Mada:
Irwan Meilano|S1:Institut Teknologi Bandung:1997;S2:Nagoya University:2003;S3:Nagoya University:2006
Purwadi Arianto|:Akademi Kepolisian:1988;:Perguruan Tinggi Ilmu Kepolisian:1995
Todotua Pasaribu|:Universitas Trisakti:
Farida Farichah|S1:Universitas Negeri Semarang:;S2:Institut Pertanian Bogor:
Helvi Yuni Moraza|:Universitas Andalas:;:Universitas Pasundan:
Ni Luh Enik Ermawati|:STIE Nobel Indonesia Makassar:
Irene Umar|:Universitas Presiden:
Veronica Tan|:Universitas Pelita Harapan:
Dahnil Anzar Simanjuntak|:STIE Ahmad Dahlan:;:Universitas Indonesia:;:Universitas Diponegoro:
Muhammad Herindra|:Akademi Militer:1987;:University of Salford:;:Universiti Kebangsaan Malaysia:
Teddy Indra Wijaya|:Akademi Militer:;S1:Universitas Jenderal Achmad Yani:;S2:Universitas Indonesia:
Dedi Prasetyo|:Akademi Kepolisian:1990;:Perguruan Tinggi Ilmu Kepolisian:1999
Luhut Binsar Pandjaitan|:Akademi Militer:;:George Washington University:;:National Defense University:
Muhammad Yusuf Ateh|:Sekolah Tinggi Akuntansi Negara:1992;S2:University of Adelaide:2001;S3:Universitas Indonesia:2020
Amalia Adininggar Widyasanti|S1:Institut Teknologi Bandung:;S2:Institut Teknologi Bandung:;S2:Rensselaer Polytechnic Institute:;S3:University of Melbourne:2005
Agus Subiyanto|:Akademi Militer:1991
Suyudi Ario Seto|:Akademi Kepolisian:1994;S1:Perguruan Tinggi Ilmu Kepolisian:;S1:Universitas Langlangbuana:;S2:Universitas Indonesia:
Basuki Hadimuljono|:Universitas Gadjah Mada:;:Colorado State University:
Ariyo Windutomo|:Akademi Militer:1996;S2:Universitas Pertahanan Indonesia:
Syahganda Nainggolan|:Institut Teknologi Bandung:;S3:Universitas Indonesia:2015
Listyo Sigit Prabowo|:Akademi Kepolisian:1991;S2:Universitas Indonesia:2005`;

// name | post~from~to ; ...
export const careers = `Muhammad Anis Matta|Wakil Ketua Dewan Perwakilan Rakyat~2009~2013;Anggota Dewan Perwakilan Rakyat~2004~2013;Ketua Umum Partai Gelora~2019~;Presiden Partai Keadilan Sejahtera~2013~2015;Sekretaris Jenderal Partai Keadilan Sejahtera~2003~2013
Lodewijk F. Paulus|Wakil Ketua Dewan Perwakilan Rakyat~2021~2024;Anggota Dewan Perwakilan Rakyat~2019~2024;Sekretaris Jenderal Partai Golkar~2017~2024;Komandan Kodiklat TNI Angkatan Darat~2013~2015;Panglima Kodam I/Bukit Barisan~2011~2013;Komandan Jenderal Kopassus~2009~2011
Drajad Hari Wibowo|Anggota Dewan Perwakilan Rakyat~2004~2009
Natalius Pigai|Anggota Komisi Nasional Hak Asasi Manusia~2012~2017
Donny Ermawan Taufanto|Sekretaris Jenderal Kementerian Pertahanan~2020~2024;Panglima Komando Operasi Angkatan Udara II~2019~2020
Muhammad Sarmuji|Anggota Dewan Perwakilan Rakyat~2014~2026;Sekretaris Jenderal Partai Golkar~2024~;Ketua DPD Partai Golkar Jawa Timur~2020~2025
Richard Taruli Horja Tampubolon|Kepala Staf Umum TNI~2024~2026;Panglima Kogabwilhan III~2023~2024;Inspektur Jenderal TNI Angkatan Darat~2022~2023;Panglima Kodam XVI/Pattimura~2021~2022;Komandan Komando Operasi Khusus TNI~2020~2021
Muhammad Syafi'i|Anggota Dewan Perwakilan Rakyat~2014~2024;Anggota DPRD Provinsi Sumatera Utara~2004~2009
Edward Omar Sharif Hiariej|Wakil Menteri Hukum dan Hak Asasi Manusia~2020~2023
Juda Agung|Deputi Gubernur Bank Indonesia~2022~2026
Akhmad Wiyagus|Kepala Badan Intelijen dan Keamanan Polri~2025~2025;Asisten Utama Kapolri Bidang Operasi~2025~2025;Kepala Kepolisian Daerah Jawa Barat~2023~2025;Kepala Kepolisian Daerah Lampung~2022~2023;Kepala Kepolisian Daerah Gorontalo~2020~2022
Dudung Abdurachman|Kepala Staf TNI Angkatan Darat~2021~2023;Panglima Kostrad~2021~2022;Panglima Kodam Jaya~2020~2021;Gubernur Akademi Militer~2018~2020
Mohammad Jumhur Hidayat|Kepala Badan Nasional Penempatan dan Perlindungan Tenaga Kerja Indonesia~2007~2014
Yusuf Jauhari|Kepala Badan Logistik Pertahanan~2020~
Mukhtarudin|Anggota Dewan Perwakilan Rakyat~2019~2025
Ribka Haluk|Penjabat Gubernur Papua Tengah~2022~2024;Sekretaris Daerah Provinsi Papua Tengah~2023~2024;Penjabat Bupati Yalimo~2021~2022;Penjabat Bupati Mappi~2017~2017
Mochamad Irfan Yusuf|Kepala Badan Penyelenggara Haji~2024~2025;Anggota Dewan Perwakilan Rakyat~~
Arifatul Choiri Fauzi|Ketua Umum Muslimat NU~2025~
Bambang Eko Suhariyanto|Perwira Staf Ahli Kementerian Pertahanan~2018~2023
Giring Ganesha Djumaryo|Ketua Umum Partai Solidaritas Indonesia~2021~2023
Ahmad Riza Patria|Wakil Gubernur DKI Jakarta~2020~2022;Anggota Dewan Perwakilan Rakyat~2014~2020;Ketua DPD Partai Gerindra DKI Jakarta~2020~
Muhammad Herindra|Wakil Menteri Pertahanan~2020~2024;Kepala Staf Umum TNI~2020~2020;Inspektur Jenderal TNI~2018~2020;Panglima Kodam III/Siliwangi~2016~2017;Komandan Jenderal Kopassus~2014~2016
Purwadi Arianto|Kepala Lembaga Pendidikan dan Pelatihan Polri~2023~2024;Sekretaris Utama Lembaga Ketahanan Nasional~2021~2023;Kepala Kepolisian Daerah Lampung~2018~2021;Wakil Kepala Kepolisian Daerah Metro Jaya~2017~2018
Muhammad Saleh Mustafa|Wakil Kepala Staf TNI Angkatan Darat~2025~2026;Inspektur Jenderal TNI~2024~2025;Panglima Kostrad~2023~2024;Panglima Kodam XVII/Cenderawasih~2022~2023
Suntana|Kepala Badan Intelijen dan Keamanan Polri~2023~2024;Wakil Kepala Badan Siber dan Sandi Negara~2023~2023;Kepala Kepolisian Daerah Jawa Barat~2021~2023;Kepala Kepolisian Daerah Lampung~2018~2018
Veronica Tan|Ketua TP-PKK DKI Jakarta~2014~2017
Dahnil Anzar Simanjuntak|Wakil Kepala Badan Penyelenggara Haji~2024~2025;Ketua Umum PP Pemuda Muhammadiyah~2014~2018
Christina Aryani|Anggota Dewan Perwakilan Rakyat~2019~2024
Afriansyah Noor|Wakil Kepala Badan Penyelenggara Jaminan Produk Halal~2024~2025;Sekretaris Jenderal Partai Bulan Bintang~2020~2024
Yuliot Tanjung|Wakil Menteri Investasi~2024~2024
Angga Raka Prabowo|Komisaris Utama Telkom Indonesia~2025~
Irwan Meilano|Wakil Rektor Bidang Akademik dan Kemahasiswaan Institut Teknologi Bandung~2025~2026;Dekan Fakultas Ilmu dan Teknologi Kebumian Institut Teknologi Bandung~2020~2025
Alim Setiawan Slamet|Rektor Institut Pertanian Bogor~2025~2026
Luhut Binsar Pandjaitan|Menteri Koordinator Bidang Kemaritiman dan Investasi~2016~2024;Menteri Koordinator Bidang Politik, Hukum, dan Keamanan~2015~2016;Menteri Perindustrian dan Perdagangan~2000~2001;Duta Besar Indonesia untuk Singapura~1999~2000
Basuki Hadimuljono|Menteri Pekerjaan Umum dan Perumahan Rakyat~2014~2024
Listyo Sigit Prabowo|Kepala Kepolisian Negara Republik Indonesia~2021~2026;Kepala Badan Reserse Kriminal Polri~2019~2021;Kepala Divisi Profesi dan Pengamanan Polri~2018~2019;Kepala Kepolisian Daerah Banten~2016~2018
Suyudi Ario Seto|Kepala Badan Narkotika Nasional~2025~;Kepala Kepolisian Daerah Banten~2024~2025;Wakil Kepala Kepolisian Daerah Metro Jaya~2023~2024
Agus Subiyanto|Kepala Staf TNI Angkatan Darat~2023~2023;Wakil Kepala Staf TNI Angkatan Darat~2022~2023;Panglima Kodam III/Siliwangi~2021~2022;Komandan Pasukan Pengamanan Presiden~2020~2021
Dedi Prasetyo|Wakil Kepala Kepolisian Negara Republik Indonesia~2025~2026;Inspektur Pengawasan Umum Polri~2024~2025;Asisten Kapolri Bidang Sumber Daya Manusia~2023~2024;Kepala Divisi Hubungan Masyarakat Polri~2021~2023;Kepala Kepolisian Daerah Kalimantan Tengah~2020~2021
Nugroho Sulistyo Budi|Inspektur Utama Badan Intelijen Negara~2024~2024;Staf Ahli Menteri Pertahanan Bidang Politik~2020~2024
Yusril Ihza Mahendra|Menteri Sekretaris Negara~2004~2007;Menteri Kehakiman dan Hak Asasi Manusia~2001~2004;Menteri Hukum dan Perundang-undangan~1999~2001;Anggota Dewan Perwakilan Rakyat~1999~1999;Ketua Umum Partai Bulan Bintang~2015~2024
Airlangga Hartarto|Menteri Perindustrian~2016~2019;Anggota Dewan Perwakilan Rakyat~2004~2016;Ketua Umum Partai Golkar~2017~2024
Saifullah Yusuf|Wali Kota Pasuruan~2021~2024;Wakil Gubernur Jawa Timur~2009~2019;Menteri Negara Percepatan Pembangunan Daerah Tertinggal~2004~2007;Anggota Dewan Perwakilan Rakyat~2004~2004;Sekretaris Jenderal PBNU~2022~
Agus Harimurti Yudhoyono|Menteri Agraria dan Tata Ruang~2024~2024;Ketua Umum Partai Demokrat~2020~
Sjafrie Sjamsoeddin|Wakil Menteri Pertahanan~2010~2014;Sekretaris Jenderal Kementerian Pertahanan~2013~2014;Kepala Pusat Penerangan TNI~2002~2005;Panglima Kodam Jaya~1997~1998
Abdul Muhaimin Iskandar|Wakil Ketua Dewan Perwakilan Rakyat~2019~2024;Wakil Ketua Majelis Permusyawaratan Rakyat~2018~2019;Menteri Tenaga Kerja dan Transmigrasi~2009~2014;Ketua Umum Partai Kebangkitan Bangsa~2005~
Zulkifli Hasan|Menteri Perdagangan~2022~2024;Ketua Majelis Permusyawaratan Rakyat~2014~2019;Wakil Ketua Majelis Permusyawaratan Rakyat~2019~2022;Ketua Umum Partai Amanat Nasional~2015~
Muhammad Tito Karnavian|Kepala Kepolisian Negara Republik Indonesia~2016~2019;Kepala Badan Nasional Penanggulangan Terorisme~2016~2016;Kepala Kepolisian Daerah Metro Jaya~2015~2016;Kepala Kepolisian Daerah Papua~2012~2014
Fadli Zon|Wakil Ketua Dewan Perwakilan Rakyat~2014~2019;Anggota Dewan Perwakilan Rakyat~2014~2024
Nasaruddin Umar|Imam Besar Masjid Istiqlal~2016~;Wakil Menteri Agama~2011~2014;Rektor Universitas PTIQ Jakarta~2005~
Agus Andrianto|Wakil Kepala Kepolisian Negara Republik Indonesia~2023~2024;Kepala Badan Reserse Kriminal Polri~2021~2023;Kepala Badan Pemelihara Keamanan Polri~2019~2021;Kepala Kepolisian Daerah Sumatera Utara~2018~2019
Bahlil Lahadalia|Menteri Investasi~2021~2024;Kepala Badan Koordinasi Penanaman Modal~2019~2024;Ketua Umum Himpunan Pengusaha Muda Indonesia~2015~2019;Ketua Umum Partai Golkar~2024~
Suahasil Nazara|Kepala Badan Kebijakan Fiskal~2016~2019;Wakil Menteri Keuangan~2019~2026
Budi Gunadi Sadikin|Wakil Menteri Badan Usaha Milik Negara~2019~2020
Supratman Andi Agtas|Menteri Hukum dan Hak Asasi Manusia~2024~2024;Ketua Badan Legislasi Dewan Perwakilan Rakyat~2014~2024;Anggota Dewan Perwakilan Rakyat~2014~2024
Prasetyo Hadi|Anggota Dewan Perwakilan Rakyat~2020~2024;Juru Bicara Presiden~2025~
Arrmanatha Christiawan Nasir|Utusan Tetap Indonesia untuk Perserikatan Bangsa-Bangsa~2021~2025;Duta Besar Indonesia untuk Prancis~2019~2021;Juru Bicara Kementerian Luar Negeri~2014~2019
Sugiono|Anggota Dewan Perwakilan Rakyat~2024~2024;Sekretaris Jenderal Partai Gerindra~2025~
Abdul Mu'ti|Sekretaris Umum PP Muhammadiyah~2022~
Brian Yuliarto|Kepala Badan Industri Mineral~2025~
Meutya Viada Hafid|Ketua Komisi I Dewan Perwakilan Rakyat~2019~2024;Wakil Ketua Komisi I Dewan Perwakilan Rakyat~2016~2018;Anggota Dewan Perwakilan Rakyat~2010~2024
Erick Thohir|Menteri Badan Usaha Milik Negara~2019~2025;Ketua Umum PSSI~2023~;Ketua Umum Komite Olimpiade Indonesia~2015~2019
Teuku Riefky Harsya|Anggota Dewan Perwakilan Rakyat~2005~2024;Sekretaris Jenderal Partai Demokrat~2020~2025
Nusron Wahid|Kepala Badan Nasional Penempatan dan Perlindungan Tenaga Kerja Indonesia~2014~2019;Anggota Dewan Perwakilan Rakyat~2019~2024
Maruarar Sirait|Anggota Dewan Perwakilan Rakyat~2004~2019
Raja Juli Antoni|Wakil Menteri Agraria dan Tata Ruang~2022~2024;Wakil Kepala Otorita Ibu Kota Nusantara~2024~2024;Sekretaris Jenderal Partai Solidaritas Indonesia~2023~2026
Rosan Perkasa Roeslani|Chief Executive Officer Danantara~2025~;Wakil Menteri Badan Usaha Milik Negara~2023~2023;Duta Besar Indonesia untuk Amerika Serikat~2021~2023;Ketua Umum Kamar Dagang dan Industri Indonesia~2015~2021
Wihaji|Bupati Batang~2017~2022
Otto Hasibuan|Ketua Umum Perhimpunan Advokat Indonesia~2020~
Sakti Wahyu Trenggono|Wakil Menteri Pertahanan~2019~2020
Ferry Juliantono|Wakil Menteri Koperasi~2024~2025
Yandri Susanto|Wakil Ketua Majelis Permusyawaratan Rakyat~2022~2024;Anggota Dewan Perwakilan Rakyat~2012~2024
Maman Abdurrahman|Anggota Dewan Perwakilan Rakyat~2018~2024
Widiyanti Putri Wardhana|Sekretaris Jenderal Yayasan Jantung Indonesia~2018~2024
Ratu Ayu Isyana Bagoes Oka|Sekretaris Jenderal Partai Solidaritas Indonesia~2023~2023
Didit Herdiawan Ashaf|Inspektur Jenderal Kementerian Pertahanan~2019~2019
Fahri Hamzah|Wakil Ketua Dewan Perwakilan Rakyat~2014~2019
Bima Arya Sugiarto|Wali Kota Bogor~2019~2024
Diaz Faisal Malik Hendropriyono|Staf Khusus Presiden~2016~2024;Ketua Umum Partai Keadilan dan Persatuan Indonesia~2018~2021
Arif Havas Oegroseno|Duta Besar Indonesia untuk Jerman~2018~2024;Duta Besar Indonesia untuk Belgia~2010~2015
Juri Ardiantoro|Ketua Komisi Pemilihan Umum~2016~2017
Dony Oskaria|Direktur Operasional Danantara~2025~;Wakil Menteri Badan Usaha Milik Negara~2024~2025
Sanitiar Burhanuddin|Jaksa Agung Muda Bidang Perdata dan Tata Usaha Negara~2011~2014
Faisol Riza|Anggota Dewan Perwakilan Rakyat~2018~2024
Febrian Alphyanto Ruddyard|Utusan Tetap Indonesia untuk Perserikatan Bangsa-Bangsa di Jenewa~2021~2024;Direktur Jenderal Kerja Sama Multilateral Kementerian Luar Negeri~2017~2021
Dyah Roro Esti Widya Putri|Anggota Dewan Perwakilan Rakyat~2019~2024
Atip Latipulhayat|Wakil Ketua Umum Persatuan Islam~2022~
Stella Christie|Komisaris Utama Pertamina Hulu Energi~2025~
Fajar Riza Ul Haq|Anggota Badan Pembina Harian Universitas Muhammadiyah Sukabumi~~
Luky Alfirman|Direktur Jenderal Anggaran Kementerian Keuangan~~;Direktur Jenderal Perimbangan Keuangan~~
Abdul Kadir Karding|Anggota Dewan Perwakilan Rakyat~2009~2024
Ariyo Windutomo|Kepala Sekretariat Presiden~2024~;Kepala Biro Umum Kementerian Pertahanan~2022~2024
Dante Saksono Harbuwono|Wakil Menteri Kesehatan~2020~`;
// name | Indonesian ^ English ~from~to   for posts described in the article text rather than the infobox
export const careersText = `Yassierli|Guru Besar Institut Teknologi Bandung^Professor, Institut Teknologi Bandung~~;Ketua Perhimpunan Ergonomi Indonesia^Chair, Indonesian Ergonomics Society~2015~2021;Kepala UPT Pengembangan Manusia dan Organisasi ITB^Head, Human and Organizational Development Unit, ITB~2015~2017
Budi Santoso|Kepala Pusat Data dan Informasi Kementerian Perdagangan^Head, Data and Information Center, Ministry of Trade~2017~;Atase Perdagangan di India^Trade Attach\u00e9 in India~2010~
Dody Hanggodo|Assistant Vice President Citibank^Assistant Vice President, Citibank~1993~1998;General Manager Fajrindo Group^General Manager, Fajrindo Group~1999~2002;Insinyur Perminyakan ASAMERA Oil^Petroleum Engineer, ASAMERA Oil~1989~1995
Iftitah Sulaiman Suryanagara|Komandan Peleton Yonkav 8/Kostrad^Platoon Commander, 8th Cavalry Battalion, Kostrad~~;Kontingen Garuda XXIII-A UNIFIL^Garuda XXIII-A Contingent, UNIFIL~2006~
Rachmat Pambudy|Ketua Dewan Pengawas Perum Bulog^Chair, Supervisory Board of Bulog~2003~2007;Staf Ahli Menteri Pertanian^Expert Adviser to the Minister of Agriculture~2000~2004;Komisaris Independen Nusantara Sawit Sejahtera^Independent Commissioner, Nusantara Sawit Sejahtera~2018~
Rini Widyantini|Sekretaris Kementerian PANRB^Secretary, Ministry of PANRB~2022~2024;Asisten Deputi Kelembagaan Perekonomian^Assistant Deputy for Economic Institutions~2008~2009
Mugiyanto|Tenaga Ahli Madya Kantor Staf Presiden^Expert Staff, Presidential Staff Office~~;Senior Program Officer HAM dan Demokrasi INFID^Senior Program Officer for Human Rights and Democracy, INFID~~
M. Maulana Bungaran|Advokat^Lawyer~~
Nurkholisoh Ibnu Aman|Ekonom dan Peneliti Bank Indonesia^Economist and Researcher, Bank Indonesia~2009~2026
Fauzan|Rektor Universitas Muhammadiyah Malang^Rector, Universitas Muhammadiyah Malang~2016~2024
Benjamin Paulus Octavianus|Dokter Spesialis Paru^Pulmonologist~~
Diana Kusumastuti|Direktur Jenderal Cipta Karya^Director General of Human Settlements~~2024;Komisaris Brantas Abipraya^Commissioner, Brantas Abipraya~2023~
Viva Yoga Mauladi|Anggota Komisi IV Dewan Perwakilan Rakyat^Member, Commission IV, House of Representatives~~
Nezar Patria|Wakil Menteri Komunikasi dan Informatika^Deputy Minister of Communication and Informatics~2023~2024;Anggota Dewan Pers^Member, Press Council~2016~2019;Wakil Pemimpin Redaksi CNN Indonesia Digital^Deputy Chief Editor, CNN Indonesia Digital~2014~2016;Pendiri VIVA.co.id^Co-founder, VIVA.co.id~2008~2014;Wartawan Tempo^Journalist, Tempo~1999~2008
Rohmat Marzuki|Anggota DPRD Provinsi Jawa Tengah^Member, Central Java Provincial Legislature~2019~2025
Ossy Dermawan|Staf Pribadi Presiden Keenam RI^Personal Staff to the Sixth President of Indonesia~2014~2024;Wakil Sekretaris Jenderal Partai Demokrat^Deputy Secretary General, Partai Demokrat~2021~
Todotua Pasaribu|Kepala Pengembangan Bisnis Priamanaya Djan International^Head of Business Development, Priamanaya Djan International~2009~2012;Asisten Manajer Pengembangan Bisnis Mitsui Indonesia^Assistant Manager for Business Development, Mitsui Indonesia~2003~
Farida Farichah|Tenaga Ahli Anggota Dewan Perwakilan Rakyat^Expert Staff to a House of Representatives Member~2014~2025;Asisten Ahli Kementerian Desa^Assistant Expert, Ministry of Villages~2012~2014
Helvi Yuni Moraza|Komisaris Independen Len Industri^Independent Commissioner, Len Industri~~
Ni Luh Enik Ermawati|Jurnalis dan Pembawa Acara Kompas TV^Journalist and Presenter, Kompas TV~2018~2024;Presenter Sun TV Makassar^Presenter, Sun TV Makassar~2012~
Irene Umar|Associate Director Standard Chartered Bank^Associate Director, Standard Chartered Bank~2008~2015
Teddy Indra Wijaya|Ajudan Menteri Pertahanan^Aide-de-Camp to the Minister of Defense~2020~2024;Asisten Ajudan Presiden^Assistant Aide-de-Camp to the President~2016~2019
Sudaryono|Wakil Menteri Pertanian^Deputy Minister of Agriculture~2024~2026;CEO Garuda TV^CEO, Garuda TV~2018~;Corporate Secretary Nusantara Energy^Corporate Secretary, Nusantara Energy~2014~;Asisten Pribadi Prabowo Subianto^Personal Assistant to Prabowo Subianto~2009~2014
Amalia Adininggar Widyasanti|Deputi Bidang Ekonomi Bappenas^Deputy for Economic Affairs, Bappenas~~;Staf Ahli Menteri PPN Bidang Sinergi Ekonomi dan Pembiayaan^Expert Adviser to the Planning Minister on Economic Synergy and Financing~~
Taufik Hidayat|Atlet Bulu Tangkis, Peraih Emas Olimpiade Athena^Badminton Player, Olympic Gold Medalist in Athens~2004~2004
Syahganda Nainggolan|Pendiri Sabang Merauke Circle^Founder, Sabang Merauke Circle~2010~`;

// Longest match first. Names of institutions without a settled English name stay in Indonesian.
const EN = Object.entries({
  'Wakil Ketua Umum Persatuan Islam': 'Deputy General Chair, Persatuan Islam', 'Ketua Badan Legislasi Dewan Perwakilan Rakyat': 'Chair, Legislation Committee, House of Representatives', 'Wakil Ketua Komisi I Dewan Perwakilan Rakyat': 'Deputy Chair, Commission I, House of Representatives', 'Ketua Komisi I Dewan Perwakilan Rakyat': 'Chair, Commission I, House of Representatives',
  'Wakil Ketua Dewan Perwakilan Rakyat': 'Deputy Speaker, House of Representatives', 'Anggota Dewan Perwakilan Rakyat': 'Member, House of Representatives', 'Wakil Ketua Majelis Permusyawaratan Rakyat': "Deputy Speaker, People's Consultative Assembly", 'Ketua Majelis Permusyawaratan Rakyat': "Speaker, People's Consultative Assembly", 'Anggota DPRD Provinsi': 'Member, Provincial Legislature of', 'Anggota Komisi Nasional Hak Asasi Manusia': 'Member, National Commission on Human Rights', 'Ketua Komisi Pemilihan Umum': 'Chair, General Elections Commission',
  'Wakil Kepala Kepolisian Negara Republik Indonesia': 'Deputy Chief, Indonesian National Police', 'Kepala Kepolisian Negara Republik Indonesia': 'Chief, Indonesian National Police', 'Wakil Kepala Kepolisian Daerah': 'Deputy Chief of Police,', 'Kepala Kepolisian Daerah': 'Chief of Police,', 'Kepala Badan Reserse Kriminal Polri': 'Head, Police Criminal Investigation Agency', 'Kepala Badan Intelijen dan Keamanan Polri': 'Head, Police Intelligence and Security Agency', 'Kepala Badan Pemelihara Keamanan Polri': 'Head, Police Security Maintenance Agency', 'Kepala Divisi Profesi dan Pengamanan Polri': 'Head, Police Professional Conduct Division', 'Kepala Divisi Hubungan Masyarakat Polri': 'Head, Police Public Relations Division', 'Kepala Lembaga Pendidikan dan Pelatihan Polri': 'Head, Police Education and Training Institute', 'Inspektur Pengawasan Umum Polri': 'Inspector General of Supervision, Police', 'Asisten Utama Kapolri Bidang Operasi': 'Principal Assistant to the Police Chief for Operations', 'Asisten Kapolri Bidang Sumber Daya Manusia': 'Assistant to the Police Chief for Human Resources',
  'Wakil Kepala Staf TNI Angkatan Darat': 'Deputy Chief of Staff, Army', 'Kepala Staf TNI Angkatan Darat': 'Chief of Staff, Army', 'Kepala Staf Umum TNI': 'Chief of General Staff, Armed Forces', 'Inspektur Jenderal TNI Angkatan Darat': 'Inspector General, Army', 'Inspektur Jenderal TNI': 'Inspector General, Armed Forces', 'Komandan Jenderal Kopassus': 'Commanding General, Army Special Forces', 'Panglima Kostrad': 'Commander, Army Strategic Reserve', 'Panglima Kodam': 'Commander, Military Region', 'Panglima Kogabwilhan III': 'Commander, Joint Regional Defense Command III', 'Panglima Komando Operasi Angkatan Udara II': 'Commander, Air Force Operations Command II', 'Komandan Komando Operasi Khusus TNI': 'Commander, Armed Forces Special Operations Command', 'Komandan Kodiklat TNI Angkatan Darat': 'Commander, Army Doctrine, Education, and Training', 'Komandan Pasukan Pengamanan Presiden': 'Commander, Presidential Security Force', 'Gubernur Akademi Militer': 'Governor, Military Academy', 'Kepala Pusat Penerangan TNI': 'Head, Armed Forces Information Center', 'Perwira Staf Ahli Kementerian Pertahanan': 'Expert Staff Officer, Ministry of Defense', 'Kepala Badan Logistik Pertahanan': 'Head, Defense Logistics Agency', 'Staf Ahli Menteri Pertahanan Bidang Politik': 'Expert Adviser to the Defense Minister on Politics', 'Inspektur Utama Badan Intelijen Negara': 'Principal Inspector, State Intelligence Agency', 'Kepala Biro Umum Kementerian Pertahanan': 'Head, General Affairs Bureau, Ministry of Defense', 'Kepala Sekretariat Presiden': 'Head, Presidential Secretariat',
  'Menteri Koordinator Bidang Kemaritiman dan Investasi': 'Coordinating Minister for Maritime Affairs and Investment', 'Menteri Koordinator Bidang Politik, Hukum, dan Keamanan': 'Coordinating Minister for Political, Legal, and Security Affairs', 'Menteri Perindustrian dan Perdagangan': 'Minister of Industry and Trade', 'Menteri Pekerjaan Umum dan Perumahan Rakyat': 'Minister of Public Works and Housing', 'Menteri Sekretaris Negara': 'Minister of State Secretariat', 'Menteri Kehakiman dan Hak Asasi Manusia': 'Minister of Justice and Human Rights', 'Menteri Hukum dan Perundang-undangan': 'Minister of Law and Legislation', 'Wakil Menteri Hukum dan Hak Asasi Manusia': 'Deputy Minister of Law and Human Rights', 'Menteri Hukum dan Hak Asasi Manusia': 'Minister of Law and Human Rights', 'Menteri Perindustrian': 'Minister of Industry', 'Menteri Perdagangan': 'Minister of Trade', 'Menteri Negara Percepatan Pembangunan Daerah Tertinggal': 'State Minister for Disadvantaged Regions', 'Wakil Menteri Agraria dan Tata Ruang': 'Deputy Minister of Agrarian Affairs and Spatial Planning', 'Menteri Agraria dan Tata Ruang': 'Minister of Agrarian Affairs and Spatial Planning', 'Menteri Tenaga Kerja dan Transmigrasi': 'Minister of Manpower and Transmigration', 'Wakil Menteri Pertahanan': 'Deputy Minister of Defense', 'Wakil Menteri Agama': 'Deputy Minister of Religious Affairs', 'Wakil Menteri Investasi': 'Deputy Minister of Investment', 'Menteri Investasi': 'Minister of Investment', 'Wakil Menteri Keuangan': 'Deputy Minister of Finance', 'Wakil Menteri Kesehatan': 'Deputy Minister of Health', 'Wakil Menteri Koperasi': 'Deputy Minister of Cooperatives', 'Wakil Menteri Badan Usaha Milik Negara': 'Deputy Minister of State-Owned Enterprises', 'Menteri Badan Usaha Milik Negara': 'Minister of State-Owned Enterprises',
  'Kepala Badan Koordinasi Penanaman Modal': 'Head, Investment Coordinating Board', 'Kepala Badan Kebijakan Fiskal': 'Head, Fiscal Policy Agency', 'Kepala Badan Nasional Penanggulangan Terorisme': 'Head, National Counterterrorism Agency', 'Kepala Badan Narkotika Nasional': 'Head, National Narcotics Agency', 'Kepala Badan Industri Mineral': 'Head, Mineral Industry Agency', 'Wakil Kepala Badan Siber dan Sandi Negara': 'Deputy Head, National Cyber and Crypto Agency', 'Wakil Kepala Badan Penyelenggara Haji': 'Deputy Head, Hajj Organizing Agency', 'Kepala Badan Penyelenggara Haji': 'Head, Hajj Organizing Agency', 'Wakil Kepala Badan Penyelenggara Jaminan Produk Halal': 'Deputy Head, Halal Product Assurance Agency', 'Wakil Kepala Otorita Ibu Kota Nusantara': 'Deputy Head, Nusantara Capital Authority', 'Kepala Badan Nasional Penempatan dan Perlindungan Tenaga Kerja Indonesia': 'Head, National Agency for Placement and Protection of Migrant Workers', 'Sekretaris Utama Lembaga Ketahanan Nasional': 'Principal Secretary, National Resilience Institute',
  'Sekretaris Jenderal Kementerian Pertahanan': 'Secretary General, Ministry of Defense', 'Inspektur Jenderal Kementerian Pertahanan': 'Inspector General, Ministry of Defense', 'Direktur Jenderal Anggaran Kementerian Keuangan': 'Director General of Budget, Ministry of Finance', 'Direktur Jenderal Perimbangan Keuangan': 'Director General of Fiscal Balance', 'Direktur Jenderal Kerja Sama Multilateral Kementerian Luar Negeri': 'Director General of Multilateral Cooperation, Ministry of Foreign Affairs', 'Deputi Gubernur Bank Indonesia': 'Deputy Governor, Bank Indonesia', 'Jaksa Agung Muda Bidang Perdata dan Tata Usaha Negara': 'Deputy Attorney General for Civil and State Administrative Affairs', 'Juru Bicara Kementerian Luar Negeri': 'Spokesperson, Ministry of Foreign Affairs', 'Juru Bicara Presiden': 'Presidential Spokesperson', 'Staf Khusus Presiden': 'Special Staff to the President',
  'Utusan Tetap Indonesia untuk Perserikatan Bangsa-Bangsa di Jenewa': 'Permanent Representative of Indonesia to the United Nations in Geneva', 'Utusan Tetap Indonesia untuk Perserikatan Bangsa-Bangsa': 'Permanent Representative of Indonesia to the United Nations', 'Duta Besar Indonesia untuk Amerika Serikat': 'Ambassador of Indonesia to the United States', 'Duta Besar Indonesia untuk Prancis': 'Ambassador of Indonesia to France', 'Duta Besar Indonesia untuk Jerman': 'Ambassador of Indonesia to Germany', 'Duta Besar Indonesia untuk Belgia': 'Ambassador of Indonesia to Belgium', 'Duta Besar Indonesia untuk Singapura': 'Ambassador of Indonesia to Singapore',
  'Penjabat Gubernur': 'Acting Governor of', 'Wakil Gubernur': 'Deputy Governor of', 'Penjabat Bupati': 'Acting Regent of', Bupati: 'Regent of', 'Wali Kota': 'Mayor of', 'Sekretaris Daerah Provinsi': 'Provincial Secretary of',
  'Ketua Umum': 'General Chair,', 'Ketua DPD': 'Regional Chair,', 'Ketua TP-PKK': 'Chair, TP-PKK', 'Sekretaris Jenderal': 'Secretary General,', 'Sekretaris Umum': 'General Secretary,', 'Presiden Partai': 'President, Partai', 'Komisaris Utama': 'President Commissioner,', 'Direktur Operasional': 'Chief Operating Officer,', 'Wakil Rektor Bidang Akademik dan Kemahasiswaan': 'Vice Rector for Academic and Student Affairs,', Rektor: 'Rector,', 'Dekan Fakultas Ilmu dan Teknologi Kebumian': 'Dean, Faculty of Earth Sciences and Technology,', 'Imam Besar Masjid Istiqlal': 'Grand Imam, Istiqlal Mosque', 'Anggota Badan Pembina Harian': 'Board Member,', 'Chief Executive Officer': 'Chief Executive Officer,',
}).sort((a, b) => b[0].length - a[0].length);
export const toEnglish = (s) => { const m = EN.find(([k]) => s === k || s.startsWith(`${k} `)); return m ? m[1] + s.slice(m[0].length) : s; };
/** Party offices are kept apart from public office. */
export const careerKind = (s) => (/\bPartai\b/.test(s) ? 'political' : /Komisaris|Advokat|Dokter|Guru Besar|Ergonomi|UPT|Citibank|Fajrindo|ASAMERA|INFID|Ekonom|VIVA|CNN|Tempo|Mitsui|Priamanaya|Kompas TV|Sun TV|Standard|Garuda TV|Nusantara Energy|Asisten Pribadi|Staf Pribadi|Atlet|Sabang|Peleton|Danantara|Kamar Dagang|Pengusaha|Rektor|Dekan|Universitas|Muhammadiyah|NU\b|PBNU|PSSI|Olimpiade|Advokat|Yayasan|Persatuan Islam|Istiqlal|PKK|Badan Pembina Harian/.test(s) ? 'career' : 'public_position');

/** name | net | filing date or empty | reporting year | source key | rounded */
export const lhkpn = `Stella Christie|4790077830|2024-12-09|2024|rmolw
Atip Latipulhayat|3608674407|2024-11-14|2024|rmolw
Giring Ganesha Djumaryo|10853129571||2024|rmolw
Ratu Ayu Isyana Bagoes Oka|9008948382|2024-12-11|2024|rmolw
Taufik Hidayat|78967141850|2024-11-22|2024|rmolw
Angga Raka Prabowo|33106168836|2024-08-25|2024|rmolw
Dzulfikar Ahmad Tawalla|7990000000|2024-11-13|2024|rmolw
Mugiyanto|2091747067||2024|rmolw
Ni Luh Enik Ermawati|1000000000|2024-11-05|2024|rmolw
Ferry Juliantono|52398000000|2024-11-21|2024|rmolw
Sudaryono|8861192525|2024-09-10|2024|rmolw
Sudaryono|31000000000|2026-03-29|2025|wikisud|1
Veronica Tan|24300000000||2024|detikver|1
Muhammad Yusuf Ateh|24636088144|2024-03-05|2023|kumateh
Nugroho Sulistyo Budi|7556283828|2024-01-26|2023|kumateh
Amalia Adininggar Widyasanti|21193015609||2023|detikbps
Luhut Binsar Pandjaitan|1043460709886|2024-03-22|2023|okeluhut
Basuki Hadimuljono|33166308557|2024-02-15|2023|kumbasuki
Agus Subiyanto|19572249865|2023-12-31|2023|antarasub`;
export const lhkpnSources = {
  rmolw: { title: 'Ini Wakil Menteri Kabinet Merah Putih Paling Tajir', publisher: 'RMOL', url: 'https://rmol.id/hukum/read/2025/01/22/653345/ini-wakil-menteri-kabinet-merah-putih-paling-tajir', kind: 'media', published_at: '2025-01-22' },
  wikisud: { title: 'Sudaryono', publisher: 'Wikipedia', url: 'https://id.wikipedia.org/wiki/Sudaryono', kind: 'reference', published_at: null },
  detikver: { title: 'Kekayaan Sederet Pejabat Anyar Terungkap Lewat LHKPN KPK', publisher: 'detikNews', url: 'https://news.detik.com/berita/d-7745547/kekayaan-sederet-pejabat-anyar-terungkap-lewat-lhkpn-kpk', kind: 'media', published_at: '2025-01-23' },
  kumateh: { title: 'Harta Kepala BPKP Yusuf Ateh Rp 24 M, Kepala BSSN Nugroho Sulistyo Rp 7,5 M', publisher: 'kumparan', url: 'https://kumparan.com/kumparannews/harta-kepala-bpkp-yusuf-ateh-rp-24-m-kepala-bssn-nugroho-sulistyo-rp-7-5-m-24X0qT409dT', kind: 'media', published_at: '2025-02-19' },
  detikbps: { title: 'Profil-Harta Kekayaan Kepala BPKP dan BPS yang Baru Dilantik Prabowo', publisher: 'detikFinance', url: 'https://finance.detik.com/berita-ekonomi-bisnis/d-7786501/profil-harta-kekayaan-kepala-bpkp-dan-bps-yang-baru-dilantik-prabowo', kind: 'media', published_at: '2025-02-19' },
  okeluhut: { title: 'Isi 2 Jabatan Penting di Kabinet Merah Putih, Segini Harta Kekayaan Luhut Pandjaitan', publisher: 'Okezone', url: 'https://nasional.okezone.com/read/2024/10/23/337/3077838/isi-2-jabatan-penting-di-kabinet-merah-putih-segini-harta-kekayaan-luhut-pandjaitan?page=all', kind: 'media', published_at: '2024-10-23' },
  kumbasuki: { title: 'Melihat Harta Kekayaan 5 Menteri yang Setia Dampingi Jokowi 2 Periode', publisher: 'kumparan', url: 'https://kumparan.com/kumparannews/melihat-harta-kekayaan-5-menteri-yang-setia-dampingi-jokowi-2-periode-23kpVTWQY44', kind: 'media', published_at: null },
  antarasub: { title: 'Harta kekayaan Panglima TNI Agus Subiyanto berdasarkan LHKPN', publisher: 'ANTARA', url: 'https://www.antaranews.com/berita/4524079/harta-kekayaan-panglima-tni-agus-subiyanto-berdasarkan-lhkpn', kind: 'media', published_at: null },
};
// Two seats that changed after the first roster check.
export const rosterSources = {
  cnnksp: { title: 'Profil Ariyo Windutomo, Plt Kepala KSP Pengganti Listyo Sigit', publisher: 'CNN Indonesia', url: 'https://www.cnnindonesia.com/nasional/20261104122437-32-1423145/profil-ariyo-windutomo-plt-kepala-ksp-pengganti-listyo-sigit', kind: 'media', published_at: '2026-11-04' },
  wikikmp: { title: 'Kabinet Merah Putih', publisher: 'Wikipedia', url: 'https://id.wikipedia.org/wiki/Kabinet_Merah_Putih', kind: 'reference', published_at: null },
};
