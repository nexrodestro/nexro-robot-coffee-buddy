// Tiny Robot Coffee Buddy Art Jam — entry program (Node 22, standard library only).
// The entry picture is entry.jpg beside this file; the program copies it to
// /output/entry.png, the single image the judge compares. The picture is a
// 1024x1024 JPEG, 170,758 bytes, inside the gate (square PNG, at most
// 1 MiB and 1024 by 1024 pixels). Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The picture: a tiny cream-white robot buddy with a round head, big glowing
// amber eyes and a happy smile, wearing a chunky-knit mustard scarf, holding
// a latte cup with both hands — heart-shaped latte art, heart-shaped steam
// rising — plain warm beige background, soft window light.

import { copyFileSync } from "node:fs";
import { closeSync, fstatSync, openSync, readSync } from "node:fs";
import { join } from "node:path";

const source = new URL("./entry.jpg", import.meta.url);
const target = join(process.env.MAKEFUN_OUTPUT_DIR ?? "/output", "entry.png");
copyFileSync(source, target);

// Warn on stderr about any gate limit the picture is past, so a local run
// shows it before submit. The gate itself still decides; this is only a check.
for (const line of gateWarnings(source, { maxBytes: 1048576, maxWidth: 1024, maxHeight: 1024 })) {
  console.error(line);
}

function gateWarnings(file: URL, limits: { maxBytes: number; maxWidth: number; maxHeight: number }): string[] {
  const fd = openSync(file, "r");
  let bytes: number;
  let head: Buffer;
  try {
    bytes = fstatSync(fd).size;
    head = Buffer.alloc(Math.min(bytes, 4 * 1024 * 1024));
    head = head.subarray(0, readSync(fd, head, 0, head.length, 0));
  } finally {
    closeSync(fd);
  }
  const found: string[] = [];
  if (bytes > limits.maxBytes) found.push(`picture cap: entry.jpg is ${bytes.toLocaleString("en-US")} bytes (max ${limits.maxBytes.toLocaleString("en-US")})`);
  const size = pictureSize(head);
  if (size === null) found.push("picture: entry.jpg is neither a PNG nor a JPEG whose size can be read");
  else if (size.width > limits.maxWidth || size.height > limits.maxHeight) {
    found.push(`picture cap: entry.jpg is ${size.width}x${size.height} pixels (max ${limits.maxWidth}x${limits.maxHeight})`);
  }
  if (found.length === 0) return [];
  const facts = size === null ? `${bytes.toLocaleString("en-US")} bytes` : `${bytes.toLocaleString("en-US")} bytes, ${size.width}x${size.height} pixels`;
  return [`main.ts: copied entry.jpg (${facts}), but the gate refuses it:`, ...found.map((l) => `  ${l}`)];
}

function pictureSize(b: Uint8Array): { width: number; height: number } | null {
  const u16 = (at: number): number => (b[at]! << 8) | b[at + 1]!;
  const u32 = (at: number): number => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length >= 24 && pngSig.every((v, i) => b[i] === v) && String.fromCharCode(...b.subarray(12, 16)) === "IHDR") {
    return { width: u32(16), height: u32(20) };
  }
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const marker = b[at + 1]!;
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { at += 2; continue; }
    const len = u16(at + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: u16(at + 5), width: u16(at + 7) };
    }
    at += 2 + len;
  }
  return null;
}
