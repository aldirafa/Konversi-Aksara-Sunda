# Unduh & Instal

Buka halaman [rilis terbaru](https://github.com/aldirafa/Konversi-Aksara-Sunda/releases/latest), lalu unduh file di bagian **Assets** sesuai sistem operasi kamu.

| Sistem | File | Keterangan |
| --- | --- | --- |
| Windows 10/11 | `Aksara.Sunda_x.y.z_x64-setup.exe` | Disarankan. Installer biasa. |
| Windows 10/11 | `Aksara.Sunda_x.y.z_x64_en-US.msi` | Alternatif untuk instalasi terkelola. |
| macOS Apple Silicon (M1 ke atas) | `Aksara.Sunda_x.y.z_aarch64.dmg` | |
| macOS Intel | `Aksara.Sunda_x.y.z_x64.dmg` | |
| Linux (semua distro) | `Aksara.Sunda_x.y.z_amd64.AppImage` | Tidak perlu instal. |
| Debian / Ubuntu | `Aksara.Sunda_x.y.z_amd64.deb` | |
| Fedora / openSUSE | `Aksara.Sunda-x.y.z-1.x86_64.rpm` | |

> Nama file persisnya bisa sedikit berbeda. Pilih berdasarkan akhiran (`.exe`, `.dmg`, `.AppImage`, dan seterusnya) dan arsitekturnya.

## Peringatan keamanan saat pertama dibuka

Aplikasi ini **belum ditandatangani** dengan sertifikat code signing berbayar, jadi sistem operasi akan curiga saat pertama kali dibuka. Ini normal untuk aplikasi open source gratis. Kode sumbernya bisa kamu periksa sendiri di repositori.

### Windows (SmartScreen)

1. Jalankan installer. Jika muncul jendela biru "Windows protected your PC", klik **More info**.
2. Klik **Run anyway**.

### macOS (Gatekeeper)

1. Buka file `.dmg`, lalu seret **Aksara Sunda** ke folder **Applications**.
2. Buka aplikasinya. Jika diblokir, buka **System Settings → Privacy & Security**, gulir ke bawah, lalu klik **Open Anyway**.
3. Jika muncul pesan "app is damaged and can't be opened", jalankan perintah ini di Terminal, lalu buka lagi:

   ```bash
   xattr -dr com.apple.quarantine "/Applications/Aksara Sunda.app"
   ```

### Linux

- **AppImage**: beri izin eksekusi, lalu jalankan.

  ```bash
  chmod +x Aksara.Sunda_*.AppImage
  ./Aksara.Sunda_*.AppImage
  ```

- **.deb**: `sudo apt install ./Aksara.Sunda_*_amd64.deb`
- **.rpm**: `sudo dnf install ./Aksara.Sunda-*.x86_64.rpm`

## Memperbarui

Unduh dan instal versi terbaru di atas versi lama. Teks terakhir dan ukuran huruf yang tersimpan tetap ada.
