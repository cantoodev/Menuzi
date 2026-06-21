import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getEvolutionConnectionState,
  getEvolutionStateLabel,
  isWhatsAppIntegrationEnabled,
  mapEvolutionStateToMenuziStatus,
} from "@/lib/evolution";

type CompanyContext = {
  userId: string;
  companyId: string;
};

type SaveInstanceBody = {
  instanceName?: unknown;
  phone?: unknown;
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

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Erro ao salvar instância do WhatsApp.";
}

function isValidInstanceName(value: string) {
  return /^[a-zA-Z0-9_-]+$/.test(value);
}

export async function POST(request: Request) {
  try {
    if (!isWhatsAppIntegrationEnabled()) {
      return NextResponse.json(
        { error: "Integração WhatsApp desativada." },
        { status: 403 },
      );
    }

    const context = await getCompanyContext();

    if (!context) {
      return NextResponse.json(
        { error: "Usuário não autenticado." },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => null)) as
      | SaveInstanceBody
      | null;

    const instanceName = String(body?.instanceName || "").trim();
    const phone = String(body?.phone || "").replace(/\D/g, "");

    if (!instanceName) {
      return NextResponse.json(
        { error: "Informe o nome da instância." },
        { status: 400 },
      );
    }

    if (!isValidInstanceName(instanceName)) {
      return NextResponse.json(
        {
          error:
            "O nome da instância deve conter apenas letras, números, hífen ou underline.",
        },
        { status: 400 },
      );
    }

    const evolutionState = await getEvolutionConnectionState(instanceName);
    const providerState = getEvolutionStateLabel(evolutionState);
    const status = mapEvolutionStateToMenuziStatus(providerState);

    const supabaseAdmin = createAdminClient();

    const { data, error } = await supabaseAdmin
      .from("whatsapp_instances")
      .upsert(
        {
          company_id: context.companyId,
          created_by: context.userId,
          instance_name: instanceName,
          phone: phone || null,
          status,
          connected_at: status === "connected" ? new Date().toISOString() : null,
          disconnected_at:
            status === "disconnected" ? new Date().toISOString() : null,
          last_error: status === "error" ? providerState : null,
        },
        {
          onConflict: "company_id",
        },
      )
      .select(
        "id, company_id, instance_name, phone, status, connected_at, disconnected_at, last_error",
      )
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await supabaseAdmin
      .from("whatsapp_automation_settings")
      .upsert(
        {
          company_id: context.companyId,
        },
        {
          onConflict: "company_id",
        },
      );

    return NextResponse.json({
      success: true,
      instance: data,
      provider_state: providerState,
      provider_response: evolutionState,
    });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 },
    );
  }
}