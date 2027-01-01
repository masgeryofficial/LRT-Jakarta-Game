export interface ChangelogEntry {
  version: string;
  date: string;
  type: 'MAJOR' | 'MINOR' | 'PATCH';
  title: string;
  changes: string[];
}

/**
 * Single source of truth Semantic Versioning (sinkron dengan package.json).
 * Hanya dinaikkan saat build/rilis resmi — tidak pernah berubah saat refresh halaman.
 */
export const APP_VERSION = '1.1.0';
export const APP_RELEASE_CHANNEL = 'Stabil';
export const FACEBOOK_MAS_GERY_URL = 'https://www.facebook.com/masgeryofficial';
export const FACEBOOK_MAS_GERY_NAME = 'Mas Gery';

export const CHANGELOG: ChangelogEntry[] = [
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
