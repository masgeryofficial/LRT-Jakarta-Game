export interface ChangelogEntry {
  version: string;
  date: string;
  type: 'MAJOR' | 'MINOR' | 'PATCH';
  title: string;
  changes: string[];
}

const FALLBACK_VERSION = '1.1.2';

/**
 * Single source of truth Semantic Versioning:
 * Nilai dibaca langsung dari package.json saat build melalui __APP_VERSION__.
 * Hanya dinaikkan saat rilis pembaruan kode resmi (npm run version:patch/minor/major) —
 * tidak pernah berubah saat pemain membuka atau memuat ulang game.
 */
export const APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__ ? __APP_VERSION__ : FALLBACK_VERSION;
export const APP_NAME = 'LRT Jakarta & Jabodebek Simulator 4D';
export const APP_RELEASE_CHANNEL = 'Stabil';
export const FACEBOOK_MAS_GERY_URL = 'https://www.facebook.com/masgeryofficial';
export const FACEBOOK_MAS_GERY_NAME = 'Mas Gery';

export const LATEST_FEATURES_HIGHLIGHT: string[] = [
  'Mode Penumpang realistis dengan kendali otomatis ATO, pilihan sudut kursi/jendela, layar digital PIDS aktif, penumpang duduk & berdiri tanpa tembus, serta kamera kabin diam bebas goyangan.',
  'Kaca peron PSD & fasade stasiun transparan reflektif tajam lengkap dengan bingkai aluminium.',
  'Mode Tantangan 4 tingkat kesulitan (Easy, Normal, Hard, Expert) dengan keramaian jam sibuk, misi dinamis antarstasiun, poin acak 10+ dan penalti disiplin.',
  'Perluasan jarak realistis Harjamukti–Dukuh Atas BNI (dengan Patung Pancoran terlihat jelas) serta Pegangsaan Dua–Manggarai.',
  'Detail Stasiun Matraman (Mie Gacoan & kompleks GOR/olahraga) dan lanskap asimetris bolak-balik Manggarai–Matraman beserta jalur KRL Commuter Line dan kendaraan jalan raya tertata per lajur.',
  'Mode Karier dengan Tutorial Interaktif 6 Tahap wajib aksi + tangga misi XP & Level Masinis.',
  'Mode Pelatihan interaktif dengan indikator kelulusan, umpan balik kesalahan + cara perbaikan, dan rapor evaluasi akhir.',
  'Menu Aplikasi → Info, tombol Layar Penuh di HUD permainan, dukungan instalasi PWA mode standalone, serta optimasi performa grafis Low hingga Ultra.',
];

export const CHANGELOG: ChangelogEntry[] = [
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
