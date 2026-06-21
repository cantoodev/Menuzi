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

type WhatsAppInstanceRow = {
  id: string;
  instance_name: string;
  status: string;
  last_qr_code: string | null;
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
    : "Erro ao verificar status do WhatsApp.";
}

export async function GET() {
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

    const supabaseAdmin = createAdminClient();

    const { data: instanceData, error: instanceError } = await supabaseAdmin
      .from("whatsapp_instances")
      .select("id, instance_name, status, last_qr_code")
      .eq("company_id", context.companyId)
      .limit(1);

    if (instanceError) {
      return NextResponse.json(
        { error: instanceError.message },
        { status: 400 },
      );
    }

    const instance = (instanceData?.[0] ||
      null) as WhatsAppInstanceRow | null;

    if (!instance) {
      return NextResponse.json(
        { error: "Nenhuma instância WhatsApp vinculada a esta empresa." },
        { status: 404 },
      );
    }

    const evolutionState = await getEvolutionConnectionState(
      instance.instance_name,
    );

    const providerState = getEvolutionStateLabel(evolutionState);
    const status = mapEvolutionStateToMenuziStatus(providerState);

    const updatePayload = {
      status,
      connected_at: status === "connected" ? new Date().toISOString() : null,
      disconnected_at:
        status === "disconnected" ? new Date().toISOString() : null,
      last_qr_code: status === "connected" ? null : instance.last_qr_code,
      last_error: status === "error" ? providerState : null,
    };

    const { data: updatedInstance } = await supabaseAdmin
      .from("whatsapp_instances")
      .update(updatePayload)
      .eq("id", instance.id)
      .select(
        "id, company_id, instance_name, phone, status, last_qr_code, connected_at, disconnected_at, last_error, created_at, updated_at",
      )
      .single();

    return NextResponse.json({
      success: true,
      instance: updatedInstance,
      instance_name: instance.instance_name,
      status,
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