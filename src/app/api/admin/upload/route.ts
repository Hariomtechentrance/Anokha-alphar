import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { adminRoute, fail, ok } from "@/lib/api";
import { UPLOAD_DIR } from "@/lib/db";

const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};
const MAX_BYTES = 5 * 1024 * 1024;

/** The file's real type from its first bytes (the type the browser sends can be anything). */
function sniff(b: Buffer): string | null {
  const ascii = (from: number, to: number) => b.subarray(from, to).toString("latin1");
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") return "gif";
  if (ascii(4, 8) === "ftyp" && /^avi[fs]$/.test(ascii(8, 12))) return "avif";
  return null;
}

export const POST = adminRoute(async (req) => {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return fail("No file uploaded");
  const ext = TYPES[file.type];
  if (!ext) return fail("Please upload a JPG, PNG, WebP, GIF or AVIF image");
  if (file.size > MAX_BYTES) return fail("Image must be under 5 MB");
  const data = Buffer.from(await file.arrayBuffer());
  const real = sniff(data);
  if (!real) return fail("That file isn't a valid image. Please upload a JPG, PNG, WebP, GIF or AVIF photo");
  // Saved under the extension of what the file really is
  const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${real}`;
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, name), data);
  return ok({ url: `/uploads/${name}` });
});
