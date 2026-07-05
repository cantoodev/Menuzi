import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";

type ReviewTokenRow = {
  id: string;
  company_id: string;
  order_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  status: string;
  expires_at: string | null;
  companies:
    | {
        name: string | null;
      }
    | {
        name: string | null;
      }[]
    | null;
  orders:
    | {
        order_number: number | null;
        status: string | null;
      }
    | {
        order_number: number | null;
        status: string | null;
      }[]
    | null;
};

type ReviewRow = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
};

type RouteContext = {
  params: Promise<{
    token: string;
  }>;
};

function getSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Supabase admin não configurado.");
  }

  return createSupabaseAdminClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function getSingleRelation<T>(value: T | T[] | null) {
  if (Array.isArray(value)) {
    return value[0] || null;
  }

  return value;
}

function isExpired(expiresAt: string | null) {
  if (!expiresAt) return false;

  return new Date(expiresAt).getTime() < Date.now();
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { token } = await context.params;
    const formattedToken = String(token || "").trim();

    if (!formattedToken || formattedToken.length < 32) {
      return NextResponse.json(
        { success: false, error: "Link de avaliação inválido." },
        { status: 400 },
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const tokenHash = hashToken(formattedToken);

    const { data: reviewToken, error: tokenError } = await supabaseAdmin
      .from("store_review_tokens")
      .select(
        `
        id,
        company_id,
        order_id,
        customer_name,
        customer_phone,
        status,
        expires_at,
        companies(name),
        orders(order_number, status)
      `,
      )
      .eq("token_hash", tokenHash)
      .maybeSingle<ReviewTokenRow>();

    if (tokenError || !reviewToken) {
      return NextResponse.json(
        { success: false, error: "Link de avaliação não encontrado." },
        { status: 404 },
      );
    }

    const company = getSingleRelation(reviewToken.companies);
    const order = getSingleRelation(reviewToken.orders);

    const { data: review, error: reviewError } = await supabaseAdmin
      .from("store_reviews")
      .select("id, rating, comment, created_at")
      .eq("order_id", reviewToken.order_id)
      .maybeSingle<ReviewRow>();

    if (reviewError) {
      return NextResponse.json(
        { success: false, error: reviewError.message },
        { status: 500 },
      );
    }

    if (review) {
      return NextResponse.json({
        success: true,
        alreadyReviewed: true,
        review,
        order: {
          id: reviewToken.order_id,
          orderNumber: order?.order_number || null,
        },
        company: {
          id: reviewToken.company_id,
          name: company?.name || "Restaurante",
        },
      });
    }

    if (reviewToken.status !== "active") {
      return NextResponse.json(
        {
          success: false,
          error: "Esse link de avaliação não está mais ativo.",
        },
        { status: 410 },
      );
    }

    if (isExpired(reviewToken.expires_at)) {
      await supabaseAdmin
        .from("store_review_tokens")
        .update({ status: "expired" })
        .eq("id", reviewToken.id);

      return NextResponse.json(
        { success: false, error: "Esse link de avaliação expirou." },
        { status: 410 },
      );
    }

    return NextResponse.json({
      success: true,
      alreadyReviewed: false,
      order: {
        id: reviewToken.order_id,
        orderNumber: order?.order_number || null,
      },
      company: {
        id: reviewToken.company_id,
        name: company?.name || "Restaurante",
      },
      customer: {
        name: reviewToken.customer_name || "",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Não foi possível validar o link de avaliação.";

    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
