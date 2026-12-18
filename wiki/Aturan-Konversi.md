# Aturan Konversi

Konversi memakai karakter Unicode blok **Sundanese (U+1B80–U+1BBF)**. Algoritmanya adalah port TypeScript dari konverter karya **Dian Tresna Nugraha** (2008, 2013), dan hasilnya dijaga identik dengan versi aslinya.

## Vokal

| Latin | Vokal mandiri (awal suku kata) | Rarangkén (setelah konsonan) | Contoh |
| --- | --- | --- | --- |
| a | ᮃ | (tanpa tanda) | `ka` → ᮊ |
| i | ᮄ | ᮤ panghulu | `ki` → ᮊᮤ |
| u | ᮅ | ᮥ panyuku | `ku` → ᮊᮥ |
| é | ᮆ | ᮦ panéléng | `ké` → ᮊᮦ |
| o | ᮇ | ᮧ panolong | `ko` → ᮊᮧ |
| e | ᮈ | ᮨ pamepet | `ke` → ᮊᮨ |
| eu | ᮉ | ᮩ paneuleung | `keu` → ᮊᮩ |

> **e** dan **é** berbeda. `e` adalah pepet (seperti pada *beurat* atau *keur*), sedangkan `é` adalah taling (seperti pada *énténg*). Gunakan tombol **é Curek** atau ketik é langsung.

## Konsonan (ngalagena)

| Latin | Aksara | Latin | Aksara | Latin | Aksara |
| --- | --- | --- | --- | --- | --- |
| k | ᮊ | t | ᮒ | r | ᮛ |
| q | ᮋ | d | ᮓ | l | ᮜ |
| g | ᮌ | n | ᮔ | w | ᮝ |
| ng | ᮍ | p | ᮕ | s | ᮞ |
| c | ᮎ | f | ᮖ | x | ᮟ |
| j | ᮏ | v | ᮗ | h | ᮠ |
| z | ᮐ | b | ᮘ | kh | ᮮ |
| ny | ᮑ | m | ᮙ | sy | ᮯ |
| | | y | ᮚ | | |

## Konsonan sisipan (di tengah suku kata)

| Latin | Aksara | Nama | Contoh |
| --- | --- | --- | --- |
| y | ᮡ | pamingkal | `kya` → ᮊᮡ |
| r | ᮢ | panyakra | `prabu` → ᮕᮢᮘᮥ |
| l | ᮣ | panyiku | `kla` → ᮊᮣ |

## Konsonan penutup suku kata

| Latin | Aksara | Nama | Contoh |
| --- | --- | --- | --- |
| ng | ᮀ | panyecek | `bandung` → ᮘᮔ᮪ᮓᮥᮀ |
| r | ᮁ | panglayar | `hatur` → ᮠᮒᮥᮁ |
| h | ᮂ | pangwisad | `imah` → ᮄᮙᮂ |
| konsonan lain | + ᮪ | pamaéh (mematikan vokal) | `sunda` → ᮞᮥᮔ᮪ᮓ |

## Angka

Angka diubah ke angka Sunda dan diapit garis tegak `|`, sesuai kebiasaan penulisan aksara Sunda: `2024` → `|᮲᮰᮲᮴|`.

| 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ᮰ | ᮱ | ᮲ | ᮳ | ᮴ | ᮵ | ᮶ | ᮷ | ᮸ | ᮹ |

## Lain-lain

- Spasi, tanda baca, dan baris baru dibiarkan apa adanya.
- Huruf kapital diubah menjadi huruf kecil sebelum konversi.
- Pemenggalan suku kata dilakukan otomatis. Untuk kata serapan dengan gugus konsonan yang tidak biasa, hasilnya bisa berbeda dari ejaan yang kamu harapkan. Kamu bisa langsung mengedit hasilnya di kotak Aksara Sunda.
