import { NextResponse } from "next/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";

function normalizeSlug(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function generateSlug(value: string) {
  const baseSlug = normalizeSlug(value || "minha-loja");
  const randomSuffix = Math.random().toString(36).slice(2, 7);

  return `${baseSlug || "minha-loja"}-${randomSuffix}`;
}

function getUserDisplayName(user: {
  email?: string;
  user_metadata?: {
    name?: string;
    full_name?: string;
    preferred_username?: string;
  };
}) {
  return (
    user.user_metadata?.name ||
    user.user_metadata?.full_name ||
    user.user_metadata?.preferred_username ||
    user.email?.split("@")[0] ||
    "Usuário"
  );
}

function getSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Variáveis do Supabase Admin não configuradas.");
  }

  return createAdminClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function POST() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        { error: "Usuário não autenticado." },
        { status: 401 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    const { data: profileData, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("id, company_id")
      .eq("id", user.id)
      .limit(1);

    if (profileError) {
      return NextResponse.json(
        { error: profileError.message },
        { status: 400 }
      );
    }

    const existingProfile = profileData?.[0] || null;

    if (existingProfile?.company_id) {
      return NextResponse.json({
        success: true,
        companyId: existingProfile.company_id,
      });
    }

    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 10);

    const { data: companyData, error: companyError } = await supabaseAdmin
      .from("companies")
      .insert({
        name: "Minha Loja",
        slug: generateSlug("minha-loja"),
        brand_color: "#f97316",
        menu_theme: "light",
        menu_layout: "list",
        plan_type: "basic",
        subscription_status: "trialing",
        trial_starts_at: new Date().toISOString(),
        trial_ends_at: trialEndsAt.toISOString(),
        onboarding_completed: false,
        onboarding_step: 1,
      })
      .select("id")
      .single();

    if (companyError) {
      return NextResponse.json(
        { error: companyError.message },
        { status: 400 }
      );
    }

    const displayName = getUserDisplayName({
      email: user.email || "",
      user_metadata: user.user_metadata,
    });

    const profilePayload = {
      id: user.id,
      company_id: companyData.id,
      name: displayName,
      role: "owner",
    };

    let saveProfileError = null;

    if (existingProfile?.id) {
      const { error } = await supabaseAdmin
        .from("profiles")
        .update({
          company_id: companyData.id,
          name: displayName,
          role: "owner",
        })
        .eq("id", user.id);

      saveProfileError = error;
    } else {
      const { error } = await supabaseAdmin
        .from("profiles")
        .insert(profilePayload);

      saveProfileError = error;
    }

    if (saveProfileError) {
      await supabaseAdmin.from("companies").delete().eq("id", companyData.id);

      return NextResponse.json(
        { error: saveProfileError.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      companyId: companyData.id,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Não foi possível criar a empresa inicial.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}