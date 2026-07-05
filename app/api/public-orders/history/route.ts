import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

type PublicOrderHistoryRequest = {
  slug?: unknown;
  name?: unknown;
  phone?: unknown;
};

type PublicCustomerLoyalty = {
  enabled?: boolean;
  customerFound?: boolean;
  pointsBalance?: number;
  totalAddedPoints?: number;
  totalRedeemedPoints?: number;
  pointsToRedeem?: number | null;
  discountValue?: number | null;
  moneyPerPoint?: number | null;
  description?: string | null;
  pointsMissingToRedeem?: number;
  rewardAvailable?: boolean;
  orderPoints?: unknown[];
};

type PublicOrderHistoryResponse = {
  success?: boolean;
  error?: string;
  message?: string;
  orders?: unknown[];
};

type PublicCustomerLoyaltyResponse = {
  success?: boolean;
  error?: string;
  message?: string;
  loyalty?: PublicCustomerLoyalty | null;
};

const MAX_NAME_LENGTH = 80;
const MAX_PHONE_LENGTH = 32;
const MAX_SLUG_LENGTH = 120;

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 20;

const rateLimitStore = new Map<
  string,
  {
    count: number;
    resetAt: number;
  }
>();

function getStringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");

  if (digits.startsWith("55") && digits.length > 11) {
    return digits.slice(2);
  }

  return digits;
}

function getClientIp(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for");

  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || "unknown";
  }

  return request.headers.get("x-real-ip") || "unknown";
}

function isRateLimited(request: Request, slug: string, phone: string) {
  const now = Date.now();
  const clientIp = getClientIp(request);
  const key = `${clientIp}:${slug}:${phone}`;
  const current = rateLimitStore.get(key);

  if (!current || current.resetAt <= now) {
    rateLimitStore.set(key, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });

    return false;
  }

  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    return true;
  }

  current.count += 1;
  rateLimitStore.set(key, current);

  return false;
}

function errorResponse(message: string, status = 400) {
  return NextResponse.json(
    {
      success: false,
      error: message,
    },
    {
      status,
    }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as
      | PublicOrderHistoryRequest
      | null;

    if (!body) {
      return errorResponse("Requisição inválida.");
    }

    const slug = getStringValue(body.slug);
    const name = getStringValue(body.name);
    const phone = getStringValue(body.phone);
    const normalizedPhone = normalizePhone(phone);

    if (!slug || slug.length > MAX_SLUG_LENGTH) {
      return errorResponse("Loja inválida.");
    }

    if (!name || name.length < 3 || name.length > MAX_NAME_LENGTH) {
      return errorResponse("Informe o nome usado no pedido.");
    }

    if (
      !normalizedPhone ||
      normalizedPhone.length < 10 ||
      normalizedPhone.length > 11 ||
      phone.length > MAX_PHONE_LENGTH
    ) {
      return errorResponse("Informe um telefone válido com DDD.");
    }

    if (isRateLimited(request, slug, normalizedPhone)) {
      return errorResponse(
        "Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente.",
        429
      );
    }

    const supabase = await createClient();

    const { data, error } = await supabase.rpc(
      "search_public_customer_orders",
      {
        p_slug: slug,
        p_customer_name: name,
        p_customer_phone: normalizedPhone,
      }
    );

    if (error) {
      return errorResponse("Não foi possível buscar seus pedidos.", 500);
    }

    const result = data as PublicOrderHistoryResponse | null;

    if (!result?.success) {
      return NextResponse.json(
        {
          success: false,
          error: result?.message || "Não foi possível buscar seus pedidos.",
        },
        {
          status: 400,
        }
      );
    }

    let loyalty: PublicCustomerLoyalty | null = null;

    const { data: loyaltyData } = await supabase.rpc(
      "search_public_customer_loyalty",
      {
        p_slug: slug,
        p_customer_name: name,
        p_customer_phone: normalizedPhone,
      }
    );

    const loyaltyResult = loyaltyData as PublicCustomerLoyaltyResponse | null;

    if (loyaltyResult?.success && loyaltyResult.loyalty) {
      loyalty = {
        ...loyaltyResult.loyalty,
        enabled: loyaltyResult.loyalty.enabled !== false,
        customerFound: Boolean(loyaltyResult.loyalty.customerFound),
        pointsBalance: Number(loyaltyResult.loyalty.pointsBalance || 0),
        totalAddedPoints: Number(loyaltyResult.loyalty.totalAddedPoints || 0),
        totalRedeemedPoints: Number(
          loyaltyResult.loyalty.totalRedeemedPoints || 0,
        ),
        pointsMissingToRedeem: Number(
          loyaltyResult.loyalty.pointsMissingToRedeem || 0,
        ),
        orderPoints: Array.isArray(loyaltyResult.loyalty.orderPoints)
          ? loyaltyResult.loyalty.orderPoints
          : [],
      };
    }

    return NextResponse.json(
      {
        success: true,
        orders: Array.isArray(result.orders) ? result.orders : [],
        loyalty,
      },
      {
        status: 200,
      }
    );
  } catch {
    return errorResponse("Erro inesperado ao buscar pedidos.", 500);
  }
}