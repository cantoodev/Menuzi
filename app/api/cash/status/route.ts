import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

type CashOperationStatus =
  | "closed"
  | "open"
  | "previous_day"
  | "closing_time_passed";

type CompanyConfig = {
  id: string;
  opening_time: string | null;
  closing_time: string | null;
};

type CashRegister = {
  id: string;
  status: string;
  opening_balance: number;
  opened_at: string;
};

export const dynamic = "force-dynamic";

function getLocalDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function isPreviousLocalDay(value: string) {
  const openedDate = new Date(value);
  const now = new Date();

  return getLocalDateKey(openedDate) !== getLocalDateKey(now);
}

function getTimeMinutes(value: string | null | undefined) {
  if (!value) return null;

  const [hourValue, minuteValue] = value.split(":");

  const hour = Number(hourValue);
  const minute = Number(minuteValue);

  if (
    Number.isNaN(hour) ||
    Number.isNaN(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  return hour * 60 + minute;
}

function hasPassedClosingTime({
  openingTime,
  closingTime,
}: {
  openingTime: string | null | undefined;
  closingTime: string | null | undefined;
}) {
  const closingMinutes = getTimeMinutes(closingTime);

  if (closingMinutes === null) return false;

  const openingMinutes = getTimeMinutes(openingTime);

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  if (openingMinutes === null) {
    return currentMinutes >= closingMinutes;
  }

  const closesNextDay = closingMinutes <= openingMinutes;

  if (!closesNextDay) {
    return currentMinutes >= closingMinutes;
  }

  if (currentMinutes >= openingMinutes) {
    return false;
  }

  return currentMinutes >= closingMinutes;
}

function getCashOperationStatus({
  company,
  cashRegister,
}: {
  company: CompanyConfig | null;
  cashRegister: CashRegister | null;
}): CashOperationStatus {
  if (!cashRegister) return "closed";

  if (isPreviousLocalDay(cashRegister.opened_at)) {
    return "previous_day";
  }

  if (
    hasPassedClosingTime({
      openingTime: company?.opening_time,
      closingTime: company?.closing_time,
    })
  ) {
    return "closing_time_passed";
  }

  return "open";
}

function getStatusResponse(status: CashOperationStatus) {
  if (status === "closed") {
    return {
      label: "Caixa fechado",
      description: "Abra o caixa para iniciar a operação.",
      actionLabel: "Abrir caixa",
      actionHref: "/financeiro",
      tone: "orange",
    };
  }

  if (status === "previous_day") {
    return {
      label: "Caixa anterior aberto",
      description: "Feche o caixa pendente antes de iniciar uma nova operação.",
      actionLabel: "Fechar caixa",
      actionHref: "/financeiro",
      tone: "red",
    };
  }

  if (status === "closing_time_passed") {
    return {
      label: "Fechamento recomendado",
      description: "O horário de fechamento configurado já passou.",
      actionLabel: "Fechar caixa",
      actionHref: "/financeiro",
      tone: "blue",
    };
  }

  return {
    label: "Caixa aberto",
    description: "Operação financeira ativa.",
    actionLabel: "Ver caixa",
    actionHref: "/financeiro",
    tone: "green",
  };
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Erro ao carregar status do caixa.";
}

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Usuário não autenticado." },
        { status: 401 },
      );
    }

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (profileError) {
      return NextResponse.json(
        { error: profileError.message },
        { status: 400 },
      );
    }

    const companyId = profileData?.[0]?.company_id;

    if (!companyId) {
      return NextResponse.json(
        { error: "Empresa não encontrada." },
        { status: 404 },
      );
    }

    const { data: companyData, error: companyError } = await supabase
      .from("companies")
      .select("id, opening_time, closing_time")
      .eq("id", companyId)
      .limit(1);

    if (companyError) {
      return NextResponse.json(
        { error: companyError.message },
        { status: 400 },
      );
    }

    const company = (companyData?.[0] || null) as CompanyConfig | null;

    if (!company) {
      return NextResponse.json(
        { error: "Empresa não encontrada." },
        { status: 404 },
      );
    }

    const { data: cashRegisterData, error: cashRegisterError } = await supabase
      .from("cash_registers")
      .select("id, status, opening_balance, opened_at")
      .eq("company_id", company.id)
      .eq("status", "open")
      .order("opened_at", { ascending: false })
      .limit(1);

    if (cashRegisterError) {
      return NextResponse.json(
        { error: cashRegisterError.message },
        { status: 400 },
      );
    }

    const cashRegister = (cashRegisterData?.[0] ||
      null) as CashRegister | null;

    const status = getCashOperationStatus({
      company,
      cashRegister,
    });

    const statusContent = getStatusResponse(status);

    return NextResponse.json({
      success: true,
      company_id: company.id,
      status,
      ...statusContent,
      cash_register: cashRegister
        ? {
            id: cashRegister.id,
            status: cashRegister.status,
            opening_balance: cashRegister.opening_balance,
            opened_at: cashRegister.opened_at,
          }
        : null,
      opening_time: company.opening_time,
      closing_time: company.closing_time,
    });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 },
    );
  }
}