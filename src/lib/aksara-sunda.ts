/**
 * Konversi Latin <-> Aksara Sunda (Unicode, blok U+1B80–U+1BBF).
 *
 * Port TypeScript dari algoritma asli:
 *   (c) 2013, 2008 Dian Tresna Nugraha <dian.nugraha@gmail.com>
 *   Released under GNU Public License — see http://www.gnu.org/copyleft/gpl.html
 *
 * Perilaku konversi dipertahankan sama persis dengan versi aslinya. Perubahan
 * yang dilakukan hanya bersifat teknis:
 *  - regex dikompilasi sekali dan dipakai dengan flag sticky (`y`) alih-alih
 *    memotong string di setiap langkah (O(n) alih-alih O(n²));
 *  - input dinormalisasi ke NFC, sehingga "é" yang diketik sebagai
 *    "e" + U+0301 (combining acute) tetap dikenali sebagai é.
 */

// ---------------------------------------------------------------------------
// Tabel Latin -> Sunda
// ---------------------------------------------------------------------------

const LATIN_TO_SUNDA: Readonly<Record<string, string>> = {
  // panungtung
  "+ng": "ᮀ", // panyecek
  "+r": "ᮁ", // panglayar
  "+h": "ᮂ", // pangwisad
  "+O": "᮪", // pamaéh
  // vokal mandiri
  A: "ᮃ",
  I: "ᮄ",
  U: "ᮅ",
  "É": "ᮆ", // É
  O: "ᮇ",
  E: "ᮈ",
  EU: "ᮉ",
  // konsonan ngalagena
  k: "ᮊ",
  q: "ᮋ",
  g: "ᮌ",
  ng: "ᮍ",
  c: "ᮎ",
  j: "ᮏ",
  z: "ᮐ",
  ny: "ᮑ",
  t: "ᮒ",
  d: "ᮓ",
  n: "ᮔ",
  p: "ᮕ",
  f: "ᮖ",
  v: "ᮗ",
  b: "ᮘ",
  m: "ᮙ",
  y: "ᮚ",
  r: "ᮛ",
  l: "ᮜ",
  w: "ᮝ",
  s: "ᮞ",
  x: "ᮟ",
  h: "ᮠ",
  kh: "ᮮ",
  sy: "ᮯ",
  // konsonan sisip
  "+ya": "ᮡ", // pamingkal
  "+ra": "ᮢ", // panyakra
  "+la": "ᮣ", // panyiku
  // rarangkén vokal
  a: "",
  i: "ᮤ", // panghulu
  u: "ᮥ", // panyuku
  "é": "ᮦ", // paneleng (é)
  o: "ᮧ", // panolong
  e: "ᮨ", // pamepet
  eu: "ᮩ", // paneuleung
  // angka
  "0": "᮰",
  "1": "᮱",
  "2": "᮲",
  "3": "᮳",
  "4": "᮴",
  "5": "᮵",
  "6": "᮶",
  "7": "᮷",
  "8": "᮸",
  "9": "᮹",
};

const KONS = "kh|sy|[b-df-hj-mp-tv-z]|ng|ny|n";
const VOK = "[aiuoé]|eu|e";
const REP = "[yrl]";

/** group(1) K, group(2) R, group(3) V, group(4) K, group(5) V|R (lookahead manual) */
const RE_SILABA = new RegExp(
  `(${KONS})?(${REP})?(${VOK})(${KONS})?(${VOK}|${REP})?`,
  "y",
);
const RE_KONSONAN = new RegExp(`(${KONS})`, "y");
const RE_DIGIT = /([0-9]+)/y;

const enum Pola {
  Lain,
  V,
  VK,
  KV,
  KVK,
  KRV,
  KRVK,
  Silaba,
}

const L = (key: string): string => LATIN_TO_SUNDA[key] ?? "";

/** Konsonan penutup suku kata: h/r/ng jadi panungtung, sisanya + pamaéh. */
function sundaAhir(huruf: string): string {
  if (huruf === "h" || huruf === "r" || huruf === "ng") {
    return L("+" + huruf);
  }
  return L(huruf) + L("+O");
}

function polaSuku(r: RegExpExecArray): Pola {
  const [, k1, rep, , k2, next] = r;
  if (k1) {
    if (k2) {
      if (rep) return next ? Pola.KRV : Pola.KRVK;
      return next ? Pola.KV : Pola.KVK;
    }
    return rep ? Pola.KRV : Pola.KV;
  }
  if (k2) return next ? Pola.V : Pola.VK;
  return Pola.V;
}

/** Mengonversi teks Latin menjadi Aksara Sunda. */
export function latinToSunda(input: string): string {
  const s = input.normalize("NFC").toLowerCase();
  let out = "";
  let pos = 0;
  let pola: Pola = Pola.Lain;

  while (pos < s.length) {
    RE_SILABA.lastIndex = pos;
    const r = RE_SILABA.exec(s);

    if (r) {
      const p = polaSuku(r);
      const k1 = r[1] ?? "";
      const rep = r[2] ?? "";
      const v = r[3];
      const k2 = r[4] ?? "";
      let suku: string;
      let silaba: string;

      switch (p) {
        case Pola.KRVK:
          suku = k1 + rep + v + k2;
          silaba = L(k1) + L("+" + rep + "a") + L(v) + sundaAhir(k2);
          break;
        case Pola.KRV:
          suku = k1 + rep + v;
          silaba = L(k1) + L("+" + rep + "a") + L(v);
          break;
        case Pola.KVK:
          suku = k1 + v + k2;
          silaba = L(k1) + L(v) + sundaAhir(k2);
          break;
        case Pola.KV:
          suku = k1 + v;
          silaba = L(k1) + L(v);
          break;
        case Pola.VK:
          suku = v + k2;
          silaba = L(v.toUpperCase()) + sundaAhir(k2);
          break;
        default:
          suku = v;
          silaba = L(v.toUpperCase());
      }
      out += silaba;
      pos += suku.length;
      pola = Pola.Silaba;
      continue;
    }

    RE_KONSONAN.lastIndex = pos;
    const k = RE_KONSONAN.exec(s);
    if (k) {
      const suku = k[1];
      out += pola === Pola.Silaba ? sundaAhir(suku) : L(suku) + L("+O");
      pos += suku.length;
    } else {
      RE_DIGIT.lastIndex = pos;
      const d = RE_DIGIT.exec(s);
      if (d) {
        const digits = d[1];
        out += "|";
        for (const ch of digits) out += L(ch);
        out += "|";
        pos += digits.length;
      } else {
        out += s[pos];
        pos += 1;
      }
    }
    pola = Pola.Lain;
  }

  return out;
}

// ---------------------------------------------------------------------------
// Tabel Sunda -> Latin
// ---------------------------------------------------------------------------

const SUNDA_TO_LATIN: Readonly<Record<string, string>> = {
  // konsonan ngalagena
  "ᮊ": "k",
  "ᮋ": "q",
  "ᮌ": "g",
  "ᮍ": "ng",
  "ᮎ": "c",
  "ᮏ": "j",
  "ᮐ": "z",
  "ᮑ": "ny",
  "ᮒ": "t",
  "ᮓ": "d",
  "ᮔ": "n",
  "ᮕ": "p",
  "ᮖ": "f",
  "ᮗ": "v",
  "ᮘ": "b",
  "ᮙ": "m",
  "ᮚ": "y",
  "ᮛ": "r",
  "ᮜ": "l",
  "ᮝ": "w",
  "ᮞ": "s",
  "ᮟ": "x",
  "ᮠ": "h",
  "ᮮ": "kh",
  "ᮯ": "sy",
  // sora vokal
  "ᮤ": "i",
  "ᮥ": "u",
  "ᮦ": "é",
  "ᮧ": "o",
  "ᮨ": "e",
  "ᮩ": "eu",
  "᮪": "",
  // vokal mandiri
  "ᮃ": "a",
  "ᮄ": "i",
  "ᮅ": "u",
  "ᮆ": "é",
  "ᮇ": "o",
  "ᮈ": "e",
  "ᮉ": "eu",
  // konsonan sisip
  "ᮡ": "y",
  "ᮢ": "r",
  "ᮣ": "l",
  // panungtung
  "ᮀ": "ng",
  "ᮁ": "r",
  "ᮂ": "h",
  // angka
  "᮰": "0",
  "᮱": "1",
  "᮲": "2",
  "᮳": "3",
  "᮴": "4",
  "᮵": "5",
  "᮶": "6",
  "᮷": "7",
  "᮸": "8",
  "᮹": "9",
};

const NGALAGENA = "([ᮊ-ᮠᮮᮯ])";
const VOKAL_MANDIRI = "([ᮃ-ᮉ])";
const SUBJOIN = "([ᮡ-ᮣ])?";
const VOKAL = "([ᮤ-᮪])?";
const TUNGTUNG = "([ᮀ-ᮂ])?";
const ANGKA = "([᮰-᮹])";

const RE_KRV0K = new RegExp(NGALAGENA + SUBJOIN + VOKAL + TUNGTUNG, "y");
const RE_VK = new RegExp(VOKAL_MANDIRI + TUNGTUNG, "y");
const RE_ANGKA = new RegExp(`(\\|)?${ANGKA}(\\|)?`, "y");

const S = (ch: string): string => SUNDA_TO_LATIN[ch] ?? "";

/** Mengonversi teks Aksara Sunda menjadi Latin. */
export function sundaToLatin(input: string): string {
  const s = input.normalize("NFC");
  let out = "";
  let pos = 0;

  while (pos < s.length) {
    RE_KRV0K.lastIndex = pos;
    let r = RE_KRV0K.exec(s);
    if (r) {
      out += S(r[1]);
      if (r[2]) out += S(r[2]);
      out += r[3] ? S(r[3]) : "a";
      if (r[4]) out += S(r[4]);
      pos += r[0].length;
      continue;
    }

    RE_VK.lastIndex = pos;
    r = RE_VK.exec(s);
    if (r) {
      out += S(r[1]);
      if (r[2]) out += S(r[2]);
      pos += r[0].length;
      continue;
    }

    RE_ANGKA.lastIndex = pos;
    r = RE_ANGKA.exec(s);
    if (r) {
      out += S(r[2]);
      pos += r[0].length;
      continue;
    }

    out += s[pos];
    pos += 1;
  }

  return out;
}
