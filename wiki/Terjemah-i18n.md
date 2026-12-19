# Terjemah i18n

> **Eksperimental.** Fitur ini baru di v0.2.0 dan belum diuji dengan API key Claude sungguhan. Kalau kamu mencobanya, berhasil atau gagal, tolong ceritakan di [Issues](https://github.com/aldirafa/Konversi-Aksara-Sunda/issues): OS, format file, model, dan pesan galat (jangan sertakan API key-mu).

Halaman **Terjemah i18n** menerjemahkan file lokalisasi aplikasi ke bahasa Sunda. Hanya **nilai** yang diterjemahkan. Kunci, urutan, komentar, dan struktur file tidak diubah, jadi hasilnya bisa langsung dipakai di proyekmu.

Penerjemahnya adalah [Claude](https://www.anthropic.com/claude) dari Anthropic, lewat Claude API. Fitur ini butuh koneksi internet dan API key milikmu sendiri.

## Format yang didukung

| Format | Ekstensi | Catatan |
| --- | --- | --- |
| JSON / Flutter ARB | `.json`, `.arb` | Objek bersarang dan array. Kunci metadata ARB (`@…`) dilewati, `@@locale` diganti. |
| Android | `strings.xml` | `string`, `string-array`, `plurals`. String `translatable="false"` dilewati. |
| XLIFF | `.xlf`, `.xliff` | Versi 1.2 dan 2.0. Bahasa target diisi otomatis. |
| .NET | `.resx`, `.resw` | Hanya entri teks; resource biner dilewati. |
| YAML | `.yml`, `.yaml` | Termasuk gaya Rails (`en:` di akar diganti `su:`). Komentar dipertahankan. |
| Java | `.properties` | Escape `\uXXXX` dipertahankan bila file aslinya memakainya. |
| gettext | `.po`, `.pot` | Header `Language` dan `Plural-Forms` diperbarui, tanda `fuzzy` dihapus. |

Format ditebak dari nama file dan isinya. Kalau salah, pilih format yang benar di bagian atas tabel.

## Langkah-langkah

1. Buka tab **Terjemah i18n**.
2. **Seret file** ke kotak, klik **Pilih file**, atau pilih **Tempel teks** lalu tempel isi file.
3. Atur pilihan di toolbar:
   - **Dari**: bahasa sumber. Biarkan *Deteksi otomatis* kalau ragu.
   - **Lemes / Loma**: ragam bahasa. *Lemes* (sopan) cocok untuk menyapa pengguna; *Loma* untuk aplikasi yang santai.
   - **Model**: *Claude Opus 5.5* (kualitas terbaik, default), *Sonnet 5.5* (lebih cepat dan murah), atau *Haiku 5.5* (paling cepat dan murah).
4. Klik **Terjemahkan**. String dikirim berkelompok dan tabel terisi bertahap. Tombol **Batalkan** menghentikan proses; yang sudah jadi tetap tersimpan.
5. Periksa hasilnya. **Klik sel terjemahan** untuk menyunting (`Ctrl`/`⌘` + `Enter` untuk selesai, `Esc` untuk batal). Kolom kanan menampilkan versi aksara Sunda.
6. Pilih hasil di bagian bawah: **Latin** (`su`), **Aksara Sunda** (`su-Sund`), atau **Keduanya**, lalu klik **Simpan file** atau **Salin isi**.

String yang belum diterjemahkan akan memakai teks sumbernya di file hasil.

## Mode Transliterasi (tanpa internet)

Kalau file kamu **sudah berbahasa Sunda dalam huruf Latin** (mis. `su.json`) dan kamu hanya butuh versi aksara Sundanya, pilih **Transliterasi** di kiri toolbar. Mode ini tidak memakai Claude, internet, atau API key.

1. Pilih **Transliterasi**, lalu muat file Sunda Latin-mu.
2. Tabel menampilkan teks Latin dan hasil aksara Sundanya. Klik sel Latin untuk membetulkan ejaan (mis. *e* pepet vs *é* taling); kolom aksara ikut berubah.
3. Pilih **Aksara Sunda** untuk satu file `su-Sund`, atau **Keduanya** untuk menyimpan juga versi Latin yang sudah kamu sunting.

Contoh nama hasil: `su.json` → `su-Sund.json`, `messages.su.json` → `messages.su-Sund.json`. Placeholder, tag HTML, dan URL tetap dalam huruf Latin. Aturan konversinya sama dengan halaman Konversi; lihat [Aturan Konversi](Aturan-Konversi).

## Placeholder dan peringatan

Placeholder seperti `{name}`, `{{count}}`, `%d`, `%1$s`, `${var}`, tag HTML, escape (`\n`), URL, dan alamat e-mail harus tetap sama. Kalau Claude menghilangkan atau menambah salah satunya, baris itu diberi **peringatan** berwarna oranye. Centang **Hanya yang bermasalah** untuk menyaring baris yang gagal atau berperingatan, lalu perbaiki manual.

Pada hasil **Aksara Sunda**, bagian yang dilindungi (placeholder, tag, URL) tetap dalam huruf Latin supaya aplikasimu tetap berjalan.

## API key Claude

Aplikasi ini tidak membawa API key. Kamu memakai key milikmu sendiri, dan biaya pemakaiannya ditagihkan ke akunmu.

1. Masuk atau daftar di [Claude Console](https://console.anthropic.com).
2. Isi kredit di **Settings → Billing**.
3. Buat key di **Settings → API keys** ([console.anthropic.com/settings/keys](https://console.anthropic.com/settings/keys)). Key diawali `sk-ant-`.
4. Di aplikasi, klik **Isi API key**, tempel key, lalu **Simpan**.

Key disimpan di **keychain sistem operasi** (Windows Credential Manager, macOS Keychain, atau Secret Service di Linux), bukan di file biasa. Key hanya dipakai oleh bagian Rust aplikasi untuk menghubungi `api.anthropic.com` dan tidak pernah dikirim ke tampilan aplikasi. Kalau keychain tidak tersedia, key hanya dipakai selama aplikasi terbuka. Tombol **Hapus key** menghapusnya dari keychain.

## Biaya

Biaya bergantung pada jumlah teks dan model. Jumlah token yang terpakai di sesi itu tampil di bagian bawah. Untuk file ratusan string, *Sonnet 5.5* atau *Haiku 5.5* jauh lebih hemat; *Opus 5.5* memberi kualitas terbaik. Harga terbaru ada di [halaman harga Anthropic](https://www.anthropic.com/pricing#api).

## Kalau ada masalah

| Pesan | Yang perlu dilakukan |
| --- | --- |
| *API key ditolak* | Key salah atau sudah dihapus. Buat key baru dan simpan ulang. |
| *Kredit akun Claude habis* | Isi kredit di Claude Console, lalu klik **Terjemahkan** lagi. |
| *Terlalu banyak permintaan* | Tunggu sebentar, lalu klik **Coba lagi yang gagal**. |
| *Gagal terhubung ke Claude API* | Periksa koneksi internet atau proxy/firewall. |
| *Claude menolak menerjemahkan…* | Model menolak sebagian teks. Terjemahkan baris itu secara manual. |

Hasil terjemahan mesin tetap perlu diperiksa oleh penutur bahasa Sunda sebelum dirilis.
