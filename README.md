# SIM Serpo — Aplikasi Backoffice (TypeScript · Visual Studio Code)

Aplikasi web **SIM Serpo Backoffice** untuk manajemen lapangan **VISDAT TEKNIK UTAMA** (Dashboard Operasional, Tiket ODP, Buku Kas & Anggaran, Absensi & Ekspor PDF, Pelacakan Lokasi Google Maps, dan Antrean Audit Offline).

Dibangun dengan **TypeScript + React 19 + Vite + Tailwind CSS v4** agar:
- Nyaman dikembangkan langsung di **Visual Studio Code** (sudah dilengkapi folder `.vscode/` untuk IntelliSense, Tasks, dan F5 Debug).
- Memiliki **kontrak model data & aturan bisnis 1:1** dengan aplikasi **Android Teknisi (Kotlin)**:
  - `src/shared/types/serpo.ts` ↔ `SerpoModels.kt`
  - `src/shared/utils/serpoLogic.ts` ↔ `SerpoLogic.kt`
  - `src/shared/data/seedData.ts` ↔ `SeedData.kt`

## Prasyarat
- **Node.js** 20+ dan **npm**
- **Visual Studio Code** (ekstensi rekomendasi otomatis muncul via `.vscode/extensions.json`)

## Cara Menjalankan di Visual Studio Code
1. Ekstrak ZIP ini, lalu buka folder `sim-serpo-backoffice-vscode/` lewat **File → Open Folder** di VS Code.
2. Buka terminal di VS Code (`Ctrl + ~`) lalu jalankan:
   ```bash
   npm install
   ```
3. Salin `.env.example` menjadi `.env`, lalu isi Google Maps API key Anda:
   ```env
   VITE_GOOGLE_MAPS_API_KEY=AIza...
   ```
4. Jalankan mode pengembangan:
   ```bash
   npm run dev
   ```
   Lalu buka `http://localhost:3001` (atau tekan **F5** di VS Code menggunakan `.vscode/launch.json`).

## Perintah Verifikasi & Build
```bash
npm run lint    # Typecheck TypeScript (tsc --noEmit)
npm test        # Unit test logika & PDF/upload (node:test via tsx)
npm run build   # Build produksi ke dist-backoffice/
```

## Akun Demo Backoffice (`DEMO_MODE = true`)
Kata sandi semua akun demo: `rahasia123`
- **Management**: `rina.m@serpo.example`
- **Manajer Area**: `andi.ma@serpo.example`
- **Koordinator Basecamp**: `hendra.k@serpo.example`
- **Finance**: `fajar.f@serpo.example` / `sari.f@serpo.example`
- **Admin Sistem**: `admin@serpo.example`
