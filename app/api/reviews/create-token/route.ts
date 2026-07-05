import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";

type CreateReviewTokenBody = {
  orderId?: string;
};

type OrderRow = {
  id: string;
  company_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  status: string | null;
  payment_status: string | null;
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

function createReviewToken() {
  return randomBytes(32).toString("hex");
}

function isFinishedOrder(order: OrderRow) {
  return ["delivered", "finished", "closed"].includes(String(order.status || ""));
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CreateReviewTokenBody;
    const orderId = String(body.orderId || "").trim();

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: "Pedido não informado." },
        { status: 400 },
      );
    }

    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        { success: false, error: "Sessão inválida." },
        { status: 401 },
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile?.company_id) {
      return NextResponse.json(
        { success: false, error: "Perfil não encontrado." },
        { status: 403 },
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .select("id, company_id, customer_name, customer_phone, status, payment_status")
      .eq("id", orderId)
      .maybeSingle<OrderRow>();

    if (orderError || !order) {
      return NextResponse.json(
        { success: false, error: "Pedido não encontrado." },
        { status: 404 },
      );
    }

    if (order.company_id !== profile.company_id) {
      return NextResponse.json(
        { success: false, error: "Pedido não pertence à sua empresa." },
        { status: 403 },
      );
    }

    if (!isFinishedOrder(order)) {
      return NextResponse.json(
        {
          success: false,
          error: "A avaliação só pode ser gerada para pedidos finalizados.",
        },
        { status: 400 },
      );
    }

    const { data: existingReview, error: existingReviewError } =
      await supabaseAdmin
        .from("store_reviews")
        .select("id")
        .eq("order_id", order.id)
        .maybeSingle();

    if (existingReviewError) {
      return NextResponse.json(
        { success: false, error: existingReviewError.message },
        { status: 500 },
      );
    }

    if (existingReview) {
      return NextResponse.json(
        { success: false, error: "Esse pedido já foi avaliado." },
        { status: 409 },
      );
    }

    const { data: existingToken, error: existingTokenError } =
      await supabaseAdmin
        .from("store_review_tokens")
        .select("status")
        .eq("order_id", order.id)
        .maybeSingle();

    if (existingTokenError) {
      return NextResponse.json(
        { success: false, error: existingTokenError.message },
        { status: 500 },
      );
    }

    if (existingToken?.status === "active") {
      return NextResponse.json(
        {
          success: false,
          error:
            "Já existe um link de avaliação ativo para esse pedido. Gere um novo apenas se necessário.",
        },
        { status: 409 },
      );
    }

    const token = createReviewToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    const { error: tokenError } = await supabaseAdmin
      .from("store_review_tokens")
      .upsert(
        {
          company_id: order.company_id,
          order_id: order.id,
          customer_name: order.customer_name,
          customer_phone: order.customer_phone,
          token_hash: tokenHash,
          status: "active",
          expires_at: expiresAt.toISOString(),
          used_at: null,
        },
        {
          onConflict: "order_id",
        },
      );

    if (tokenError) {
      return NextResponse.json(
        { success: false, error: tokenError.message },
        { status: 500 },
      );
    }

    const origin = new URL(request.url).origin;
    const reviewUrl = `${origin}/avaliar/${token}`;

    return NextResponse.json({
      success: true,
      token,
      reviewUrl,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Não foi possível gerar o link de avaliação.";

    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
