export interface ChangelogEntry {
  version: string;
  date: string;
  type: 'MAJOR' | 'MINOR' | 'PATCH';
  title: string;
  changes: string[];
}

const FALLBACK_VERSION = '1.1.4';

/**
 * Single source of truth Semantic Versioning:
 * Nilai dibaca langsung dari package.json saat build melalui __APP_VERSION__.
 * Hanya dinaikkan saat rilis pembaruan kode resmi (npm run version:patch/minor/major) —
 * tidak pernah berubah saat pemain membuka atau memuat ulang game.
 */
export const APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__ ? __APP_VERSION__ : FALLBACK_VERSION;
export const APP_NAME = 'LRT Jakarta & LRT Jabodebek Simulator';
export const APP_RELEASE_CHANNEL = 'MAJOR UPDATE';
export const FACEBOOK_MAS_GERY_NAME = 'Mas Gery';
export const FACEBOOK_MAS_GERY_URL = 'https://www.facebook.com/masgeryofficial';

export const LATEST_FEATURES_HIGHLIGHT: string[] = [
  'Desain ulang total UI/UX tema Modern Premium Navy-Electric Blue dengan Bottom Navigation Bar seluler dan Header Desktop.',
  'Pembukaan penuh seluruh misi Karier v1.1.3 (6 misi aktif sejak awal termasuk Lin Bekasi & Shift Malam) beserta lencana dan statistik lengkap.',
  'Mode baru: Mode Jadwal Perjalanan dengan target waktu tiba/berangkat per stasiun dan skor ketepatan waktu.',
  'Penambahan koridor ketiga LRT Jabodebek Lin Bekasi (Jatimulya – Dukuh Atas BNI, 14 stasiun) serta pemilihan Stasiun Keberangkatan & Tujuan pada halaman Rute.',
  'Pengaturan Grafik lengkap: Low–Ultra, Adaptive Graphics, Kualitas Tekstur, Bayangan, Refleksi, Mode Pencahayaan, dan Mode Screen Record.',
  'Kontrol Audio 6 saluran independen: Volume Utama, Suara Mesin, Suara Rem, Suara Pintu, Pengumuman Stasiun, dan Musik Latar offline.',
  'Kontrol penuh kamera kabin & eksternal (jarak kamera eksterior), Bahasa ID/EN, Optimasi Baterai, pengelola Cache & Aset Offline PWA, serta Pusat Pembaruan v1.1.4.',
];

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.1.4',
    date: '2027-01-02',
    type: 'MAJOR',
    title: 'Major Update: Redesign Total UI/UX, Buka Semua Fitur Terkunci, Lin Bekasi & Mode Jadwal Perjalanan',
    changes: [
      'Merombak total antarmuka Beranda, Rute, Mode, Karier, dan Pengaturan dengan estetika Navy-Electric Blue modern serta bilah navigasi bawah khusus mobile.',
      'Menampilkan kartu pilihan armada LRT Jabodebek (PT INKA) dan LRT Jakarta (Hyundai Rotem) dengan visual otentik serta akses langsung ke Rute, Mode, Karier, Pengaturan, dan Pusat Pembaruan v1.1.4.',
      'Membuka seluruh misi Karier yang sebelumnya terkunci beserta 2 misi baru (Ekspres Lin Bekasi & Shift Malam Sudirman) sehingga seluruh 6 misi dapat langsung dimainkan.',
      'Menghadirkan Mode Jadwal Perjalanan dengan target jam kedatangan antarstasiun, pemantauan ketepatan waktu di HUD, serta rekap persentase on-time di Dashboard Karier.',
      'Menambahkan koridor LRT Jabodebek Lin Bekasi (14 stasiun: Jatimulya – Halim – Cawang – Dukuh Atas BNI) lengkap dengan pemilih Stasiun Keberangkatan & Tujuan dan visualisasi peta jalur interaktif.',
      'Melengkapi tab Grafik (Adaptive FPS, Kualitas Tekstur, Bayangan, Refleksi, Pencahayaan, Screen Record), Audio (Utama, Mesin, Rem, Pintu, Pengumuman, Musik Latar), Kontrol (jarak kamera eksternal & kemudi awal), dan Sistem (Status & Unduh Cache Offline, Bahasa ID/EN, Optimasi Baterai, Reset Data).',
      'Mempertahankan dan menyempurnakan seluruh fitur v1.1.3: pencahayaan malam yang nyaman, sinyal blok, kamera kabin terkunci, pintu & interior seluruh gerbong, kaca stasiun rapat tanpa celah, rel layang, lalu lintas dua arah, dan NPC manusia pria/wanita.',
    ],
  },
  {
    version: '1.1.3',
    date: '2027-01-01',
    type: 'PATCH',
    title: 'Upgrade Realisme Malam, Pintu & Kaca Tanpa Celah, Lalu Lintas Dinamis, Stabilitas Kamera & Mode Screen Record',
    changes: [
      'Memperbarui kerumunan NPC dengan karakter manusia pria & wanita realistis di setiap sudut peron, ruang tunggu, bangku duduk, concourse bawah, serta trotoar lengkap dengan animasi berjalan, menunggu, mengobrol, dan naik/turun kereta.',
      'Membangun ulang daun pintu seluruh gerbong LRT Jakarta & Jabodebek dengan bingkai berongga nyata, karet pemisah, kaca jendela bening tanpa tumpang-tindih, dan sekat kabin berjendela.',
      'Menyambungkan rapat seluruh kaca pengaman tepi peron (PSD) dari ujung -57 m hingga +57 m tanpa celah antarkaca.',
      'Memperkuat lampu utama depan kereta, menambahkan lampu belakang merah serta lampu interior gerbong dan peron stasiun yang terang seimbang saat malam hari.',
      'Menyempurnakan visual malam hari dengan kubah langit gradasi malam, gugusan bintang, halo bulan, pencahayaan lingkungan seimbang, dan jendela gedung perkotaan.',
      'Mengunci posisi kamera kabin masinis, penumpang, dan interior langsung ke transformasi gerbong sehingga bebas pergeseran maju-mundur di tikungan maupun tanjakan.',
      'Menambahkan pengumuman bahasa Indonesia khusus stasiun akhir sebelum tiba & saat tiba sesuai rute/arah aktif disertai prefetch Web Audio.',
      'Menghadirkan armada jalan raya (TransJakarta, bus kota, mobil, taksi, truk, logistik, ambulans, polisi, motor) dengan pengaturan kondisi Lancar, Ramai, Macet, dan Otomatis jam sibuk serta lampu lalu lintas dua arah.',
      'Merapatkan sambungan segmen rel layang (4 m chord) tanpa celah dan menyempurnakan sinyal blok LRT untuk okupansi kereta, ujung rel, dan wesel.',
      'Menambahkan Mode Screen Record & Auto FPS + penjadwalan audio berbasis Web Audio clock agar rekaman layar di Android maupun PC tetap halus dan sinkron.',
      'Menyatukan sistem versi otomatis V1.1.3 ke seluruh metadata aplikasi, PWA, dan changelog.',
    ],
  },
  {
    version: '1.1.2',
    date: '2027-01-01',
    type: 'PATCH',
    title: 'Upgrade Besar Mode Penumpang, Kaca Stasiun, Tantangan, Karier 6 Tahap, Pelatihan, Rute Diperluas & PWA Standalone',
    changes: [
      'Menghadirkan Mode Penumpang realistis: kursi memanjang tidak menutupi pintu, tiang & handstrap lengkap, layar digital PIDS hidup di dalam gerbong, penumpang pria/wanita duduk & berdiri tanpa tembus objek, ATO otomatis, pemilih posisi Jendela/Kursi/Lorong, serta kamera penumpang diam bebas goyangan.',
      'Memperbaiki material kaca stasiun & PSD dengan transparansi jernih, efek pantulan langit/kereta adaptif (High/Ultra PBR, Low/Medium ringan), serta bingkai mullion tajam.',
      'Meningkatkan Mode Tantangan dengan pilihan Easy, Normal, Hard, dan Expert, kerumunan antrean jam sibuk dinamis, rangkaian misi dinamis antarstasiun dengan poin acak 10+ berskala kesulitan, bonus ketepatan & penalti pelanggaran, timer hitung mundur, serta penyimpanan rekor per tingkat kesulitan.',
      'Memperluas jarak antarstasiun koridor Harjamukti–Dukuh Atas BNI (±2,2x lebih proporsional) dan Pegangsaan Dua–Manggarai agar akselerasi–jelajah–pengereman terasa alami serta memperjelas Patung Pancoran di jalur pengamatan.',
      'Menambahkan gedung Mie Gacoan & area olahraga di sekitar Stasiun Matraman, memperpanjang segmen Matraman–Manggarai dengan kurva mulus, serta menyusun pemandangan asimetris antara perjalanan maju dan arah balik lengkap dengan Sungai Ciliwung, Pasar Rumput, Polisi Militer, Pasaraya, KRL Commuter Line terpisah, TransJakarta, taksi, mobil, dan motor.',
      'Menambahkan Tutorial Interaktif 6 Tahap wajib aksi pada Mode Karier + sistem XP, Level Masinis, lencana, dan misi bertahap.',
      'Menambahkan 6 modul praktis Mode Pelatihan lengkap dengan kriteria langsung, diagnosis kesalahan beserta cara perbaikinya, dan laporan evaluasi akhir.',
      'Menambahkan menu Aplikasi → Info terpusat v1.1.2, tombol Layar Penuh di HUD permainan, dukungan instalasi PWA mode standalone + Workbox luring, serta optimasi LOD/instancing/headway lalu lintas.',
    ],
  },
  {
    version: '1.1.1',
    date: '2026-12-31',
    type: 'PATCH',
    title: 'Wesel Stasiun Akhir Nyata, Stabilitas Kamera Kabin, Anti-Flicker & Audio Senyap',
    changes: [
      'Memperbaiki stasiun akhir Pegangsaan Dua dan terminus lainnya dengan sistem wesel (railway track switch) S-curve nyata, lidah wesel beranimasi, lampu indikator arah, serta mode otomatis & manual via tombol HUD (batas aman 25 km/j).',
      'Menghilangkan tembok/bangunan penghalang koridor rel di Boulevard Utara dan Boulevard Selatan serta menambahkan penjaga jarak bebas rel untuk seluruh bangunan prosedural kota.',
      'Memperbaiki kamera kabin masinis (driver) dengan membuka geometri ruang kabin bagian dalam agar tidak menembus hood/dashboard/partisi, serta proporsi pandangan ideal untuk HP & PC.',
      'Menghilangkan goyangan kamera dan kedipan layar (Z-fighting & shadow swimming) di seluruh rute Harjamukti–Dukuh Atas BNI: mengunci kamera kabin & depan ke spline murni, menaikkan rasio near/far, memisahkan bidang koplanar rel/peron/jalan/kaca kereta, dan menerapkan texel-snapping pada bayangan matahari.',
      'Memperbaiki sistem pengumuman stasiun agar memvalidasi ketersediaan audio sebelum memutar chime; menggunakan suara lokal secara diam-diam saat server TTS gagal/kuota habis, atau melewati otomatis tanpa menampilkan pesan error.',
      'Menghubungkan penomoran versi v1.1.1 ke satu sumber utama (package.json → Vite define & metadata build) dengan skrip Semantic Versioning otomatis.',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-31',
    type: 'MINOR',
    title: 'Upgrade Rel Ganda, Kamera Depan Stabil, Pengaturan Lengkap & Favicon',
    changes: [
      'Memperbaiki kereta LRT jalur sebelah (AI) agar selalu berjalan dua arah normal berlawanan tanpa teleport dan menjaga jarak aman 5,2 m.',
      'Menambahkan fitur Balik Arah tanpa pindah jalur dengan penyesuaian orientasi kepala/ekor, papan LED tujuan, kamera, dan sisi pintu peron.',
      'Merekonstruksi kurva sentripetal dan memperhalus segmen rel (6 m) pada rute Kelapa Gading–Manggarai serta Cibubur–Dukuh Atas BNI.',
      'Menstabilkan Kamera Depan agar bebas goyangan, bebas kemiringan bodi, dan bebas pompa FOV.',
      'Menambahkan sakelar Seret Kamera sentuh/mouse dan tombol Reset Kamera di Pengaturan maupun HUD.',
      'Menambahkan tautan aman Facebook Mas Gery, favicon khusus LRT Jakarta (PNG & ICO), dan sistem versi Semantic Versioning + Changelog.',
      'Mengurangi alokasi memori (zero-GC) pada loop render 3D untuk kelancaran FPS Android dan PC.',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-30',
    type: 'MAJOR',
    title: 'Rilis Perdana Simulator LRT Jakarta & Jabodebek 4D',
    changes: [
      'Armada 3D PT INKA (6 gerbong) dan Hyundai Rotem (3 gerbong) dengan kabin masinis interaktif.',
      'Dua koridor lengkap (24 stasiun), keramaian penumpang pria & wanita 3D, pengumuman suara wanita Indonesia dengan chime LRT, dan tata letak responsif Mobile-First.',
    ],
  },
];
