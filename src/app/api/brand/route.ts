import { NextResponse } from "next/server";
import {
  createBrand,
  getAllBrands,
  getBrand,
  getBrandsData,
  setActiveBrand,
  updateBrand,
} from "@/lib/brand";

export async function GET() {
  const activeBrand = await getBrand();
  const brands = await getAllBrands();
  const state = await getBrandsData();

  return NextResponse.json({
    activeBrand,
    brands,
    activeBrandId: state.activeBrandId,
  });
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();

    if (body.activeBrandId) {
      const updated = await setActiveBrand(body.activeBrandId);
      return NextResponse.json(updated);
    }

    const updated = await updateBrand(body);
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Invalid request",
      },
      { status: 400 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const brand = await createBrand(body);
    return NextResponse.json(brand);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to create brand",
      },
      { status: 400 }
    );
  }
}
