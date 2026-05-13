import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 180;

const GENERATED_DIR = path.join(process.cwd(), "public", "uploads", "generated");
const PUBLIC_PREFIX = "/uploads/generated";
const OPENAI_IMAGES_URL = "https://api.openai.com/v1/images/generations";

type ImageGenerationResponse = {
  data?: Array<{
    b64_json?: string;
    url?: string;
    revised_prompt?: string;
  }>;
  error?: {
    message?: string;
  };
};

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY || process.env.OPENAI_IMAGE_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Image generation is not configured. Set OPENAI_API_KEY or OPENAI_IMAGE_API_KEY." },
      { status: 503 }
    );
  }

  let body: {
    prompt?: string;
    size?: string;
    quality?: string;
    aspectRatio?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const prompt = body.prompt?.trim();
  if (!prompt || prompt.length < 8 || prompt.length > 4000) {
    return NextResponse.json(
      { error: "Prompt must be between 8 and 4000 characters." },
      { status: 400 }
    );
  }

  const model = process.env.OPENAI_IMAGE_MODEL || "gpt-image-1";
  const size = normalizeSize(body.size, body.aspectRatio);
  const quality = body.quality || process.env.OPENAI_IMAGE_QUALITY || "low";

  const upstream = await fetch(OPENAI_IMAGES_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      prompt,
      size,
      quality,
      n: 1,
    }),
  });

  const result = (await upstream.json().catch(() => null)) as ImageGenerationResponse | null;

  if (!upstream.ok || !result?.data?.[0]) {
    return NextResponse.json(
      {
        error: result?.error?.message || "OpenAI image generation failed.",
        status: upstream.status,
      },
      { status: upstream.ok ? 502 : upstream.status }
    );
  }

  const firstImage = result.data[0];
  const bytes = await getImageBytes(firstImage);
  if (!bytes) {
    return NextResponse.json(
      { error: "OpenAI image response did not include image data." },
      { status: 502 }
    );
  }

  await mkdir(GENERATED_DIR, { recursive: true });
  const filename = `${randomUUID()}.png`;
  const filePath = path.join(GENERATED_DIR, filename);
  await writeFile(filePath, bytes);

  const url = `${PUBLIC_PREFIX}/${filename}`;
  return NextResponse.json({
    url,
    path: url,
    filename,
    model,
    size,
    quality,
    revisedPrompt: firstImage.revised_prompt,
  });
}

function normalizeSize(size?: string, aspectRatio?: string): string {
  const allowed = new Set(["1024x1024", "1024x1536", "1536x1024", "auto"]);
  if (size && allowed.has(size)) return size;
  if (process.env.OPENAI_IMAGE_SIZE && allowed.has(process.env.OPENAI_IMAGE_SIZE)) {
    return process.env.OPENAI_IMAGE_SIZE;
  }
  if (aspectRatio === "9:16" || aspectRatio === "4:5") return "1024x1536";
  if (aspectRatio === "1:1") return "1024x1024";
  return "1024x1536";
}

async function getImageBytes(image: { b64_json?: string; url?: string }): Promise<Buffer | null> {
  if (image.b64_json) {
    return Buffer.from(image.b64_json, "base64");
  }

  if (image.url) {
    const response = await fetch(image.url);
    if (!response.ok) return null;
    return Buffer.from(await response.arrayBuffer());
  }

  return null;
}
