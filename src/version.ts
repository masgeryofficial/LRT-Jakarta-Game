export interface ChangelogEntry {
  version: string;
  date: string;
  type: 'MAJOR' | 'MINOR' | 'PATCH';
  title: string;
  changes: string[];
}

const FALLBACK_VERSION = '1.1.1';

/**
 * Single source of truth Semantic Versioning:
 * Nilai dibaca langsung dari package.json saat build melalui __APP_VERSION__.
 * Hanya dinaikkan saat rilis pembaruan kode resmi (npm run version:patch/minor/major) —
 * tidak pernah berubah saat pemain membuka atau memuat ulang game.
 */
export const APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__ ? __APP_VERSION__ : FALLBACK_VERSION;
export const APP_RELEASE_CHANNEL = 'Stabil';
export const FACEBOOK_MAS_GERY_URL = 'https://www.facebook.com/masgeryofficial';
export const FACEBOOK_MAS_GERY_NAME = 'Mas Gery';

export const CHANGELOG: ChangelogEntry[] = [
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
