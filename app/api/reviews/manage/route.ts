import { NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type CompanyContext = {
  userId: string;
  companyId: string;
};

type ReviewStatus = "published" | "hidden";

type ReviewOrderRelation =
  | {
      order_number: number | null;
      total: number | null;
      order_type: string | null;
      created_at: string | null;
    }
  | {
      order_number: number | null;
      total: number | null;
      order_type: string | null;
      created_at: string | null;
    }[]
  | null;

type StoreReviewRow = {
  id: string;
  company_id: string;
  order_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  customer_display_name: string | null;
  rating: number;
  comment: string | null;
  status: ReviewStatus;
  hidden_reason: string | null;
  created_at: string;
  updated_at: string;
  orders: ReviewOrderRelation;
};

type PatchBody = {
  reviewId?: unknown;
  status?: unknown;
  hiddenReason?: unknown;
};

async function getCompanyContext(): Promise<CompanyContext | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profileData, error: profileError } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", user.id)
    .limit(1);

  if (profileError) {
    throw new Error(profileError.message);
  }

  const companyId = profileData?.[0]?.company_id;

  if (!companyId) return null;

  return {
    userId: user.id,
    companyId,
  };
}

function getSingleRelation<T>(value: T | T[] | null) {
  if (Array.isArray(value)) {
    return value[0] || null;
  }

  return value;
}

function getReviewStatus(value: unknown): ReviewStatus | null {
  if (value === "published" || value === "hidden") {
    return value;
  }

  return null;
}

function getCleanText(value: unknown, maxLength = 300) {
  if (typeof value !== "string") return null;

  const text = value.replace(/\s+/g, " ").trim();

  if (!text) return null;

  return text.slice(0, maxLength);
}

function maskPhone(value: string | null) {
  const digits = String(value || "").replace(/\D/g, "");

  if (digits.length < 4) return "";

  return `•••• ${digits.slice(-4)}`;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Não foi possível gerenciar avaliações.";
}

function mapReview(review: StoreReviewRow) {
  const order = getSingleRelation(review.orders);

  return {
    id: review.id,
    orderId: review.order_id,
    customerDisplayName:
      review.customer_display_name || review.customer_name || "Cliente verificado",
    customerPhoneMasked: maskPhone(review.customer_phone),
    rating: Number(review.rating || 0),
    comment: review.comment,
    status: review.status,
    hiddenReason: review.hidden_reason,
    createdAt: review.created_at,
    updatedAt: review.updated_at,
    order: {
      number: order?.order_number || null,
      total: Number(order?.total || 0),
      type: order?.order_type || null,
      createdAt: order?.created_at || null,
    },
  };
}

export async function GET() {
  try {
    const context = await getCompanyContext();

    if (!context) {
      return NextResponse.json(
        { error: "Usuário não autenticado." },
        { status: 401 },
      );
    }

    const supabaseAdmin = createAdminClient();

    const { data: reviewsData, error: reviewsError } = await supabaseAdmin
      .from("store_reviews")
      .select(
        `
        id,
        company_id,
        order_id,
        customer_name,
        customer_phone,
        customer_display_name,
        rating,
        comment,
        status,
        hidden_reason,
        created_at,
        updated_at,
        orders (
          order_number,
          total,
          order_type,
          created_at
        )
      `,
      )
      .eq("company_id", context.companyId)
      .order("created_at", { ascending: false })
      .limit(250)
      .returns<StoreReviewRow[]>();

    if (reviewsError) {
      return NextResponse.json(
        { error: reviewsError.message },
        { status: 400 },
      );
    }

    const reviews = reviewsData || [];
    const publishedReviews = reviews.filter((review) => {
      return review.status === "published";
    });
    const hiddenReviews = reviews.filter((review) => {
      return review.status === "hidden";
    });
    const average =
      publishedReviews.length > 0
        ? Number(
            (
              publishedReviews.reduce((sum, review) => {
                return sum + Number(review.rating || 0);
              }, 0) / publishedReviews.length
            ).toFixed(1),
          )
        : 0;

    return NextResponse.json({
      success: true,
      summary: {
        average,
        total: reviews.length,
        published: publishedReviews.length,
        hidden: hiddenReviews.length,
      },
      reviews: reviews.map(mapReview),
    });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const context = await getCompanyContext();

    if (!context) {
      return NextResponse.json(
        { error: "Usuário não autenticado." },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => null)) as PatchBody | null;

    if (!body) {
      return NextResponse.json(
        { error: "Dados inválidos." },
        { status: 400 },
      );
    }

    const reviewId = String(body.reviewId || "").trim();
    const status = getReviewStatus(body.status);

    if (!reviewId) {
      return NextResponse.json(
        { error: "Avaliação não informada." },
        { status: 400 },
      );
    }

    if (!status) {
      return NextResponse.json(
        { error: "Status de avaliação inválido." },
        { status: 400 },
      );
    }

    const supabaseAdmin = createAdminClient();

    const { data: currentReview, error: currentReviewError } =
      await supabaseAdmin
        .from("store_reviews")
        .select("id, company_id")
        .eq("id", reviewId)
        .eq("company_id", context.companyId)
        .maybeSingle();

    if (currentReviewError) {
      return NextResponse.json(
        { error: currentReviewError.message },
        { status: 400 },
      );
    }

    if (!currentReview) {
      return NextResponse.json(
        { error: "Avaliação não encontrada para esta empresa." },
        { status: 404 },
      );
    }

    const hiddenReason =
      status === "hidden" ? getCleanText(body.hiddenReason, 300) : null;

    const { data, error } = await supabaseAdmin
      .from("store_reviews")
      .update({
        status,
        hidden_reason: hiddenReason,
      })
      .eq("id", reviewId)
      .eq("company_id", context.companyId)
      .select(
        `
        id,
        company_id,
        order_id,
        customer_name,
        customer_phone,
        customer_display_name,
        rating,
        comment,
        status,
        hidden_reason,
        created_at,
        updated_at,
        orders (
          order_number,
          total,
          order_type,
          created_at
        )
      `,
      )
      .single<StoreReviewRow>();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      review: mapReview(data),
    });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 },
    );
  }
}
