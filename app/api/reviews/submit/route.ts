import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";

type SubmitReviewBody = {
  token?: string;
  rating?: number;
  comment?: string;
};

type ReviewTokenRow = {
  id: string;
  company_id: string;
  order_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  status: string;
  expires_at: string | null;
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

function isExpired(expiresAt: string | null) {
  if (!expiresAt) return false;

  return new Date(expiresAt).getTime() < Date.now();
}

function getCustomerDisplayName(name: string | null) {
  const formattedName = String(name || "").trim();

  if (!formattedName) {
    return "Cliente verificado";
  }

  const parts = formattedName.split(/\s+/).filter(Boolean);
  const firstName = parts[0] || "Cliente";

  if (parts.length <= 1) {
    return firstName;
  }

  const lastInitial = parts[parts.length - 1]?.charAt(0).toUpperCase();

  return lastInitial ? `${firstName} ${lastInitial}.` : firstName;
}

function sanitizeComment(value: string | undefined) {
  const comment = String(value || "")
    .replace(/\s+/g, " ")
    .trim();

  if (!comment) {
    return null;
  }

  return comment.slice(0, 500);
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SubmitReviewBody;
    const token = String(body.token || "").trim();
    const rating = Number(body.rating || 0);
    const comment = sanitizeComment(body.comment);

    if (!token || token.length < 32) {
      return NextResponse.json(
        { success: false, error: "Link de avaliação inválido." },
        { status: 400 },
      );
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { success: false, error: "Selecione uma nota de 1 a 5." },
        { status: 400 },
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const tokenHash = hashToken(token);

    const { data: reviewToken, error: tokenError } = await supabaseAdmin
      .from("store_review_tokens")
      .select(
        "id, company_id, order_id, customer_name, customer_phone, status, expires_at",
      )
      .eq("token_hash", tokenHash)
      .maybeSingle<ReviewTokenRow>();

    if (tokenError || !reviewToken) {
      return NextResponse.json(
        { success: false, error: "Link de avaliação não encontrado." },
        { status: 404 },
      );
    }

    const { data: existingReview, error: existingReviewError } =
      await supabaseAdmin
        .from("store_reviews")
        .select("id")
        .eq("order_id", reviewToken.order_id)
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

    if (reviewToken.status !== "active") {
      return NextResponse.json(
        { success: false, error: "Esse link de avaliação não está mais ativo." },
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

    const { error: reviewError } = await supabaseAdmin
      .from("store_reviews")
      .insert({
        company_id: reviewToken.company_id,
        order_id: reviewToken.order_id,
        customer_name: reviewToken.customer_name,
        customer_phone: reviewToken.customer_phone,
        customer_display_name: getCustomerDisplayName(reviewToken.customer_name),
        rating,
        comment,
        status: "published",
      });

    if (reviewError) {
      return NextResponse.json(
        { success: false, error: reviewError.message },
        { status: 500 },
      );
    }

    const { error: updateTokenError } = await supabaseAdmin
      .from("store_review_tokens")
      .update({
        status: "used",
        used_at: new Date().toISOString(),
      })
      .eq("id", reviewToken.id);

    if (updateTokenError) {
      return NextResponse.json(
        { success: false, error: updateTokenError.message },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Avaliação enviada com sucesso.",
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Não foi possível enviar a avaliação.";

    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
