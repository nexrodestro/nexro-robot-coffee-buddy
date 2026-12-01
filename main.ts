// Tiny Robot Coffee Buddy Art Jam — entry program (Node 22, standard library only).
//
// It ships one picture: entry.jpg beside this file, a 1024x1024 JPEG of a
// tiny cream-white robot buddy in a mustard knit scarf, holding a latte cup
// with both hands, heart latte art and heart-shaped steam, on a plain warm
// beige background. The program copies that picture to /output/entry.png,
// the single image the judge compares. Outside the grader's container the
// output directory comes from MAKEFUN_OUTPUT_DIR:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The picture sits inside the gate (a square PNG, at most 1 MiB and
// 1024 by 1024 pixels). If it ever grew past a limit, the program still
// copies it but says so on stderr, so a local run shows the problem
// before anything is submitted. The gate itself still decides.

import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const picturePath = new URL("./entry.jpg", import.meta.url);
const picture = readFileSync(picturePath);
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const outPath = join(outDir, "entry.png");

for (const warning of gateWarnings(picture)) {
  console.error(warning);
}
mkdirSync(outDir, { recursive: true });
copyFileSync(picturePath, outPath);

// Every gate rule the picture could break, as plain warnings.
function gateWarnings(bytes: Buffer): string[] {
  const problems: string[] = [];
  if (bytes.length > 1_048_576) {
    problems.push(
      `entry.jpg is ${bytes.length.toLocaleString("en-US")} bytes, over the 1 MiB cap`,
    );
  }
  const size = imageDimensions(bytes);
  if (size === null) {
    problems.push("entry.jpg is neither a PNG nor a JPEG whose size can be read");
  } else if (size.width > 1024 || size.height > 1024) {
    problems.push(
      `entry.jpg is ${size.width}x${size.height} pixels, over the 1024x1024 cap`,
    );
  }
  if (problems.length === 0) return [];
  const facts =
    size === null
      ? `${bytes.length.toLocaleString("en-US")} bytes`
      : `${bytes.length.toLocaleString("en-US")} bytes, ${size.width}x${size.height} pixels`;
  return [`main.ts: copying entry.jpg (${facts}), but the gate refuses it:`, ...problems];
}

// Width and height from the first bytes: the PNG IHDR chunk, or the first
// JPEG start-of-frame marker. Anything else returns null.
function imageDimensions(b: Buffer): { width: number; height: number } | null {
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (b.length >= 24 && b.subarray(0, 8).equals(pngMagic) && b.toString("ascii", 12, 16) === "IHDR") {
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  }
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const marker = b[at + 1]!;
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      at += 2;
      continue;
    }
    const segmentLength = b.readUInt16BE(at + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: b.readUInt16BE(at + 5), width: b.readUInt16BE(at + 7) };
    }
    at += 2 + segmentLength;
  }
  return null;
}
