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

type DeliveryRadiusRuleRow = {
  id: string;
  company_id: string;
  name: string;
  min_distance_km: number;
  max_distance_km: number;
  delivery_fee: number;
  minimum_order: number;
  estimated_time: string | null;
  active: boolean;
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

function normalizeZipCode(value: string) {
  return value.replace(/\D/g, "");
}

function buildAddress(parts: Array<string | null | undefined>) {
  return parts
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(", ");
}

function formatMoney(value: number) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatDuration(seconds: number | null | undefined) {
  if (!seconds) return null;

  const minutes = Math.ceil(seconds / 60);

  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (remainingMinutes === 0) {
    return `${hours}h`;
  }

  return `${hours}h ${remainingMinutes}min`;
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

  return coordinates;
}

async function calculateRouteDistance(params: {
  originCoordinates: [number, number];
  destinationCoordinates: [number, number];
}) {
  const apiKey = process.env.OPENROUTESERVICE_API_KEY;

  if (!apiKey) {
    throw new Error("OPENROUTESERVICE_API_KEY não configurada.");
  }

  const response = await fetch(
    "https://api.openrouteservice.org/v2/directions/driving-car/json",
    {
      method: "POST",
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        coordinates: [
          params.originCoordinates,
          params.destinationCoordinates,
        ],
        instructions: false,
        language: "pt",
      }),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result?.error?.message || "Não foi possível calcular a rota."
    );
  }

  const summary = result?.routes?.[0]?.summary;

  if (!summary?.distance) {
    throw new Error("Não foi possível calcular a distância da entrega.");
  }

  const distanceMeters = Number(summary.distance);
  const durationSeconds = Number(summary.duration || 0);

  return {
    distanceMeters,
    distanceKm: Number((distanceMeters / 1000).toFixed(2)),
    durationSeconds,
    durationText: formatDuration(durationSeconds),
  };
}

export async function POST(request: Request) {
  try {
    const supabase = getSupabaseAdmin();

    const body = await request.json();

    const companyId = String(body.companyId || "");
    const subtotal = Number(body.subtotal || 0);

    const deliveryZipCode = normalizeZipCode(
      String(body.deliveryZipCode || "")
    );
    const deliveryAddress = String(body.deliveryAddress || "").trim();
    const deliveryNumber = String(body.deliveryNumber || "").trim();
    const deliveryNeighborhood = String(
      body.deliveryNeighborhood || ""
    ).trim();
    const deliveryComplement = String(body.deliveryComplement || "").trim();

    if (!companyId) {
      return NextResponse.json(
        { error: "Empresa não encontrada." },
        { status: 400 }
      );
    }

    if (!deliveryAddress || !deliveryNumber || !deliveryNeighborhood) {
      return NextResponse.json(
        { error: "Informe endereço, número e bairro para calcular a entrega." },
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

    if (!company.city || !company.state) {
      return NextResponse.json(
        {
          error:
            "Cidade e estado do estabelecimento não estão configurados. Atualize as configurações da loja.",
        },
        { status: 400 }
      );
    }

    if (!company.latitude || !company.longitude) {
      return NextResponse.json(
        {
          error:
            "Coordenadas da loja não configuradas. Acesse o módulo Delivery e clique em Gerar coordenadas.",
        },
        { status: 400 }
      );
    }

    const originCoordinates: [number, number] = [
      Number(company.longitude),
      Number(company.latitude),
    ];

    const destinationAddress = buildAddress([
      deliveryAddress,
      deliveryNumber,
      deliveryNeighborhood,
      deliveryComplement,
      deliveryZipCode,
      company.city,
      company.state,
      "Brasil",
    ]);

    const destinationCoordinates = await geocodeAddress(destinationAddress);

    const route = await calculateRouteDistance({
      originCoordinates,
      destinationCoordinates,
    });

    const { data: rulesData, error: rulesError } = await supabase
      .from("delivery_radius_rules")
      .select(
        "id, company_id, name, min_distance_km, max_distance_km, delivery_fee, minimum_order, estimated_time, active"
      )
      .eq("company_id", companyId)
      .eq("active", true)
      .order("min_distance_km", { ascending: true });

    if (rulesError) {
      return NextResponse.json(
        { error: rulesError.message },
        { status: 400 }
      );
    }

    const rules = (rulesData || []) as unknown as DeliveryRadiusRuleRow[];

    if (rules.length === 0) {
      return NextResponse.json(
        { error: "Nenhuma faixa de entrega cadastrada." },
        { status: 400 }
      );
    }

    const matchedRule = rules.find((rule) => {
      const minDistance = Number(rule.min_distance_km);
      const maxDistance = Number(rule.max_distance_km);

      return route.distanceKm >= minDistance && route.distanceKm <= maxDistance;
    });

    if (!matchedRule) {
      return NextResponse.json(
        {
          available: false,
          error: "Endereço fora da área de entrega.",
          distanceKm: route.distanceKm,
          durationText: route.durationText,
        },
        { status: 400 }
      );
    }

    const minimumOrder = Number(matchedRule.minimum_order || 0);
    const deliveryFee = Number(matchedRule.delivery_fee || 0);

    if (subtotal < minimumOrder) {
      return NextResponse.json(
        {
          available: false,
          error: `Pedido mínimo para esta região é ${formatMoney(
            minimumOrder
          )}.`,
          distanceKm: route.distanceKm,
          durationText: route.durationText,
          ruleId: matchedRule.id,
          ruleName: matchedRule.name,
          deliveryFee,
          minimumOrder,
          estimatedTime: matchedRule.estimated_time || route.durationText,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      available: true,
      distanceKm: route.distanceKm,
      distanceMeters: route.distanceMeters,
      durationText: route.durationText,
      ruleId: matchedRule.id,
      ruleName: matchedRule.name,
      deliveryFee,
      minimumOrder,
      estimatedTime: matchedRule.estimated_time || route.durationText,
      total: subtotal + deliveryFee,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao calcular entrega.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}