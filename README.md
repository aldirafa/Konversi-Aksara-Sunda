<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="Aksara Sunda (ᮃᮊ᮪ᮞᮛ ᮞᮥᮔ᮪ᮓ): aplikasi desktop offline yang mengubah 'Sampurasun, kumaha damang?' menjadi ᮞᮙ᮪ᮕᮥᮛᮞᮥᮔ᮪, ᮊᮥᮙᮠ ᮓᮙᮀ? dan sebaliknya">
</p>

<p align="center">
  <a href="https://github.com/aldirafa/Konversi-Aksara-Sunda/releases/latest"><b>⬇️ Unduh</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/aldirafa/Konversi-Aksara-Sunda/wiki/Cara-Pakai">Cara pakai</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/aldirafa/Konversi-Aksara-Sunda/wiki/Aturan-Konversi">Aturan konversi</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/aldirafa/Konversi-Aksara-Sunda/wiki">Wiki</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/screenshot-dark.png">
    <img src="./assets/readme/screenshot-light.png" width="100%" alt="Tangkapan layar aplikasi: kotak Latin berisi 'Sampurasun! Abdi nuju diajar aksara Sunda.' dan kotak Aksara Sunda berisi hasil konversinya, dengan toolbar ukuran huruf, Curek, Salin Latin, Salin Sunda, Salin sebagai Gambar, dan Bersihkan">
  </picture>
</p>

**Aksara Sunda** adalah aplikasi desktop untuk mengubah tulisan Latin menjadi [aksara Sunda](https://id.wikipedia.org/wiki/Aksara_Sunda_Baku) (Unicode) dan sebaliknya. Hasilnya muncul langsung saat kamu mengetik, di kotak mana pun. Konversinya sepenuhnya offline: font sudah dibawa di dalam aplikasi dan tidak ada teks yang dikirim ke internet.

Sejak v0.2.0 ada juga halaman **Terjemah i18n** untuk developer: unggah file terjemahan aplikasi (JSON, strings.xml, XLIFF, .resx, YAML, .properties, .po), terjemahkan nilainya ke bahasa Sunda dengan Claude API, lalu simpan file siap pakai dalam huruf Latin, aksara Sunda, atau keduanya.

## Fitur

- **Dua arah, langsung.** Ketik di kotak Latin atau kotak Aksara Sunda, kotak lainnya ikut berubah.
- **Salin sebagai gambar.** Hasil aksara Sunda bisa disalin sebagai PNG, jadi tetap tampil rapi di chat, media sosial, atau dokumen yang tidak punya font aksara Sunda.
- **Tombol é (curek)** untuk membedakan *é* (taling) dari *e* (pepet) tanpa perlu keyboard khusus.
- **Ukuran huruf** bisa diatur (`Ctrl`/`⌘` + `=` `-` `0`). Teks terakhir tersimpan otomatis.
- **Angka Sunda** diapit `|…|` sesuai kaidah, misalnya `2026` → `|᮲᮰᮲᮶|`.
- **Terjemah i18n** *(baru di v0.2.0, eksperimental)*. Terjemahkan file lokalisasi aplikasi ke bahasa Sunda (lemes atau loma). Hanya nilainya yang diterjemahkan; kunci, placeholder seperti `{name}` dan `%d`, tag HTML, dan struktur file tetap utuh. Hasilnya bisa disunting per baris, lalu disimpan sebagai `su` (Latin), `su-Sund` (aksara Sunda), atau keduanya. Fitur ini butuh internet dan [API key Claude](https://github.com/aldirafa/Konversi-Aksara-Sunda/wiki/Terjemah-i18n) milikmu sendiri. Sudah punya file terjemahan Sunda dalam huruf Latin? Mode **Transliterasi** membuat versi aksara Sundanya (`su-Sund`) langsung di perangkat, tanpa internet dan tanpa API key. Penerjemahan dengan Claude belum diuji dengan API key sungguhan; kalau kamu mencobanya, ceritakan hasilnya di [Issues](https://github.com/aldirafa/Konversi-Aksara-Sunda/issues).
- **Mode gelap** mengikuti sistem operasi.
- Ringan: dibangun dengan [Tauri](https://tauri.app), bukan Electron.

## Unduh

Ambil installer di halaman **[Releases](https://github.com/aldirafa/Konversi-Aksara-Sunda/releases/latest)**:

| Sistem | File |
| --- | --- |
| Windows 10/11 | `…_x64-setup.exe` atau `…_x64_en-US.msi` |
| macOS Apple Silicon (M1 ke atas) | `…_aarch64.dmg` |
| macOS Intel | `…_x64.dmg` |
| Linux | `…_amd64.AppImage`, `…_amd64.deb`, atau `….x86_64.rpm` |

> [!NOTE]
> Aplikasi belum ditandatangani dengan sertifikat code signing, jadi Windows SmartScreen dan macOS Gatekeeper akan memberi peringatan saat pertama dibuka. Langkah-langkah untuk membukanya ada di wiki: **[Unduh & Instal](https://github.com/aldirafa/Konversi-Aksara-Sunda/wiki/Unduh-dan-Instal)**.

## Contoh

| Latin | Aksara Sunda |
| --- | --- |
| sampurasun | ᮞᮙ᮪ᮕᮥᮛᮞᮥᮔ᮪ |
| hatur nuhun | ᮠᮒᮥᮁ ᮔᮥᮠᮥᮔ᮪ |
| bandung | ᮘᮔ᮪ᮓᮥᮀ |
| énténg | ᮆᮔ᮪ᮒᮦᮀ |
| prabu | ᮕᮢᮘᮥ |

Tabel lengkap vokal, konsonan, rarangkén, dan angka ada di wiki: **[Aturan Konversi](https://github.com/aldirafa/Konversi-Aksara-Sunda/wiki/Aturan-Konversi)**.

## Menjalankan dari kode sumber

Prasyarat: [Bun](https://bun.sh), [Rust](https://rustup.rs), dan [prasyarat sistem Tauri](https://tauri.app/start/prerequisites/).

```bash
bun install
bun run tauri dev     # jalankan aplikasi dengan hot reload
bun test              # tes konverter
bun run tauri build   # buat installer untuk OS saat ini
```

Mesin konversinya berdiri sendiri di [`src/lib/aksara-sunda.ts`](src/lib/aksara-sunda.ts) (`latinToSunda` dan `sundaToLatin`) tanpa dependensi. Cara merilis versi baru dan struktur proyek dijelaskan di wiki: **[Pengembangan](https://github.com/aldirafa/Konversi-Aksara-Sunda/wiki/Pengembangan)**.

## Kredit

- **Algoritma konversi:** © 2008, 2013 [Dian Tresna Nugraha](mailto:dian.nugraha@gmail.com), dirilis dengan lisensi GNU GPL. Proyek ini memakai port TypeScript dari algoritma tersebut. Hasil konversinya dijaga identik dengan versi asli, sedangkan perubahan yang dilakukan hanya bersifat teknis (regex sticky dan normalisasi Unicode NFC).
- **Font:** [Noto Sans Sundanese](https://fonts.google.com/noto/specimen/Noto+Sans+Sundanese) (Google, SIL Open Font License 1.1) dan [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) (Tokotype, SIL Open Font License 1.1), dipaketkan melalui [Fontsource](https://fontsource.org).
- **Dibangun dengan:** [Tauri](https://tauri.app), [React](https://react.dev), [Vite](https://vite.dev), [Tailwind CSS](https://tailwindcss.com), [TypeScript](https://www.typescriptlang.org), dan [Bun](https://bun.sh).

## Lisensi

© 2026 Aldian Hudaya. Dirilis di bawah [GNU General Public License v3.0 atau yang lebih baru](LICENSE) (GPL-3.0-or-later), mengikuti lisensi GPL algoritma aslinya.
