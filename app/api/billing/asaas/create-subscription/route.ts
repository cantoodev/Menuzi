import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import {
  asaasRequest,
  getAppUrl,
  getMenuziBillingPlan,
  type MenuziBillingPlan,
} from "@/lib/asaas";

type Company = {
  id: string;
  name: string | null;
  slug: string | null;
  whatsapp: string | null;
  subscription_status: string | null;
};

type AsaasPaymentLinkResponse = {
  id: string;
  name?: string;
  url?: string;
  paymentUrl?: string;
  checkoutUrl?: string;
  active?: boolean;
  externalReference?: string;
};

function requestWantsJson(request: Request) {
  const contentType = request.headers.get("content-type") || "";
  const accept = request.headers.get("accept") || "";

  return (
    contentType.includes("application/json") ||
    accept.includes("application/json")
  );
}

function jsonOrRedirect({
  wantsJson,
  url,
  status,
  body,
}: {
  wantsJson: boolean;
  url: string;
  status: number;
  body: Record<string, unknown>;
}) {
  if (wantsJson) {
    return NextResponse.json(body, { status });
  }

  return NextResponse.redirect(url, {
    status: 303,
  });
}

async function getRequestedPlan(request: Request) {
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    const body = await request.json().catch(() => null);
    return body?.plan as string | undefined;
  }

  const formData = await request.formData().catch(() => null);
  return formData?.get("plan")?.toString();
}

async function getCurrentCompany() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      user: null,
      company: null,
    };
  }

  const { data: profileData, error: profileError } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", user.id)
    .limit(1);

  if (profileError) {
    throw new Error(profileError.message);
  }

  const companyId = profileData?.[0]?.company_id;

  if (!companyId) {
    return {
      user,
      company: null,
    };
  }

  const { data: companyData, error: companyError } = await supabase
    .from("companies")
    .select("id, name, slug, whatsapp, subscription_status")
    .eq("id", companyId)
    .limit(1);

  if (companyError) {
    throw new Error(companyError.message);
  }

  return {
    user,
    company: (companyData?.[0] || null) as Company | null,
  };
}

async function saveBillingIntegration({
  companyId,
  planType,
  paymentLinkId,
  checkoutUrl,
}: {
  companyId: string;
  planType: MenuziBillingPlan;
  paymentLinkId: string;
  checkoutUrl: string;
}) {
  const supabase = await createClient();

  const { error } = await supabase.rpc("save_company_billing_checkout", {
    p_company_id: companyId,
    p_plan_type: planType,
    p_payment_link_id: paymentLinkId,
    p_checkout_url: checkoutUrl,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function POST(request: Request) {
  const wantsJson = requestWantsJson(request);
  const appUrl = getAppUrl();

  try {
    const requestedPlan = await getRequestedPlan(request);
    const plan = getMenuziBillingPlan(requestedPlan);

    if (!plan) {
      const redirectUrl = `${appUrl}/upgrade?billing=invalid_plan`;

      return jsonOrRedirect({
        wantsJson,
        url: redirectUrl,
        status: 400,
        body: {
          success: false,
          error: "Plano inválido.",
          redirectUrl,
        },
      });
    }

    const { user, company } = await getCurrentCompany();

    if (!user) {
      const redirectUrl = `${appUrl}/login?redirectTo=/upgrade`;

      return jsonOrRedirect({
        wantsJson,
        url: redirectUrl,
        status: 401,
        body: {
          success: false,
          error: "Usuário não autenticado.",
          redirectUrl,
        },
      });
    }

    if (!company) {
      const redirectUrl = `${appUrl}/upgrade?billing=company_not_found`;

      return jsonOrRedirect({
        wantsJson,
        url: redirectUrl,
        status: 404,
        body: {
          success: false,
          error: "Empresa não encontrada.",
          redirectUrl,
        },
      });
    }

    const externalReference = `menuzi:${company.id}:${plan.type}:${Date.now()}`;

    const response = await asaasRequest<AsaasPaymentLinkResponse>(
      "/paymentLinks",
      {
        method: "POST",
        body: {
          name: plan.name,
          description: `${plan.description} Loja: ${
            company.name || company.slug || company.id
          }`,
          value: plan.value,
          billingType: "UNDEFINED",
          chargeType: "DETACHED",
          dueDateLimitDays: 3,
          externalReference,
          notificationEnabled: true,
          isAddressRequired: false,
          callback: {
            successUrl: `${appUrl}/upgrade?billing=success&plan=${plan.type}`,
            cancelUrl: `${appUrl}/upgrade?billing=cancelled&plan=${plan.type}`,
            expiredUrl: `${appUrl}/upgrade?billing=expired&plan=${plan.type}`,
          },
        },
      }
    );

    console.log("ASAAS PAYMENT LINK RESPONSE", response);

    const checkoutUrl =
      response.paymentUrl || response.checkoutUrl || response.url;

    if (!response.id || !checkoutUrl) {
      throw new Error("O Asaas não retornou o link de checkout.");
    }

    await saveBillingIntegration({
      companyId: company.id,
      planType: plan.type,
      paymentLinkId: response.id,
      checkoutUrl,
    });

    if (wantsJson) {
      return NextResponse.json({
        success: true,
        checkoutUrl,
        paymentLinkId: response.id,
        externalReference,
        plan: plan.type,
      });
    }

    return NextResponse.redirect(checkoutUrl, {
      status: 303,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao iniciar assinatura.";

    const url = new URL(`${appUrl}/upgrade`);
    url.searchParams.set("billing", "error");
    url.searchParams.set("message", message.slice(0, 180));

    return jsonOrRedirect({
      wantsJson,
      url: url.toString(),
      status: 500,
      body: {
        success: false,
        error: message,
        redirectUrl: url.toString(),
      },
    });
  }
}