# Pengembangan

## Teknologi

- [Tauri 2](https://tauri.app) (Rust) untuk jendela desktop dan clipboard
- [React 19](https://react.dev) + [TypeScript](https://www.typescriptlang.org) + [Vite](https://vite.dev) untuk antarmuka
- [Tailwind CSS 4](https://tailwindcss.com) untuk tampilan
- [Bun](https://bun.sh) untuk manajer paket dan tes

## Struktur folder

```text
src/
  lib/aksara-sunda.ts   # mesin konversi Latin ⇄ Sunda
  lib/clipboard.ts      # salin teks/gambar (Tauri atau browser)
  lib/render-image.ts   # render aksara Sunda ke PNG
  App.tsx               # antarmuka
src-tauri/              # aplikasi Tauri (Rust), ikon, konfigurasi
tests/                  # tes konverter (bun test)
wiki/                   # sumber halaman wiki ini
.github/workflows/      # CI, rilis, sinkron wiki
```

## Menjalankan dari kode sumber

Prasyarat: [Bun](https://bun.sh), [Rust](https://rustup.rs), dan [prasyarat sistem Tauri](https://tauri.app/start/prerequisites/) untuk OS kamu.

```bash
bun install
bun run tauri dev      # jalankan aplikasi desktop dengan hot reload
bun test               # tes konverter
bun run tauri build    # build installer untuk OS saat ini
```

Antarmukanya juga bisa dicoba di browser dengan `bun run dev` lalu membuka http://localhost:1420. Fitur salin di browser memakai Clipboard API.

## Merilis versi baru

Rilis dibuat otomatis oleh GitHub Actions (`.github/workflows/release.yml`).

1. Naikkan `version` di `package.json` (mis. `0.2.0`). Versi aplikasi Tauri membaca dari file ini. Samakan juga `version` di `src-tauri/Cargo.toml` agar rapi.
2. Commit dan push ke `main`.
3. Buat tag yang sama persis dengan versi tersebut, diawali `v`, lalu push:

   ```bash
   git tag v0.2.0
   git push origin v0.2.0
   ```

   Atau buat **Release baru** di GitHub dengan tag `v0.2.0`.
4. Workflow mem-build installer Windows, macOS (Apple Silicon & Intel), dan Linux, lalu mengunggahnya ke Release `v0.2.0`. Prosesnya sekitar 15–25 menit. Pantau di tab **Actions**.

Jika tag tidak sama dengan versi di `package.json`, workflow akan berhenti dengan pesan galat.

## Mengedit wiki

Halaman wiki berasal dari folder `wiki/` di repositori. Setiap push ke `main` yang mengubah folder itu akan menyinkronkan wiki otomatis (`.github/workflows/wiki.yml`). Jangan mengedit wiki lewat web, karena perubahannya akan tertimpa.

- Nama file = judul halaman (`Cara-Pakai.md` → halaman "Cara Pakai").
- `_Sidebar.md` dan `_Footer.md` mengatur menu samping dan kaki halaman.

## Lisensi

GPL-3.0-or-later. Lihat [LICENSE](https://github.com/aldirafa/Konversi-Aksara-Sunda/blob/main/LICENSE).
