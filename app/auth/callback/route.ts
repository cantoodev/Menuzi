import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

function getRedirectUrl(request: Request, path: string) {
  const requestUrl = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const isLocal = process.env.NODE_ENV === "development";

  if (isLocal) {
    return `${requestUrl.origin}${path}`;
  }

  if (forwardedHost) {
    return `${forwardedProto || "https"}://${forwardedHost}${path}`;
  }

  return `${requestUrl.origin}${path}`;
}

function sanitizeNextPath(value: string | null) {
  if (!value) return "/dashboard";

  if (!value.startsWith("/")) {
    return "/dashboard";
  }

  if (value.startsWith("//")) {
    return "/dashboard";
  }

  return value;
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

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = sanitizeNextPath(requestUrl.searchParams.get("next"));

  if (!code) {
    return NextResponse.redirect(getRedirectUrl(request, "/login"));
  }

  const supabase = await createClient();

  const { error: codeError } = await supabase.auth.exchangeCodeForSession(code);

  if (codeError) {
    return NextResponse.redirect(
      getRedirectUrl(request, "/login?error=auth_callback")
    );
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.redirect(getRedirectUrl(request, "/login"));
  }

  const { data: profileData, error: profileError } = await supabase
    .from("profiles")
    .select("id, company_id, role")
    .eq("id", user.id)
    .limit(1);

  if (profileError) {
    return NextResponse.redirect(
      getRedirectUrl(request, "/login?error=profile")
    );
  }

  const profile = profileData?.[0] || null;

  if (!profile) {
    const { error: createProfileError } = await supabase.from("profiles").insert({
      id: user.id,
      name: getUserDisplayName(user),
      email: user.email || "",
      role: "owner",
      company_id: null,
    });

    if (createProfileError) {
      return NextResponse.redirect(
        getRedirectUrl(request, "/login?error=create_profile")
      );
    }

    return NextResponse.redirect(getRedirectUrl(request, "/onboarding"));
  }

  if (!profile.company_id) {
    return NextResponse.redirect(getRedirectUrl(request, "/onboarding"));
  }

  const { data: companyData } = await supabase
    .from("companies")
    .select("id, onboarding_completed")
    .eq("id", profile.company_id)
    .limit(1);

  const company = companyData?.[0] || null;

  if (!company?.onboarding_completed && profile.role !== "admin") {
    return NextResponse.redirect(getRedirectUrl(request, "/onboarding"));
  }

  return NextResponse.redirect(getRedirectUrl(request, next));
}