import { readDataSafe, writeData } from "./data";
import { now } from "./utils";
import type { BrandConfig, BrandsData } from "@/types/brand";
import { DEFAULT_BRAND } from "@/types/brand";

const LEGACY_FILE = "brand.json";
const BRANDS_FILE = "brands/index.json";

function createDefaultBrand(): BrandConfig {
  return {
    ...DEFAULT_BRAND,
    id: DEFAULT_BRAND.id || "default",
    createdAt: now(),
    updatedAt: now(),
  };
}

async function migrateLegacyBrand(): Promise<BrandsData> {
  const legacy = await readDataSafe<BrandConfig>(LEGACY_FILE, createDefaultBrand());

  const migrated: BrandConfig = {
    ...createDefaultBrand(),
    ...legacy,
    id: legacy.id || "default",
    customFonts: legacy.customFonts || [],
    createdAt: legacy.createdAt || now(),
    updatedAt: legacy.updatedAt || now(),
  };

  const data: BrandsData = {
    brands: [migrated],
    activeBrandId: migrated.id || "default",
  };

  await writeData(BRANDS_FILE, data);
  return data;
}

export async function getBrandsData(): Promise<BrandsData> {
  const existing = await readDataSafe<BrandsData | null>(BRANDS_FILE, null);

  if (existing && existing.brands?.length) {
    return existing;
  }

  return migrateLegacyBrand();
}

export async function saveBrandsData(data: BrandsData): Promise<void> {
  await writeData(BRANDS_FILE, data);
}

export async function getBrand(): Promise<BrandConfig> {
  const data = await getBrandsData();

  const active = data.brands.find(
    (brand) => brand.id === data.activeBrandId
  );

  return active || data.brands[0] || createDefaultBrand();
}

export async function getAllBrands(): Promise<BrandConfig[]> {
  const data = await getBrandsData();
  return data.brands;
}

export async function setActiveBrand(brandId: string): Promise<BrandsData> {
  const data = await getBrandsData();

  const exists = data.brands.some((brand) => brand.id === brandId);
  if (!exists) {
    throw new Error("Brand not found");
  }

  data.activeBrandId = brandId;
  await saveBrandsData(data);
  return data;
}

export async function createBrand(
  payload: Partial<BrandConfig>
): Promise<BrandConfig> {
  const data = await getBrandsData();

  const brand: BrandConfig = {
    ...createDefaultBrand(),
    ...payload,
    id: payload.id || `brand-${Date.now()}`,
    customFonts: payload.customFonts || [],
    createdAt: now(),
    updatedAt: now(),
  };

  data.brands.push(brand);
  data.activeBrandId = brand.id || null;

  await saveBrandsData(data);
  return brand;
}

export async function updateBrand(
  updates: Partial<Omit<BrandConfig, "createdAt" | "updatedAt">>
): Promise<BrandConfig> {
  const data = await getBrandsData();

  const index = data.brands.findIndex(
    (brand) => brand.id === data.activeBrandId
  );

  if (index === -1) {
    throw new Error("Active brand not found");
  }

  const current = data.brands[index];

  const mergedFonts = {
    ...current.fonts,
    ...updates.fonts,
  };

  const customFonts = [
    ...(current.customFonts || []),
    ...(updates.customFonts || []),
  ];

  const updated: BrandConfig = {
    ...current,
    ...updates,
    colors: { ...current.colors, ...updates.colors },
    fonts: mergedFonts,
    customFonts,
    updatedAt: now(),
    createdAt: current.createdAt || now(),
  };

  data.brands[index] = updated;

  await saveBrandsData(data);
  return updated;
}

export function isBrandConfigured(brand: BrandConfig): boolean {
  return brand.name.trim().length > 0;
}
