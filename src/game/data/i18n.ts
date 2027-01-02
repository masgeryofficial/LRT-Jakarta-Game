import { LanguageCode } from '../types';

export interface UiCopy {
  nav: {
    beranda: string;
    rute: string;
    mode: string;
    karier: string;
    pengaturan: string;
    info: string;
    update: string;
  };
  home: {
    kicker: string;
    title: string;
    subtitle: string;
    selectFleet: string;
    selectRoute: string;
    direction: string;
    weather: string;
    time: string;
    startJourney: string;
    chooseMode: string;
    whatsNew: string;
    quickNavRoutes: string;
    quickNavModes: string;
    quickNavCareer: string;
    quickNavSettings: string;
  };
  routes: {
    title: string;
    departure: string;
    destination: string;
    distance: string;
    stationsCount: string;
    elevatedNote: string;
    subwayNote: string;
    departBtn: string;
  };
  modes: {
    title: string;
    subtitle: string;
    startMode: string;
    careerSection: string;
    challengeSection: string;
    trainingSection: string;
    allUnlockedNote: string;
  };
  career: {
    rank: string;
    progressLabel: string;
    trips: string;
    distance: string;
    punctuality: string;
    comfort: string;
    missionsTitle: string;
    achievementsTitle: string;
    recentTitle: string;
    challengeBest: string;
    emptyTrips: string;
  };
  settings: {
    title: string;
    tabs: {
      graphics: string;
      audio: string;
      controls: string;
      system: string;
    };
    saveClose: string;
    appInfoBtn: string;
    whatsNewBtn: string;
  };
}

export const UI_COPY: Record<LanguageCode, UiCopy> = {
  id: {
    nav: {
      beranda: 'Beranda',
      rute: 'Rute',
      mode: 'Mode',
      karier: 'Karier',
      pengaturan: 'Atur',
      info: 'Info',
      update: 'v1.1.4',
    },
    home: {
      kicker: 'Modern Premium Railway Simulator · Versi 1.1.4',
      title: 'LRT Jakarta & LRT Jabodebek Simulator',
      subtitle:
        'Kendalikan armada PT INKA dan Hyundai Rotem melintasi koridor Cibubur, Lin Bekasi, dan Kelapa Gading–Manggarai dengan sistem persinyalan nyata, jadwal dinas, dan stasiun kaca modern.',
      selectFleet: 'Pilih Armada',
      selectRoute: 'Koridor Lintas',
      direction: 'Arah Perjalanan',
      weather: 'Cuaca',
      time: 'Jam Dinas',
      startJourney: 'Mulai Perjalanan',
      chooseMode: 'Mode & Misi',
      whatsNew: 'Pembaruan v1.1.4',
      quickNavRoutes: 'Rute & Peta',
      quickNavModes: 'Mode Main',
      quickNavCareer: 'Karier Masinis',
      quickNavSettings: 'Pengaturan',
    },
    routes: {
      title: 'Jaringan & Peta Stasiun LRT',
      departure: 'Stasiun Keberangkatan',
      destination: 'Stasiun Tujuan',
      distance: 'Jarak Lintas',
      stationsCount: 'Jumlah Stasiun',
      elevatedNote: 'Jalur Layang',
      subwayNote: 'Transit Bawah Tanah',
      departBtn: 'Mulai Rute Terpilih',
    },
    modes: {
      title: 'Mode Permainan',
      subtitle: 'Seluruh 10 skenario dan 6 misi karier aktif tanpa batasan level.',
      startMode: 'Mulai Mode',
      careerSection: '6 Misi Karier & Tutorial (Semua Terbuka)',
      challengeSection: 'Tingkat Kesulitan Mode Tantangan',
      trainingSection: '6 Modul Pelatihan Masinis',
      allUnlockedNote: 'Semua Misi Terbuka',
    },
    career: {
      rank: 'Dashboard Karier Masinis',
      progressLabel: 'Progres Level Berikutnya',
      trips: 'Total Perjalanan',
      distance: 'Jarak Tempuh',
      punctuality: 'Ketepatan Waktu',
      comfort: 'Kenyamanan',
      missionsTitle: 'Daftar Misi Karier (Aktif)',
      achievementsTitle: 'Pencapaian & Penghargaan',
      recentTitle: 'Riwayat Perjalanan Terbaru',
      challengeBest: 'Rekor Tantangan',
      emptyTrips: 'Belum ada perjalanan tercatat. Mulai dinas pertama Anda untuk mengisi riwayat karier.',
    },
    settings: {
      title: 'Pengaturan Simulator v1.1.4',
      tabs: {
        graphics: 'Grafik',
        audio: 'Audio',
        controls: 'Kontrol',
        system: 'Sistem',
      },
      saveClose: 'Simpan & Tutup',
      appInfoBtn: 'Info Aplikasi Lengkap',
      whatsNewBtn: 'Catatan Pembaruan v1.1.4',
    },
  },
  en: {
    nav: {
      beranda: 'Home',
      rute: 'Routes',
      mode: 'Modes',
      karier: 'Career',
      pengaturan: 'Settings',
      info: 'Info',
      update: 'v1.1.4',
    },
    home: {
      kicker: 'Modern Premium Railway Simulator · Version 1.1.4',
      title: 'LRT Jakarta & LRT Jabodebek Simulator',
      subtitle:
        'Operate PT INKA and Hyundai Rotem trainsets across Cibubur, Bekasi Line, and Kelapa Gading–Manggarai with block signaling, commuter schedules, and modern glass stations.',
      selectFleet: 'Select Fleet',
      selectRoute: 'Rail Corridor',
      direction: 'Travel Direction',
      weather: 'Weather',
      time: 'Service Time',
      startJourney: 'Start Journey',
      chooseMode: 'Modes & Missions',
      whatsNew: "What's New v1.1.4",
      quickNavRoutes: 'Routes & Map',
      quickNavModes: 'Play Modes',
      quickNavCareer: 'Driver Career',
      quickNavSettings: 'Settings',
    },
    routes: {
      title: 'LRT Network & Station Map',
      departure: 'Departure Station',
      destination: 'Destination Station',
      distance: 'Route Distance',
      stationsCount: 'Stations',
      elevatedNote: 'Elevated Track',
      subwayNote: 'Underground Transfer',
      departBtn: 'Depart Selected Route',
    },
    modes: {
      title: 'Game Modes',
      subtitle: 'All 10 scenarios and 6 career missions unlocked and ready to play.',
      startMode: 'Start Mode',
      careerSection: '6 Career Missions & Tutorial (All Unlocked)',
      challengeSection: 'Challenge Mode Difficulty',
      trainingSection: '6 Driver Training Modules',
      allUnlockedNote: 'All Missions Unlocked',
    },
    career: {
      rank: 'Driver Career Dashboard',
      progressLabel: 'Next Level Progress',
      trips: 'Total Trips',
      distance: 'Distance Covered',
      punctuality: 'On-Time Rate',
      comfort: 'Comfort',
      missionsTitle: 'Active Career Missions',
      achievementsTitle: 'Achievements & Awards',
      recentTitle: 'Recent Trip History',
      challengeBest: 'Challenge Highscores',
      emptyTrips: 'No completed trips yet. Start your first run to record career stats.',
    },
    settings: {
      title: 'Simulator Settings v1.1.4',
      tabs: {
        graphics: 'Graphics',
        audio: 'Audio',
        controls: 'Controls',
        system: 'System',
      },
      saveClose: 'Save & Close',
      appInfoBtn: 'Full App Info',
      whatsNewBtn: "What's New v1.1.4",
    },
  },
};
