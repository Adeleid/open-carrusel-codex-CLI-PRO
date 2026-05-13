import { NextResponse } from "next/server";
import { findCodexPath, isCodexAvailable } from "@/lib/codex-path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const path = findCodexPath();
  return NextResponse.json({
    available: isCodexAvailable(),
    provider: "codex",
    path,
    message: path
      ? "Codex CLI found"
      : "Codex CLI not found. Install: npm i -g @openai/codex then run codex login",
  });
}
