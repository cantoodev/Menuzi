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
};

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
      supabase,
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
      supabase,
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
    supabase,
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

  const { data: existingData, error: existingError } = await supabase
    .from("company_billing_integrations")
    .select("id")
    .eq("company_id", companyId)
    .eq("provider", "asaas")
    .limit(1);

  if (existingError) {
    throw new Error(existingError.message);
  }

  const existingIntegration = existingData?.[0];

  if (existingIntegration) {
    const { error } = await supabase
      .from("company_billing_integrations")
      .update({
        plan_type: planType,
        status: "checkout_created",
        asaas_payment_link_id: paymentLinkId,
        checkout_url: checkoutUrl,
        last_event_type: "CHECKOUT_CREATED",
        last_event_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingIntegration.id);

    if (error) {
      throw new Error(error.message);
    }

    return;
  }

  const { error } = await supabase.from("company_billing_integrations").insert({
    company_id: companyId,
    provider: "asaas",
    plan_type: planType,
    status: "checkout_created",
    asaas_payment_link_id: paymentLinkId,
    checkout_url: checkoutUrl,
    last_event_type: "CHECKOUT_CREATED",
    last_event_at: new Date().toISOString(),
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function POST(request: Request) {
  try {
    const requestedPlan = await getRequestedPlan(request);
    const plan = getMenuziBillingPlan(requestedPlan);

    if (!plan) {
      return NextResponse.redirect(`${getAppUrl()}/upgrade?billing=invalid_plan`);
    }

    const { user, company } = await getCurrentCompany();

    if (!user) {
      return NextResponse.redirect(`${getAppUrl()}/login?redirectTo=/upgrade`);
    }

    if (!company) {
      return NextResponse.redirect(`${getAppUrl()}/upgrade?billing=company_not_found`);
    }

    const externalReference = `menuzi:${company.id}:${plan.type}:${Date.now()}`;
    const appUrl = getAppUrl();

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
        chargeType: "RECURRENT",
        subscriptionCycle: "MONTHLY",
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

    const checkoutUrl = response.url || response.paymentUrl || response.checkoutUrl;

    if (!response.id || !checkoutUrl) {
      throw new Error("O Asaas não retornou o link de checkout.");
    }

    await saveBillingIntegration({
      companyId: company.id,
      planType: plan.type,
      paymentLinkId: response.id,
      checkoutUrl,
    });

    return NextResponse.redirect(checkoutUrl);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao iniciar assinatura.";
    const url = new URL(`${getAppUrl()}/upgrade`);
    url.searchParams.set("billing", "error");
    url.searchParams.set("message", message.slice(0, 180));

    return NextResponse.redirect(url.toString());
  }
}
