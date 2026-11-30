/**
 * scripts/generate-icons.ts — writes every app icon from the ring in lib/brand.ts.
 *
 *   yarn icons
 *
 * Run it again only if the logo changes. Outputs (all committed):
 *   app/icon.svg                   the modern favicon (SVG, rounded tile)
 *   app/favicon.ico                16, 32 and 48 px, for browsers that don't take SVG
 *   app/apple-icon.png             180 px, square: iOS rounds the corners itself
 *   public/icons/icon-192.png      rounded tile, for the web app manifest
 *   public/icons/icon-512.png      rounded tile, for the web app manifest
 *   public/icons/maskable-512.png  full-bleed; the ring stays inside Android's 80% safe zone
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ringSvg } from "../lib/brand";

const ROOT = path.resolve(__dirname, "..");

async function png(svg: string, size: number): Promise<Buffer> {
  // Rasterise at 4× first so the thin bands stay smooth after the downscale.
  return sharp(Buffer.from(svg), { density: 72 * 4 }).resize(size, size).png().toBuffer();
}

/** Wraps PNGs in an .ico container (every browser since Vista-era IE reads PNG entries). */
function ico(images: Array<{ size: number; data: Buffer }>): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);

  const entries: Buffer[] = [];
  let offset = 6 + 16 * images.length;
  for (const { size, data } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // width (0 means 256)
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // height
    entry.writeUInt8(0, 2); // palette size
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += data.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((image) => image.data)]);
}

async function main() {
  const rounded = ringSvg({ background: "rounded" });
  const square = ringSvg({ background: "square" });

  await mkdir(path.join(ROOT, "public/icons"), { recursive: true });
  await writeFile(path.join(ROOT, "app/icon.svg"), `${rounded}\n`);

  const sizes = [16, 32, 48];
  const favicon = ico(await Promise.all(sizes.map(async (size) => ({ size, data: await png(rounded, size) }))));
  await writeFile(path.join(ROOT, "app/favicon.ico"), favicon);
  await writeFile(path.join(ROOT, "app/apple-icon.png"), await png(square, 180));
  await writeFile(path.join(ROOT, "public/icons/icon-192.png"), await png(rounded, 192));
  await writeFile(path.join(ROOT, "public/icons/icon-512.png"), await png(rounded, 512));
  // The ring's outer edge is at 38/100 from the centre, inside the maskable safe zone (40/100).
  await writeFile(path.join(ROOT, "public/icons/maskable-512.png"), await png(square, 512));

  console.log("Icons written: app/icon.svg, app/favicon.ico, app/apple-icon.png, public/icons/*.png");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
