🚆 LRT Jakarta & Jabodebek Realistic Simulator 4D

A realistic 3D Indonesian LRT train simulator built with React, TypeScript, Three.js, and WebGL.

Experience driving Indonesian LRT trains through a simulated Jakarta urban environment, featuring interactive driver controls, stations, city scenery, NPCs, and immersive train audio.

«Project Status: In Development»

🌆 About The Game

LRT Jakarta & Jabodebek Realistic Simulator 4D is a browser-based train simulation game designed for desktop and Android devices.

The project features two Indonesian LRT networks, procedural 3D environments, train operation systems, and Indonesian-language station announcements.

🚄 Train Fleets

- LRT Jabodebek — PT INKA (Persero).
- LRT Jakarta — Hyundai Rotem.

🗺️ Available Routes

LRT Jabodebek: Cibubur – Dukuh Atas BNI

12 simulated stations:

1. Harjamukti
2. Ciracas
3. Kampung Rambutan
4. TMII
5. Cawang
6. Ciliwung
7. Cikoko
8. Pancoran
9. Kuningan
10. Rasuna Said
11. Setiabudi
12. Dukuh Atas BNI

LRT Jakarta: Kelapa Gading – Manggarai

12 simulated stations, including the future expansion scenario:

1. Pegangsaan Dua
2. Boulevard Utara
3. Boulevard Selatan
4. Pulomas
5. Equestrian
6. Velodrome
7. Rawamangun
8. Pramuka
9. Matraman
10. Proklamasi
11. Manggarai
12. Dukuh Atas (Future Expansion)

Note: Dukuh Atas on the LRT Jakarta route is represented as a future expansion scenario, not an existing operational connection.

🎮 Main Features

- Real-time 3D train simulation.
- Interactive driver cabin.
- Manual driving and ATO mode.
- Train acceleration and braking simulation.
- Emergency braking.
- Interactive train doors.
- Horn, headlights, and windshield wipers.
- Indonesian station announcements.
- Train and environmental audio.
- Dynamic weather and time settings.
- Procedurally generated Jakarta city environment.
- Train stations, elevated tracks, and landmarks.
- Living city environment with NPCs.
- Multiple camera perspectives.
- Route map and gameplay HUD.
- Career progression, scores, and achievements.
- Graphics quality settings.
- Touch controls for Android.

🕹️ Controls

The in-game HUD provides controls for:

- Acceleration and braking.
- Emergency brake.
- Doors.
- Horn.
- Headlights.
- Windshield wipers.
- Automatic announcements.
- ATO mode.
- Camera selection.
- Track switching.

Keyboard shortcuts:

Key| Action
ESC| Pause / Resume
H| Toggle HUD dock

Mouse and touch interactions are supported.

🛠️ Technology Stack

- React 19
- TypeScript
- Three.js
- WebGL
- Vite
- Tailwind CSS 4
- Lucide React
- Google GenAI SDK

💻 Installation

Requirements

- Node.js compatible with Vite 8
- Bun
- Modern browser with WebGL support

Clone Repository

```bash
git clone https://github.com/masgeryofficial/LRT-Jakarta-Game.git

cd LRT-Jakarta-Game
```

Install Dependencies

```bash
bun install
```

Environment Configuration

Copy the example environment file:

```bash
cp .env.example .env
```

Configure the following variables when required:

Variable| Description
GEMINI_API_KEY| Google Gemini API key
APP_URL| Application hosting URL

Never commit API keys or private credentials.

Start Development Server

```bash
bun run dev
```

Open:

`http://localhost:3000`

Build Production Version

```bash
bun run build
```

TypeScript Validation

```bash
bun run lint
```

Preview Production Build

```bash
bun run preview
```

📁 Project Structure

```text
src/
├── App.tsx
├── components/
│   ├── GameHud.tsx
│   ├── MainMenu.tsx
│   └── Modals.tsx
└── game/
├── data/
│   ├── modes.ts
│   └── routes.ts
├── audio.ts
├── cityBuilder.ts
├── engine.ts
├── environment.ts
├── npcBuilder.ts
├── stationBuilder.ts
├── textures.ts
├── trackBuilder.ts
├── trainBuilder.ts
└── types.ts
```

🌍 Simulation Accuracy

The project aims to recreate the atmosphere of Indonesian LRT transportation and Jakarta's urban environment.

Train specifications, geography, distances, physics, and operational behavior may be simplified for gameplay.

This project is an independent simulation and is not officially affiliated with PT INKA, Hyundai Rotem, KAI, PT LRT Jakarta, or government institutions.

🤝 Contributing

Contributions, suggestions, and bug reports are welcome.

Before submitting changes, run:

```bash
bun run lint
bun run build
```

Please avoid committing API keys, tokens, or other confidential information.

📜 License

Check the repository for applicable licensing terms before redistributing or using this project.

---

Developed by masgeryofficial

GitHub: https://github.com/masgeryofficial/LRT-Jakarta-Game
