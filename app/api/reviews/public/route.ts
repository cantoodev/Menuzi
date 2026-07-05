import { NextResponse } from "next/server";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";

type CompanyRow = {
  id: string;
  name: string | null;
};

type ReviewRow = {
  id: string;
  rating: number;
  comment: string | null;
  customer_display_name: string | null;
  created_at: string;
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

function getPublicComment(comment: string | null) {
  const formattedComment = String(comment || "").trim();

  if (!formattedComment) {
    return null;
  }

  return formattedComment.slice(0, 180);
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = String(searchParams.get("slug") || "").trim();

    if (!slug) {
      return NextResponse.json(
        { success: false, error: "Loja não informada." },
        { status: 400 },
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    const { data: company, error: companyError } = await supabaseAdmin
      .from("companies")
      .select("id, name")
      .eq("slug", slug)
      .maybeSingle<CompanyRow>();

    if (companyError || !company) {
      return NextResponse.json(
        { success: false, error: "Loja não encontrada." },
        { status: 404 },
      );
    }

    const { data: reviews, error: reviewsError } = await supabaseAdmin
      .from("store_reviews")
      .select("id, rating, comment, customer_display_name, created_at")
      .eq("company_id", company.id)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(12)
      .returns<ReviewRow[]>();

    if (reviewsError) {
      return NextResponse.json(
        { success: false, error: reviewsError.message },
        { status: 500 },
      );
    }

    const { data: allRatings, error: ratingsError } = await supabaseAdmin
      .from("store_reviews")
      .select("rating")
      .eq("company_id", company.id)
      .eq("status", "published")
      .returns<{ rating: number }[]>();

    if (ratingsError) {
      return NextResponse.json(
        { success: false, error: ratingsError.message },
        { status: 500 },
      );
    }

    const total = allRatings?.length || 0;
    const average =
      total > 0
        ? Number(
            (
              allRatings.reduce((sum, item) => sum + Number(item.rating || 0), 0) /
              total
            ).toFixed(1),
          )
        : 0;

    return NextResponse.json({
      success: true,
      company: {
        id: company.id,
        name: company.name,
      },
      summary: {
        average,
        total,
      },
      reviews: (reviews || []).map((review) => ({
        id: review.id,
        rating: review.rating,
        comment: getPublicComment(review.comment),
        customerDisplayName:
          review.customer_display_name || "Cliente verificado",
        createdAt: review.created_at,
      })),
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Não foi possível carregar as avaliações.";

    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
