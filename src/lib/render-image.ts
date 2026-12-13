export interface RenderOptions {
  /** Ukuran huruf dalam px (logis, sebelum dikali skala). */
  fontSize: number;
  fontFamily?: string;
  color?: string;
  background?: string;
  /** Lebar maksimum area teks (px logis) sebelum dibungkus. */
  maxWidth?: number;
  /** Faktor ketajaman (2 = retina). */
  scale?: number;
}

/** Memecah satu paragraf menjadi baris-baris yang muat di maxWidth. */
function wrapParagraph(ctx: CanvasRenderingContext2D, paragraph: string, maxWidth: number): string[] {
  const words = paragraph.split(/( +)/); // pertahankan spasi
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line + word;
    if (line.trim() && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line.trimEnd());
      line = word.trimStart();
    } else {
      line = candidate;
    }
  }
  lines.push(line.trimEnd());
  return lines;
}

/** Render teks (Aksara Sunda) menjadi PNG dengan latar & padding rapi. */
export async function renderTextToPng(text: string, opts: RenderOptions): Promise<Blob> {
  const {
    fontSize,
    fontFamily = '"Noto Sans Sundanese"',
    color = "#23292b",
    background = "#fffcf6",
    maxWidth = 960,
    scale = 2,
  } = opts;

  const font = `400 ${fontSize}px ${fontFamily}`;
  await document.fonts.load(font, text);

  const measureCtx = document.createElement("canvas").getContext("2d")!;
  measureCtx.font = font;

  const lines = text
    .replace(/\s+$/, "")
    .split("\n")
    .flatMap((p) => wrapParagraph(measureCtx, p, maxWidth));

  // Ukur tiap baris supaya rarangkén di atas/bawah tidak terpotong.
  const metrics = lines.map((line) => {
    const m = measureCtx.measureText(line || " ");
    return {
      width: m.width,
      ascent: Math.max(m.actualBoundingBoxAscent, fontSize * 0.95),
      descent: Math.max(m.actualBoundingBoxDescent, fontSize * 0.45),
    };
  });

  const pad = Math.round(Math.max(28, fontSize * 1.1));
  const gap = fontSize * 0.35;
  const contentW = Math.ceil(Math.max(...metrics.map((m) => m.width), fontSize));
  const contentH = Math.ceil(
    metrics.reduce((h, m) => h + m.ascent + m.descent, 0) + gap * (lines.length - 1),
  );

  const canvas = document.createElement("canvas");
  canvas.width = (contentW + pad * 2) * scale;
  canvas.height = (contentH + pad * 2) * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);

  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textBaseline = "alphabetic";
  let y = pad;
  lines.forEach((line, i) => {
    const m = metrics[i];
    y += m.ascent;
    ctx.fillText(line, pad, y);
    y += m.descent + gap;
  });

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Gagal membuat gambar"))), "image/png"),
  );
}
