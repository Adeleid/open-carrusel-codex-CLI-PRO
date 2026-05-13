"use client";

import { useState, useEffect, useCallback } from "react";
import { ChevronRight, ChevronLeft, Check, Palette, X, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ColorPicker } from "./ColorPicker";
import { FontSelector } from "./FontSelector";
import { LogoUpload } from "./LogoUpload";
import type { BrandConfig, CustomFont } from "@/types/brand";
import { DEFAULT_BRAND } from "@/types/brand";

interface BrandSetupProps {
  open: boolean;
  onComplete: () => void;
  initialBrand?: BrandConfig;
}

const STYLE_OPTIONS = ["minimal","bold","playful","corporate","luxury","vintage","modern","elegant","creative","professional"];
const STEPS = ["Brand Name", "Colors", "Fonts", "Logo", "Style"];

export function BrandSetup({ open, onComplete, initialBrand }: BrandSetupProps) {
  const [step, setStep] = useState(0);
  const [brand, setBrand] = useState<BrandConfig>(initialBrand || DEFAULT_BRAND);
  const [saving, setSaving] = useState(false);
  const [brands, setBrands] = useState<BrandConfig[]>([]);
  const [uploadingFont, setUploadingFont] = useState(false);

  useEffect(() => {
    if (initialBrand) setBrand(initialBrand);
  }, [initialBrand]);

  useEffect(() => {
    if (!open) return;
    fetch("/api/brand")
      .then((r) => r.json())
      .then((data) => setBrands(data.brands || []))
      .catch(() => {});
  }, [open]);

  const switchBrand = async (brandId: string) => {
    await fetch("/api/brand", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activeBrandId: brandId }),
    });

    const res = await fetch("/api/brand");
    const data = await res.json();

    if (data.activeBrand) {
      setBrand(data.activeBrand);
    }
  };

  const createNewBrand = () => {
    setBrand({
      ...DEFAULT_BRAND,
      id: `brand-${Date.now()}`,
      customFonts: [],
      styleKeywords: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setStep(0);
  };

  const handleFontUpload = useCallback(async (file: File) => {
    setUploadingFont(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();

        const fontName = file.name
          .replace(/\.[^/.]+$/, "")
          .replace(/[-_]/g, " ");

        const newFont: CustomFont = {
          id: `font-${Date.now()}`,
          name: fontName,
          path: data.url,
        };

        setBrand((prev) => ({
          ...prev,
          customFonts: [...(prev.customFonts || []), newFont],
          fonts: {
            heading: fontName,
            body: fontName,
          },
        }));
      }
    } finally {
      setUploadingFont(false);
    }
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);

    try {
      if (!brands.find((b) => b.id === brand.id)) {
        await fetch("/api/brand", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(brand),
        });
      } else {
        await fetch("/api/brand", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(brand),
        });
      }

      onComplete();
    } finally {
      setSaving(false);
    }
  }, [brand, brands, onComplete]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onComplete();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onComplete]);

  if (!open) return null;

  return (
    <div className="oc-fade fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={(e) => { if (e.target === e.currentTarget) onComplete(); }}>
      <div className="oc-enter-pop bg-surface rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden relative">
        <button onClick={onComplete} className="absolute top-4 right-4 h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors z-10">
          <X className="h-4 w-4" />
        </button>

        <div className="px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-accent/10 flex items-center justify-center">
                <Palette className="h-5 w-5 text-accent" />
              </div>
              <div>
                <h2 className="text-lg font-bold">Brand System</h2>
                <p className="text-xs text-muted-foreground">Step {step + 1} of {STEPS.length}</p>
              </div>
            </div>

            <Button size="sm" variant="outline" onClick={createNewBrand}>
              <Plus className="h-3.5 w-3.5 mr-1" />
              New Brand
            </Button>
          </div>

          {brands.length > 0 && (
            <select
              value={brand.id}
              onChange={(e) => switchBrand(e.target.value)}
              className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name || "Untitled Brand"}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="px-6 py-4 min-h-[260px] overflow-y-auto max-h-[70vh]">
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">Brand Name</label>
                <Input value={brand.name} onChange={(e) => setBrand({ ...brand, name: e.target.value })} placeholder="My Brand" className="mt-2 text-lg h-12" autoFocus />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              {Object.entries(brand.colors).map(([key, value]) => (
                <ColorPicker
                  key={key}
                  label={key.charAt(0).toUpperCase() + key.slice(1)}
                  value={value}
                  onChange={(v) => setBrand({ ...brand, colors: { ...brand.colors, [key]: v } })}
                />
              ))}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="rounded-xl border border-border p-4 bg-muted/30">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div>
                    <h3 className="font-medium text-sm">Custom Fonts</h3>
                    <p className="text-xs text-muted-foreground">Upload TTF / OTF / WOFF2</p>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    disabled={uploadingFont}
                    onClick={() => {
                      const input = document.createElement("input");
                      input.type = "file";
                      input.accept = ".ttf,.otf,.woff,.woff2";
                      input.onchange = (e) => {
                        const file = (e.target as HTMLInputElement).files?.[0];
                        if (file) handleFontUpload(file);
                      };
                      input.click();
                    }}
                  >
                    {uploadingFont ? "Uploading..." : "Upload Font"}
                  </Button>
                </div>

                {(brand.customFonts || []).length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {brand.customFonts.map((font) => (
                      <div key={font.name} className="px-3 py-1 rounded-full text-xs bg-accent/10 text-accent border border-accent/20">
                        {font.name}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No custom fonts uploaded yet.</p>
                )}
              </div>

              <FontSelector
                label="Heading Font"
                value={brand.fonts.heading}
                onChange={(v) => setBrand({ ...brand, fonts: { ...brand.fonts, heading: v } })}
              />

              <FontSelector
                label="Body Font"
                value={brand.fonts.body}
                onChange={(v) => setBrand({ ...brand, fonts: { ...brand.fonts, body: v } })}
              />
            </div>
          )}

          {step === 3 && (
            <LogoUpload value={brand.logoPath} onChange={(path) => setBrand({ ...brand, logoPath: path })} />
          )}

          {step === 4 && (
            <div>
              <label className="text-sm font-medium">Brand Style</label>
              <div className="flex flex-wrap gap-2 mt-3">
                {STYLE_OPTIONS.map((keyword) => (
                  <button
                    key={keyword}
                    onClick={() => {
                      const keywords = brand.styleKeywords.includes(keyword)
                        ? brand.styleKeywords.filter((k) => k !== keyword)
                        : [...brand.styleKeywords, keyword];

                      setBrand({ ...brand, styleKeywords: keywords });
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors border ${brand.styleKeywords.includes(keyword)
                      ? "bg-accent text-accent-foreground border-accent"
                      : "bg-transparent text-foreground border-border hover:border-muted-foreground"
                    }`}
                  >
                    {keyword}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-border flex items-center justify-between">
          <Button variant="ghost" onClick={() => setStep(step - 1)} disabled={step === 0}>
            <ChevronLeft className="h-4 w-4" />
            Back
          </Button>

          {step < STEPS.length - 1 ? (
            <Button onClick={() => setStep(step + 1)} disabled={step === 0 && !brand.name.trim()}>
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button variant="accent" onClick={handleSave} disabled={saving || !brand.name.trim()}>
              {saving ? "Saving..." : <><Check className="h-4 w-4" />Save Brand</>}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
