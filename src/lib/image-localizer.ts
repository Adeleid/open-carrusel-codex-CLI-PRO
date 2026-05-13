import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { createHash } from "crypto";
import sharp from "sharp";

const REMOTE_DIR = path.join(process.cwd(), "public", "uploads", "remote");
const PUBLIC_PREFIX = "/uploads/remote";
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

type LocalizedImage = {
  url: string;
  filename: string;
  bytes: number;
  sourceUrl: string;
};

export async function localizeRemoteImage(sourceUrl: string): Promise<LocalizedImage> {
  const parsed = parseRemoteImageUrl(sourceUrl);
  if (!parsed) {
    throw new Error("Only remote http(s) image URLs can be localized.");
  }

  const filename = `${createHash("sha256").update(parsed.href).digest("hex").slice(0, 24)}.png`;
  const filePath = path.join(REMOTE_DIR, filename);
  const publicUrl = `${PUBLIC_PREFIX}/${filename}`;

  try {
    const existing = await readFile(filePath);
    return {
      url: publicUrl,
      filename,
      bytes: existing.byteLength,
      sourceUrl: parsed.href,
    };
  } catch {
    // File does not exist yet.
  }

  const response = await fetch(parsed.href, {
    headers: {
      Accept: "image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.8",
      "User-Agent": "Open-Carrusel/1.0",
    },
  });

  if (!response.ok) {
    throw new Error(`Image download failed with status ${response.status}.`);
  }

  const contentType = response.headers.get("content-type") || "";
  if (contentType && !contentType.toLowerCase().startsWith("image/")) {
    throw new Error(`Remote URL did not return an image (${contentType}).`);
  }

  const sourceBuffer = Buffer.from(await response.arrayBuffer());
  if (sourceBuffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error("Remote image is too large to localize.");
  }

  const png = await sharp(sourceBuffer, { failOn: "none" })
    .rotate()
    .resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true })
    .toColorspace("srgb")
    .png()
    .toBuffer();

  await mkdir(REMOTE_DIR, { recursive: true });
  await writeFile(filePath, png);

  return {
    url: publicUrl,
    filename,
    bytes: png.byteLength,
    sourceUrl: parsed.href,
  };
}

export async function localizeRemoteImagesInHtml(
  html: string,
  options?: { strict?: boolean }
): Promise<string> {
  const urls = extractRemoteImageUrls(html);
  if (urls.length === 0) return html;

  let result = html;
  for (const url of urls) {
    try {
      const localized = await localizeRemoteImage(url);
      result = replaceAll(result, url, localized.url);
    } catch (error) {
      if (options?.strict) {
        const message = error instanceof Error ? error.message : "Unknown error";
        throw new Error(`Failed to localize remote image ${url}: ${message}`);
      }
      // Keep the original URL in non-strict export mode; Puppeteer has a second chance to load it.
    }
  }
  return result;
}

export function extractRemoteImageUrls(html: string): string[] {
  const urls = new Set<string>();
  const patterns = [
    /\bsrc\s*=\s*["'](https?:\/\/[^"']+)["']/gi,
    /url\(\s*["']?(https?:\/\/[^"')\s]+)["']?\s*\)/gi,
  ];

  for (const pattern of patterns) {
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(html)) !== null) {
      const parsed = parseRemoteImageUrl(match[1]);
      if (parsed) urls.add(parsed.href);
    }
  }

  return Array.from(urls);
}

function parseRemoteImageUrl(sourceUrl: string): URL | null {
  try {
    const parsed = new URL(sourceUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed;
  } catch {
    return null;
  }
}

function replaceAll(input: string, search: string, replacement: string): string {
  return input.split(search).join(replacement);
}
