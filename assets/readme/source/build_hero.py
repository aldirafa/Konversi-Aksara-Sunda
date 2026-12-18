#!/usr/bin/env python3
"""Bangun assets/readme/hero.svg.

Semua teks diubah menjadi <path> memakai font yang sama dengan aplikasi
(Plus Jakarta Sans + Noto Sans Sundanese dari node_modules), supaya aksara
Sunda tampil benar di GitHub walaupun perangkat pembaca tidak punya fontnya.

Prasyarat:  bun install  &&  pip install fonttools brotli uharfbuzz
Jalankan:   python3 assets/readme/source/build_hero.py
"""

from __future__ import annotations

import io
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "assets/readme/hero.svg"
NM = ROOT / "node_modules"
JAKARTA = NM / "@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2"
NOTO = NM / "@fontsource/noto-sans-sundanese/files"

# Warna diambil dari token tema aplikasi (src/index.css).
PAPER, CARD, INK, MUTED, LINE = "#f4eee2", "#fffcf6", "#23292b", "#7a776e", "#e4dccb"
ACCENT, ACCENT_SOFT, TEAL, TEAL_SOFT = "#b5532b", "#f6e3d6", "#1e6461", "#dcebe8"

W, H = 1200, 440


class Face:
    def __init__(self, data: bytes):
        self.tt = TTFont(io.BytesIO(data))
        self.upem = self.tt["head"].unitsPerEm
        self.glyphs = self.tt.getGlyphSet()
        self.order = self.tt.getGlyphOrder()
        self.hb_font = hb.Font(hb.Face(data))

    def shape(self, text: str):
        buf = hb.Buffer()
        buf.add_str(text)
        buf.guess_segment_properties()
        hb.shape(self.hb_font, buf, {})
        return buf.glyph_infos, buf.glyph_positions


def load(path: Path, wght: int | None = None) -> Face:
    tt = TTFont(path)
    if wght is not None and "fvar" in tt:
        tt = instancer.instantiateVariableFont(tt, {"wght": wght})
    tt.flavor = None
    out = io.BytesIO()
    tt.save(out)
    return Face(out.getvalue())


jakarta = {w: load(JAKARTA, w) for w in (500, 700, 800)}
sunda = {w: load(NOTO / f"noto-sans-sundanese-sundanese-{w}-normal.woff2") for w in (400, 700)}
sunda_latin = {w: load(NOTO / f"noto-sans-sundanese-latin-{w}-normal.woff2") for w in (400, 700)}


def runs(text: str, script_sunda: bool, weight: int):
    """Pecah teks per font: aksara Sunda vs tanda baca Latin."""
    if not script_sunda:
        yield jakarta[weight], text
        return
    cur, buf = None, ""
    for ch in text:
        f = sunda[weight] if 0x1B80 <= ord(ch) <= 0x1BBF else sunda_latin[weight]
        if f is not cur and buf:
            yield cur, buf
            buf = ""
        cur = f
        buf += ch
    if buf:
        yield cur, buf


def measure(text: str, size: float, weight=500, sundanese=False, tracking=0.0) -> float:
    w = 0.0
    for face, t in runs(text, sundanese, weight):
        infos, pos = face.shape(t)
        w += sum(p.x_advance for p in pos) * size / face.upem + tracking * len(infos)
    return w


def text(t: str, x: float, y: float, size: float, fill: str, weight=500, sundanese=False,
         tracking=0.0, anchor="start") -> str:
    if anchor != "start":
        width = measure(t, size, weight, sundanese, tracking)
        x -= width if anchor == "end" else width / 2
    pen_x = x
    d = []
    for face, chunk in runs(t, sundanese, weight):
        s = size / face.upem
        infos, pos = face.shape(chunk)
        for info, p in zip(infos, pos):
            name = face.order[info.codepoint]
            svg = SVGPathPen(face.glyphs, ntos=r)
            gx, gy = pen_x + p.x_offset * s, y - p.y_offset * s
            face.glyphs[name].draw(TransformPen(svg, (s, 0, 0, -s, gx, gy)))
            if svg.getCommands():
                d.append(svg.getCommands())
            pen_x += p.x_advance * s + tracking
    return f'<path fill="{fill}" d="{" ".join(d)}"/>'


def r(v: float) -> str:
    return f"{v:.1f}".rstrip("0").rstrip(".")


# --- Komposisi -----------------------------------------------------------

parts: list[str] = []
add = parts.append

add(f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-labelledby="title desc">
  <title id="title">Aksara Sunda: ᮃᮊ᮪ᮞᮛ ᮞᮥᮔ᮪ᮓ</title>
  <desc id="desc">Aplikasi desktop offline untuk konversi Latin ke Aksara Sunda dan sebaliknya. Contoh: "Sampurasun, kumaha damang?" menjadi ᮞᮙ᮪ᮕᮥᮛᮞᮥᮔ᮪, ᮊᮥᮙᮠ ᮓᮙᮀ?</desc>
  <defs>
    <pattern id="weave" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="1" cy="1" r="1" fill="{INK}" fill-opacity="0.09"/>
    </pattern>
    <radialGradient id="glow-teal" cx="1" cy="-0.1" r="0.9">
      <stop offset="0" stop-color="{TEAL}" stop-opacity="0.16"/>
      <stop offset="1" stop-color="{TEAL}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow-accent" cx="-0.05" cy="1.1" r="0.8">
      <stop offset="0" stop-color="{ACCENT}" stop-opacity="0.13"/>
      <stop offset="1" stop-color="{ACCENT}" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="frame"><rect width="{W}" height="{H}" rx="28"/></clipPath>
  </defs>
  <g clip-path="url(#frame)">
    <rect width="{W}" height="{H}" fill="{PAPER}"/>
    <rect width="{W}" height="{H}" fill="url(#weave)"/>
    <rect width="{W}" height="{H}" fill="url(#glow-teal)"/>
    <rect width="{W}" height="{H}" fill="url(#glow-accent)"/>
  </g>''')

# Blok judul (kiri)
LX = 64
add('  <g id="title-block">')
add(f'    <rect x="{LX}" y="56" width="60" height="60" rx="18" fill="{ACCENT}"/>')
add("    " + text("ᮃ", LX + 30, 99, 34, CARD, 400, sundanese=True, anchor="middle"))
add("    " + text("LATIN ⇄ AKSARA SUNDA".replace("⇄", "·"), LX + 80, 80, 17, ACCENT, 700, tracking=1.6))
add("    " + text("Aplikasi desktop, 100% offline", LX + 80, 107, 19, MUTED, 500))
add("    " + text("Aksara Sunda", LX - 3, 212, 80, INK, 800, tracking=-1.6))
add("    " + text("ᮃᮊ᮪ᮞᮛ ᮞᮥᮔ᮪ᮓ", LX, 286, 50, TEAL, 400, sundanese=True))
add("    " + text("Ketik Latin, langsung jadi aksara Sunda,", LX, 342, 25, INK, 500))
add("    " + text("dan sebaliknya. Tanpa internet.", LX, 376, 25, INK, 500))
add("  </g>")

# Bukti (kanan): dua panel persis seperti di aplikasi
RX, RW = 676, 460
add('  <g id="panels">')


def panel(y: float, h: float, label: str, dot: str, badge: str | None, body: list[str]):
    add(f'    <rect x="{RX}" y="{y}" width="{RW}" height="{h}" rx="24" fill="{CARD}" stroke="{LINE}" stroke-width="1.5"/>')
    add(f'    <circle cx="{RX + 30}" cy="{y + 33}" r="5" fill="{dot}"/>')
    add("    " + text(label, RX + 46, y + 40, 19, INK, 700))
    if badge:
        bx = RX + 46 + measure(label, 19, 700) + 12
        add("    " + text(badge, bx, y + 40, 18, MUTED, 400, sundanese=True))
    add(f'    <line x1="{RX}" y1="{y + 60}" x2="{RX + RW}" y2="{y + 60}" stroke="{LINE}" stroke-width="1.5"/>')
    sundanese = label != "Latin"
    size, lead = (34, 52) if sundanese else (28, 40)
    for i, line in enumerate(body):
        add("    " + text(line, RX + 30, y + 108 + i * lead, size, INK, 400 if sundanese else 500, sundanese=sundanese))


panel(40, 172, "Latin", ACCENT, None, ["Sampurasun,", "kumaha damang?"])
panel(228, 172, "Aksara Sunda", TEAL, "ᮃᮊ᮪ᮞᮛ ᮞᮥᮔ᮪ᮓ", ["ᮞᮙ᮪ᮕᮥᮛᮞᮥᮔ᮪,", "ᮊᮥᮙᮠ ᮓᮙᮀ?"])

# Tombol tukar di sambungan kedua panel (ikon sama dengan di aplikasi, diputar vertikal)
cx, cy = RX + RW - 70, 220
add(f'    <circle cx="{cx}" cy="{cy}" r="24" fill="{CARD}" stroke="{LINE}" stroke-width="1.5"/>')
add(f'    <g transform="translate({cx} {cy}) rotate(90) translate(-12 -12)" fill="none" stroke="{MUTED}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></g>')
add("  </g>")

add("</svg>\n")
OUT.write_text("\n".join(parts), encoding="utf-8")
print(f"{OUT.relative_to(ROOT)}: {OUT.stat().st_size / 1024:.1f} KB")
