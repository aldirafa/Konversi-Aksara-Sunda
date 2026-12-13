import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { fileURLToPath } from "node:url";
import { latinToSunda, sundaToLatin } from "../src/lib/aksara-sunda";

describe("latinToSunda", () => {
  test.each([
    ["aksara", "ᮃᮊ᮪ᮞᮛ"],
    ["sunda", "ᮞᮥᮔ᮪ᮓ"],
    ["bandung", "ᮘᮔ᮪ᮓᮥᮀ"],
    ["basa", "ᮘᮞ"],
    ["kuring", "ᮊᮥᮛᮤᮀ"],
    ["leutik", "ᮜᮩᮒᮤᮊ᮪"],
    ["énténg", "ᮆᮔ᮪ᮒᮦᮀ"],
    ["prabu", "ᮕᮢᮘᮥ"],
    ["sabar", "ᮞᮘᮁ"],
    ["imah", "ᮄᮙᮂ"],
    ["2024", "|᮲᮰᮲᮴|"],
  ])("%s", (latin, sunda) => {
    expect(latinToSunda(latin)).toBe(sunda);
  });

  test("é sebagai e + combining acute", () => {
    expect(latinToSunda("énténg")).toBe(latinToSunda("énténg"));
  });

  test("tanda baca & baris baru tetap", () => {
    expect(latinToSunda("basa, sunda!\nhatur")).toBe("ᮘᮞ, ᮞᮥᮔ᮪ᮓ!\nᮠᮒᮥᮁ");
  });
});

describe("sundaToLatin", () => {
  test.each([
    ["ᮃᮊ᮪ᮞᮛ ᮞᮥᮔ᮪ᮓ", "aksara sunda"],
    ["ᮘᮔ᮪ᮓᮥᮀ", "bandung"],
    ["ᮆᮔ᮪ᮒᮦᮀ", "énténg"],
    ["|᮲᮰᮲᮴|", "2024"],
  ])("%s", (sunda, latin) => {
    expect(sundaToLatin(sunda)).toBe(latin);
  });
});

// ---------------------------------------------------------------------------
// Paritas dengan implementasi asli (.internals/conv.js, tidak di-commit)
// ---------------------------------------------------------------------------

const ORIGINAL = fileURLToPath(new URL("../.internals/conv.js", import.meta.url));
const hasOriginal = existsSync(ORIGINAL);

describe.skipIf(!hasOriginal)("paritas dengan conv.js asli", () => {
  const ctx: Record<string, unknown> = {};
  if (hasOriginal) runInNewContext(readFileSync(ORIGINAL, "utf8"), ctx);
  const origL2S = ctx.Latin2Sunda as (s: string) => string;
  const origS2L = ctx.Sunda2Latin as (s: string) => string;

  const corpus = [
    "Sampurasun! Kumaha damang? Abdi nuju diajar aksara Sunda.",
    "Basa teh ciciren bangsa, leungit basana ilang bangsana.",
    "Silih asah, silih asih, silih asuh.",
    "Kanyaah indung moal aya tungtungna. Énténg, éléh, péngkolan.",
    "PRABU SILIWANGI ngadegkeun karajaan Pajajaran taun 1482.",
    "syukur, khas, kyai, transportasi, ekstra, struktur, blrr",
    "ngnyng aeiou éeu xyz qvf 0123456789 -- ;:\t\n end",
  ];
  const alphabet = "abcdefghijklmnopqrstuvwxyzé  euengnykhsy0123,.\nAÉ";
  const rand = (n: number, seed: number) => {
    let x = seed;
    let s = "";
    for (let i = 0; i < n; i++) {
      x = (x * 1103515245 + 12345) & 0x7fffffff;
      s += alphabet[x % alphabet.length];
    }
    return s;
  };
  for (let i = 0; i < 300; i++) corpus.push(rand(5 + (i % 40), i + 1));

  test("Latin -> Sunda identik", () => {
    for (const text of corpus) expect(latinToSunda(text)).toBe(origL2S(text));
  });

  test("Sunda -> Latin identik", () => {
    for (const text of corpus) {
      const sunda = origL2S(text);
      expect(sundaToLatin(sunda)).toBe(origS2L(sunda));
    }
  });
});
