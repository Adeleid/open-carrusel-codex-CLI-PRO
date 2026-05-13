import { NextResponse } from "next/server";
import { localizeRemoteImage } from "@/lib/image-localizer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  let body: { url?: string };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.url || typeof body.url !== "string") {
    return NextResponse.json({ error: "url is required" }, { status: 400 });
  }

  try {
    const localized = await localizeRemoteImage(body.url);
    return NextResponse.json(localized);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to localize image.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
