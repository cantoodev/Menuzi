import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type CompanyRow = {
  id: string;
  address: string | null;
  number: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  latitude: number | null;
  longitude: number | null;
};

type GeocodeFeature = {
  geometry?: {
    coordinates?: [number, number];
  };
};

function getSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Variáveis do Supabase Admin não configuradas.");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function buildAddress(parts: Array<string | null | undefined>) {
  return parts
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(", ");
}

async function geocodeAddress(address: string) {
  const apiKey = process.env.OPENROUTESERVICE_API_KEY;

  if (!apiKey) {
    throw new Error("OPENROUTESERVICE_API_KEY não configurada.");
  }

  const url = new URL("https://api.openrouteservice.org/geocode/search");
  url.searchParams.set("text", address);
  url.searchParams.set("boundary.country", "BR");
  url.searchParams.set("size", "1");

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Authorization: apiKey,
      Accept: "application/json",
    },
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result?.error?.message || "Não foi possível localizar o endereço."
    );
  }

  const feature = result?.features?.[0] as GeocodeFeature | undefined;
  const coordinates = feature?.geometry?.coordinates;

  if (!coordinates || coordinates.length < 2) {
    throw new Error("Endereço não encontrado.");
  }

  const [longitude, latitude] = coordinates;

  return {
    latitude,
    longitude,
  };
}

export async function POST(request: Request) {
  try {
    const supabase = getSupabaseAdmin();

    const body = await request.json();
    const companyId = String(body.companyId || "");

    if (!companyId) {
      return NextResponse.json(
        { error: "Empresa não encontrada." },
        { status: 400 }
      );
    }

    const { data: companyData, error: companyError } = await supabase
      .from("companies")
      .select(
        "id, address, number, neighborhood, city, state, zip_code, latitude, longitude"
      )
      .eq("id", companyId)
      .single();

    if (companyError || !companyData) {
      return NextResponse.json(
        { error: "Empresa não encontrada." },
        { status: 404 }
      );
    }

    const company = companyData as unknown as CompanyRow;

    if (!company.address || !company.city || !company.state) {
      return NextResponse.json(
        {
          error:
            "Endereço do estabelecimento incompleto. Configure endereço, cidade e estado.",
        },
        { status: 400 }
      );
    }

    const fullAddress = buildAddress([
      company.address,
      company.number,
      company.neighborhood,
      company.city,
      company.state,
      company.zip_code,
      "Brasil",
    ]);

    const coordinates = await geocodeAddress(fullAddress);

    const { error: updateError } = await supabase
      .from("companies")
      .update({
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
      })
      .eq("id", companyId);

    if (updateError) {
      return NextResponse.json(
        { error: updateError.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      address: fullAddress,
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Erro ao gerar coordenadas da empresa.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}