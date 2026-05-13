"use client";

import { useEffect, useMemo, useState } from "react";

interface Font {
  name: string;
  category: string;
  path?: string;
}

interface FontSelectorProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

function fontFormat(path: string): string {
  if (path.endsWith(".woff2")) return "woff2";
  if (path.endsWith(".ttf")) return "truetype";
  if (path.endsWith(".otf")) return "opentype";
  return "woff2";
}

export function FontSelector({ label, value, onChange }: FontSelectorProps) {
  const [fonts, setFonts] = useState<Font[]>([]);

  useEffect(() => {
    fetch("/api/fonts")
      .then((r) => r.json())
      .then((data) => setFonts(data.fonts || []))
      .catch(() => { });
  }, []);

  const customFontCss = useMemo(() => {
    return fonts
      .filter((font) => font.path)
      .map(
        (font) =>
          `@font-face{font-family:'${font.name}';src:url('${font.path}') format('${fontFormat(
            font.path || ""
          )}');font-display:swap;}`
      )
      .join("\n");
  }, [fonts]);

  return (
    <div>
      {customFontCss ? <style dangerouslySetInnerHTML={{ __html: customFontCss }} /> : null}
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
      >
        {fonts.map((font, index) => (
          <option key={`${font.category}-${font.name}-${font.path || "google"}-${index}`} value={font.name}>
            {font.name} ({font.category})
          </option>
        ))}
      </select>
      <p className="mt-2 text-sm" style={{ fontFamily: `'${value}', sans-serif` }}>
        The quick brown fox jumps — مرحباً بالعربي
      </p>
    </div>
  );
}
