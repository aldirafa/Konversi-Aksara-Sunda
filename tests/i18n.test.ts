import { describe, expect, test } from "bun:test";
import { chunkEntries } from "../src/lib/i18n/chunk";
import { detectFormat, outputFileName, parseFile } from "../src/lib/i18n/formats";
import { escapeAndroidText } from "../src/lib/i18n/formats/android";
import { checkPlaceholders, splitSegments, toAksaraPreserving } from "../src/lib/i18n/placeholders";
import type { FormatId } from "../src/lib/i18n/types";

/** Terjemahan palsu: tandai teks agar mudah dicek, placeholder tetap. */
function fakeTranslate(format: FormatId, text: string) {
  const parsed = parseFile(text, format);
  const map = new Map(parsed.entries.map((e) => [e.id, `SU(${e.source})`]));
  return { parsed, out: parsed.write(map, "su") };
}

describe("placeholder", () => {
  test("token dilindungi", () => {
    const segs = splitSegments("Halo {name}, kamu punya %d pesan <b>baru</b> di https://x.id/a?b=1");
    expect(segs.filter((s) => s.protected).map((s) => s.text)).toEqual([
      "{name}",
      "%d",
      "<b>",
      "</b>",
      "https://x.id/a?b=1",
    ]);
  });

  test("ICU plural: sintaks dilindungi, isi bebas", () => {
    const segs = splitSegments("{count, plural, one {# file} other {# files}}");
    expect(segs.filter((s) => !s.protected).map((s) => s.text)).toEqual(["# file", "# files"]);
  });

  test("50% off bukan printf", () => {
    expect(splitSegments("Diskon 50% off").every((s) => !s.protected)).toBe(true);
  });

  test("cek placeholder hilang & tambahan", () => {
    expect(checkPlaceholders("Hi {name}, %s", "Halo {name}, %s")).toBeNull();
    expect(checkPlaceholders("Hi {name}", "Halo {nama}")).toEqual({ missing: ["{name}"], extra: ["{nama}"] });
    expect(
      checkPlaceholders("{n, plural, one {# item} other {# items}}", "{n,plural, other {# barang}}"),
    ).toEqual({ missing: ["one{"], extra: [] });
  });

  test("konversi aksara tidak menyentuh placeholder", () => {
    expect(toAksaraPreserving("Wilujeng sumping, {name}!")).toBe("ᮝᮤᮜᮥᮏᮨᮀ ᮞᮥᮙ᮪ᮕᮤᮀ, {name}!");
    expect(toAksaraPreserving("<b>basa</b> %s")).toBe("<b>ᮘᮞ</b> %s");
    expect(toAksaraPreserving("{n, plural, other {# basa}}")).toBe("{n, plural, other {# ᮘᮞ}}");
  });
});

describe("deteksi format", () => {
  test.each([
    ['{"a":"b"}', undefined, "json"],
    ["x", "app_en.arb", "json"],
    ['<?xml version="1.0"?>\n<resources><string name="a">A</string></resources>', undefined, "android"],
    ['<xliff version="1.2"></xliff>', undefined, "xliff"],
    ["<root><data name='a'><value>A</value></data></root>", undefined, "resx"],
    ['msgid "Hello"\nmsgstr ""', undefined, "po"],
    ["greeting = Hello\nbye=Bye", undefined, "properties"],
    ["en:\n  greeting: Hello", undefined, "yaml"],
  ] as const)("%#", (text, name, expected) => {
    expect(detectFormat(text, name)).toBe(expected);
  });

  test("nama file hasil", () => {
    expect(outputFileName("json", "su", "messages.en.json")).toBe("messages.su.json");
    expect(outputFileName("resx", "su-Sund", "Resources.resx")).toBe("Resources.su-Sund.resx");
    expect(outputFileName("po", "su", "id.po")).toBe("su.po");
    expect(outputFileName("android", "su")).toBe("strings.xml");
    expect(outputFileName("json", "su-Sund", "su.json")).toBe("su-Sund.json");
    expect(outputFileName("json", "su-Sund", "messages.su.json")).toBe("messages.su-Sund.json");
    expect(outputFileName("yaml", "su", "en.yml")).toBe("su.yml");
  });
});

describe("JSON / ARB", () => {
  test("bertingkat, array, indentasi dipertahankan", () => {
    const src = '{\n    "home": {\n        "title": "Hello {name}",\n        "items": ["One", "Two"]\n    },\n    "count": 3\n}\n';
    const { parsed, out } = fakeTranslate("json", src);
    expect(parsed.entries.map((e) => e.key)).toEqual(["home.title", "home.items.0", "home.items.1"]);
    expect(out).toBe(
      '{\n    "home": {\n        "title": "SU(Hello {name})",\n        "items": [\n            "SU(One)",\n            "SU(Two)"\n        ]\n    },\n    "count": 3\n}\n',
    );
  });

  test("ARB: metadata dilewati, @@locale diganti", () => {
    const src = JSON.stringify({ "@@locale": "en", hello: "Hello", "@hello": { description: "Greeting" } });
    const { parsed, out } = fakeTranslate("json", src);
    expect(parsed.entries.map((e) => e.key)).toEqual(["hello"]);
    expect(JSON.parse(out)).toEqual({ "@@locale": "su", hello: "SU(Hello)", "@hello": { description: "Greeting" } });
  });
});

describe("Android strings.xml", () => {
  const src = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name" translatable="false">MyApp</string>
    <string name="welcome">Welcome, <b>%1$s</b>!</string>
    <string name="ref">@string/welcome</string>
    <string-array name="days"><item>Monday</item><item>Tuesday</item></string-array>
    <plurals name="files">
        <item quantity="one">%d file</item>
        <item quantity="other">%d files</item>
    </plurals>
</resources>
`;
  test("entri", () => {
    const parsed = parseFile(src, "android");
    expect(parsed.entries.map((e) => [e.key, e.source])).toEqual([
      ["welcome", "Welcome, <b>%1$s</b>!"],
      ["days[0]", "Monday"],
      ["days[1]", "Tuesday"],
      ["files#one", "%d file"],
      ["files#other", "%d files"],
    ]);
  });

  test("tulis: tag inline tetap, apostrof di-escape", () => {
    const parsed = parseFile(src, "android");
    const out = parsed.write(new Map([["welcome", "Wilujeng sumping, <b>%1$s</b>! Ieu 'abdi'"]]), "su");
    expect(out).toContain('<string name="welcome">Wilujeng sumping, <b>%1$s</b>! Ieu \\\'abdi\\\'</string>');
    expect(out).toContain('<string name="app_name" translatable="false">MyApp</string>');
    expect(out.startsWith('<?xml version="1.0" encoding="utf-8"?>')).toBe(true);
  });

  test("escape tidak dobel", () => {
    expect(escapeAndroidText("Don\\'t")).toBe("Don\\'t");
    expect(escapeAndroidText('"Bebas \'kutip\'"')).toBe('"Bebas \'kutip\'"');
  });
});

describe("XLIFF", () => {
  test("1.2: target dibuat, target-language diisi", () => {
    const src = `<?xml version="1.0" encoding="UTF-8"?>
<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2">
  <file source-language="en" datatype="plaintext" original="ng2.template">
    <body>
      <trans-unit id="greet" datatype="html">
        <source>Hello <x id="INTERPOLATION" equiv-text="{{ name }}"/>!</source>
      </trans-unit>
      <trans-unit id="skip" translate="no"><source>Logo</source></trans-unit>
    </body>
  </file>
</xliff>`;
    const { parsed, out } = fakeTranslate("xliff", src);
    expect(parsed.entries.map((e) => e.id)).toEqual(["greet"]);
    expect(out).toContain('target-language="su"');
    expect(out).toMatch(
      /<target state="translated">SU\(Hello <x id="INTERPOLATION" equiv-text="\{\{ name \}\}"\/>!\)<\/target>/,
    );
    expect(out).not.toContain('xmlns=""');
  });

  test("2.0: segment & trgLang", () => {
    const src = `<xliff xmlns="urn:oasis:names:tc:xliff:document:2.0" version="2.0" srcLang="en">
 <file id="f1"><unit id="u1"><segment><source>Save</source><target>Old</target></segment></unit></file>
</xliff>`;
    const { out } = fakeTranslate("xliff", src);
    expect(out).toContain('trgLang="su"');
    expect(out).toContain("<target>SU(Save)</target>");
    expect(out).toContain('<segment state="translated">');
  });
});

describe(".NET resx", () => {
  test("hanya data teks", () => {
    const src = `<?xml version="1.0" encoding="utf-8"?>
<root>
  <resheader name="resmimetype"><value>text/microsoft-resx</value></resheader>
  <data name="Greeting" xml:space="preserve"><value>Hello &amp; welcome {0}</value></data>
  <data name="Icon" type="System.Drawing.Bitmap, System.Drawing" mimetype="application/x-microsoft.net.object.bytearray.base64"><value>AAAA</value></data>
  <data name="&gt;&gt;button1.Name"><value>button1</value></data>
</root>`;
    const { parsed, out } = fakeTranslate("resx", src);
    expect(parsed.entries.map((e) => [e.key, e.source])).toEqual([["Greeting", "Hello & welcome {0}"]]);
    expect(out).toContain("<value>SU(Hello &amp; welcome {0})</value>");
    expect(out).toContain("<value>AAAA</value>");
  });
});

describe("YAML", () => {
  test("komentar tetap, akar locale diganti", () => {
    const src = "# Rails\nen:\n  greeting: Hello %{name}\n  menu:\n    - Home\n    - About\n  count: 3\n";
    const { parsed, out } = fakeTranslate("yaml", src);
    expect(parsed.entries.map((e) => e.key)).toEqual(["en.greeting", "en.menu.0", "en.menu.1"]);
    expect(out).toBe("# Rails\nsu:\n  greeting: SU(Hello %{name})\n  menu:\n    - SU(Home)\n    - SU(About)\n  count: 3\n");
  });
});

describe(".properties", () => {
  test("escape, komentar, sambungan baris", () => {
    const src = "# Pesan\napp.title = Hello\\nWorld\nlong=first \\\n    second\nempty=\n";
    const { parsed, out } = fakeTranslate("properties", src);
    expect(parsed.entries.map((e) => [e.key, e.source])).toEqual([
      ["app.title", "Hello\nWorld"],
      ["long", "first second"],
    ]);
    expect(out).toBe("# Pesan\napp.title = SU(Hello\\nWorld)\nlong=SU(first second)\nempty=\n");
  });

  test("file ASCII memakai \\uXXXX", () => {
    const parsed = parseFile("a=Caf\\u00e9\n", "properties");
    expect(parsed.entries[0].source).toBe("Café");
    expect(parsed.write(new Map([["a", "Énténg ᮃ"]]), "su")).toBe("a=\\u00c9nt\\u00e9ng \\u1b83\n");
  });
});

describe("gettext .po", () => {
  const src = `# Contoh
msgid ""
msgstr ""
"Language: en\\n"
"Content-Type: text/plain; charset=UTF-8\\n"
"Plural-Forms: nplurals=2; plural=(n != 1);\\n"

#: app.c:10
#, fuzzy, c-format
msgid "Hello %s"
msgstr "Hi %s"

msgctxt "menu"
msgid ""
"Open "
"file"
msgstr ""

msgid "One file"
msgid_plural "%d files"
msgstr[0] ""
msgstr[1] ""

#~ msgid "Old"
#~ msgstr "Lama"
`;

  test("entri", () => {
    const parsed = parseFile(src, "po");
    expect(parsed.entries.map((e) => [e.key, e.source])).toEqual([
      ["Hello %s", "Hello %s"],
      ["menu", "Open file"],
      ["One file", "%d files"],
    ]);
  });

  test("tulis: header, fuzzy hilang, jamak jadi satu bentuk", () => {
    const { out } = fakeTranslate("po", src);
    expect(out).toContain('"Language: su\\n"');
    expect(out).toContain('"Plural-Forms: nplurals=1; plural=0;\\n"');
    expect(out).toContain('"Content-Type: text/plain; charset=UTF-8\\n"');
    expect(out).toContain('#, c-format\nmsgid "Hello %s"\nmsgstr "SU(Hello %s)"');
    expect(out).toContain('msgctxt "menu"\nmsgid ""\n"Open "\n"file"\nmsgstr "SU(Open file)"');
    expect(out).toContain('msgid_plural "%d files"\nmsgstr[0] "SU(%d files)"');
    expect(out).not.toContain("msgstr[1]");
    expect(out).toContain('#~ msgstr "Lama"');
  });
});

describe("chunk", () => {
  test("batas jumlah & karakter", () => {
    const e = (n: number) => ({ source: "x".repeat(n) });
    expect(chunkEntries([e(10), e(10), e(10)], 2, 1000).map((c) => c.length)).toEqual([2, 1]);
    expect(chunkEntries([e(600), e(600), e(10)], 40, 1000).map((c) => c.length)).toEqual([1, 2]);
    expect(chunkEntries([e(5000)], 40, 1000).map((c) => c.length)).toEqual([1]);
  });
});
