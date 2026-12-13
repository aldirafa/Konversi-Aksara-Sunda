import { isTauri } from "@tauri-apps/api/core";
import { writeImage, writeText } from "@tauri-apps/plugin-clipboard-manager";

/** Salin teks ke clipboard (plugin Tauri di desktop, Clipboard API di browser). */
export async function copyText(text: string): Promise<void> {
  if (isTauri()) {
    await writeText(text);
  } else {
    await navigator.clipboard.writeText(text);
  }
}

/** Salin gambar PNG ke clipboard. */
export async function copyPng(png: Blob | Promise<Blob>): Promise<void> {
  if (isTauri()) {
    const blob = await png;
    await writeImage(new Uint8Array(await blob.arrayBuffer()));
  } else {
    // ClipboardItem harus dibuat sinkron di dalam gesture pengguna (Safari/WebKit),
    // makanya Promise<Blob> diteruskan langsung.
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
  }
}
