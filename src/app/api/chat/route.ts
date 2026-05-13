import { NextRequest, NextResponse } from "next/server";
import { spawn } from "child_process";
import crossSpawn from "cross-spawn";
import { randomUUID } from "crypto";
import { existsSync, mkdirSync, readFileSync, unlinkSync } from "fs";
import os from "os";
import path from "path";

import { getCodexPath, isCodexAvailable } from "@/lib/codex-path";
import { buildSystemPrompt } from "@/lib/chat-system-prompt";
import { getBrand } from "@/lib/brand";
import { getCarousel, getDefaultVisualSourceMode, isVisualSourceMode } from "@/lib/carousels";
import { getPreset } from "@/lib/style-presets";
import type { VisualSourceMode } from "@/types/carousel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 900;

const HEARTBEAT_INTERVAL_MS = 15_000;
const CODEX_TIMEOUT_MS = 14 * 60_000;
const STDERR_CAP = 16_384;

export async function POST(request: NextRequest) {
  if (!isCodexAvailable()) {
    return NextResponse.json(
      {
        error:
          "Codex CLI not found. Install with: npm i -g @openai/codex, then run: codex login. Or set CODEX_CLI_PATH in .env.local",
      },
      { status: 503 }
    );
  }

  let body: {
    message?: string;
    sessionId?: string;
    carouselId?: string;
    stylePresetId?: string;
    visualSourceMode?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { message, sessionId, carouselId, stylePresetId } = body;

  if (!message || typeof message !== "string" || !message.trim() || message.length > 10000) {
    return NextResponse.json({ error: "Invalid message" }, { status: 400 });
  }

  const brand = await getBrand();
  const carousel = carouselId ? await getCarousel(carouselId) : null;
  const stylePreset = stylePresetId ? await getPreset(stylePresetId) : null;
  const apiBaseUrl = getApiBaseUrl(request);
  const visualSourceMode = resolveVisualSourceMode(body.visualSourceMode, carousel?.visualSourceMode);
  const systemPrompt = buildSystemPrompt(
    brand,
    carousel,
    stylePreset,
    apiBaseUrl,
    visualSourceMode
  );
  const codexPath = getCodexPath();
  const abortController = new AbortController();

  const tmpDir = path.join(os.tmpdir(), "open-carrusel-codex");
  mkdirSync(tmpDir, { recursive: true });
  const lastMessagePath = path.join(tmpDir, `codex-final-${randomUUID()}.txt`);

  const combinedPrompt = [
    systemPrompt,
    "",
    "IMPORTANT FOR OPEN CARRUSEL:",
    "You are running inside Open Carrusel through Codex CLI.",
    `The app server is ${apiBaseUrl}. Use shell/curl commands to POST or update slides through the local API routes exactly as instructed by the system prompt.`,
    `Selected visual source mode: ${visualSourceMode}. Follow that mode exactly when choosing slide images.`,
    "Create slides by POSTing complete HTML/CSS slide bodies to the carousel slides API. Do not edit app files or only describe the slides.",
    "Return short progress messages to the user while you work.",
    "",
    "USER MESSAGE:",
    message,
  ].join("\n");

  const args = [
    "exec",
    "--json",
    "--skip-git-repo-check",
    "--sandbox",
    process.env.CODEX_SANDBOX ?? "danger-full-access",
    "--cd",
    process.cwd(),
    "--output-last-message",
    lastMessagePath,
  ];

  if (process.env.CODEX_MODEL) {
    args.push("--model", process.env.CODEX_MODEL);
  }

  args.push("-");

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      let childProcess: ReturnType<typeof spawn>;
      let streamClosed = false;
      let processFinished = false;
      let timeout: ReturnType<typeof setTimeout> | null = null;
      let heartbeat: ReturnType<typeof setInterval> | null = null;
      let buffer = "";
      let stderrBuf = "";
      const resolvedSessionId = sessionId || `codex-${Date.now()}`;

      const cleanup = () => {
        if (timeout) {
          clearTimeout(timeout);
          timeout = null;
        }
        if (heartbeat) {
          clearInterval(heartbeat);
          heartbeat = null;
        }
      };

      const safeEnqueue = (chunk: string) => {
        if (streamClosed) return false;
        try {
          controller.enqueue(encoder.encode(chunk));
          return true;
        } catch {
          streamClosed = true;
          cleanup();
          try {
            if (!processFinished) childProcess?.kill();
          } catch {}
          return false;
        }
      };

      const emitEvent = (event: string, data: Record<string, unknown>) => {
        safeEnqueue(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      const emitMessage = (data: Record<string, unknown>) => {
        safeEnqueue(`data: ${JSON.stringify(data)}\n\n`);
      };

      const emitToken = (text: string) => {
        if (!text.trim()) return;
        emitMessage({ type: "token", text });
      };

      const flushStdoutBuffer = () => {
        if (!buffer.trim()) return;
        const text = extractCodexText(buffer);
        buffer = "";
        if (text) emitToken(text);
      };

      const finishStream = (code: number | null) => {
        if (streamClosed) return;
        processFinished = true;
        cleanup();
        flushStdoutBuffer();

        if (existsSync(lastMessagePath)) {
          try {
            const finalText = readFileSync(lastMessagePath, "utf8").trim();
            if (finalText) {
              emitMessage({ type: "result", text: finalText });
            }
          } catch {}
          try {
            unlinkSync(lastMessagePath);
          } catch {}
        }

        if (code && code !== 0) {
          emitEvent("error", {
            error: `Codex CLI exited with code ${code}`,
            exitCode: code,
            stderr: stderrBuf || undefined,
          });
        }

        emitEvent("done", {
          sessionId: resolvedSessionId,
          exitCode: code,
        });

        streamClosed = true;
        try {
          controller.close();
        } catch {}
      };

      safeEnqueue(": connected\n\n");
      heartbeat = setInterval(() => {
        safeEnqueue(`: heartbeat ${Date.now()}\n\n`);
      }, HEARTBEAT_INTERVAL_MS);

      const isWindowsShim = process.platform === "win32" && /\.(cmd|bat)$/i.test(codexPath);
      const spawner = isWindowsShim ? crossSpawn : spawn;

      try {
        childProcess = spawner(codexPath, args, {
          cwd: process.cwd(),
          signal: abortController.signal,
          stdio: ["pipe", "pipe", "pipe"],
          env: { ...process.env, TERM: process.env.TERM ?? "xterm-256color" },
        });
        childProcess.stdin?.end(combinedPrompt);
      } catch (err) {
        const e = err as NodeJS.ErrnoException;
        emitEvent("error", {
          error: "Failed to start Codex CLI",
          code: e?.code,
          path: codexPath,
          message: e?.message,
        });
        cleanup();
        streamClosed = true;
        try {
          controller.close();
        } catch {}
        return;
      }

      childProcess.stdout?.on("data", (chunk: Buffer) => {
        if (streamClosed) return;
        buffer += chunk.toString();
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const text = extractCodexText(line);
          if (text) emitToken(text);
        }
      });

      childProcess.stderr?.on("data", (chunk: Buffer) => {
        if (streamClosed) return;
        if (stderrBuf.length < STDERR_CAP) {
          stderrBuf = (stderrBuf + chunk.toString()).slice(-STDERR_CAP);
        }
      });

      timeout = setTimeout(() => {
        stderrBuf = (stderrBuf + "\nCodex CLI timed out.").slice(-STDERR_CAP);
        try {
          childProcess.kill();
        } catch {}
      }, CODEX_TIMEOUT_MS);

      childProcess.on("error", (err) => {
        const e = err as NodeJS.ErrnoException;
        emitEvent("error", {
          error: err.message,
          code: e?.code,
          syscall: e?.syscall,
          path: e?.path,
          stderr: stderrBuf || undefined,
        });
      });

      childProcess.on("close", (code) => {
        finishStream(code);
      });
    },
    cancel() {
      abortController.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

function extractCodexText(line: string): string | null {
  try {
    const event = JSON.parse(line) as Record<string, unknown>;
    const candidates = [
      event.message,
      event.text,
      event.delta,
      event.output,
      event.result,
      event.content,
    ];

    for (const c of candidates) {
      if (typeof c === "string" && c.trim()) return c;
    }

    // Some Codex JSONL events nest content under item/message objects.
    for (const key of ["item", "event", "data"] as const) {
      const obj = event[key] as Record<string, unknown> | undefined;
      if (!obj || typeof obj !== "object") continue;
      for (const inner of [obj.message, obj.text, obj.delta, obj.output, obj.content]) {
        if (typeof inner === "string" && inner.trim()) return inner;
      }
    }

    return null;
  } catch {
    // If Codex prints formatted/plain output in a future release, stream it instead of dropping it.
    return line;
  }
}

function getApiBaseUrl(request: NextRequest): string {
  const configured = process.env.OPEN_CARRUSEL_API_BASE_URL;
  if (configured) return configured.replace(/\/$/, "");

  const url = new URL(request.url);
  if (url.hostname === "0.0.0.0") {
    url.hostname = "localhost";
  }
  url.pathname = "";
  url.search = "";
  url.hash = "";
  return url.toString().replace(/\/$/, "");
}

function resolveVisualSourceMode(
  requested?: string,
  stored?: VisualSourceMode
): VisualSourceMode {
  if (isVisualSourceMode(requested)) return requested;
  if (isVisualSourceMode(stored)) return stored;
  return getDefaultVisualSourceMode();
}
