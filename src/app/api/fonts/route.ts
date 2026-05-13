import { NextResponse } from "next/server";
import { getBrand } from "@/lib/brand";

const POPULAR_FONTS = [
  { name: "Inter", category: "sans-serif" },
  { name: "Playfair Display", category: "serif" },
  { name: "Montserrat", category: "sans-serif" },
  { name: "Poppins", category: "sans-serif" },
  { name: "Roboto", category: "sans-serif" },
  { name: "Open Sans", category: "sans-serif" },
  { name: "Lato", category: "sans-serif" },
  { name: "Oswald", category: "sans-serif" },
  { name: "Raleway", category: "sans-serif" },
  { name: "Merriweather", category: "serif" },
  { name: "Rubik", category: "sans-serif" },
  { name: "Outfit", category: "sans-serif" },
  { name: "Sora", category: "sans-serif" },
  { name: "Manrope", category: "sans-serif" },
  { name: "Bebas Neue", category: "sans-serif" },
  { name: "Anton", category: "sans-serif" },
  { name: "Cairo", category: "arabic" },
  { name: "Tajawal", category: "arabic" },
  { name: "IBM Plex Sans Arabic", category: "arabic" },
  { name: "Noto Kufi Arabic", category: "arabic" },
];

export async function GET() {
  const brand = await getBrand();

  const customFonts = (brand.customFonts || []).map((font) => ({
    name: font.name,
    category: "custom",
    path: font.path,
  }));

  return NextResponse.json({
    fonts: [...customFonts, ...POPULAR_FONTS],
  });
}
