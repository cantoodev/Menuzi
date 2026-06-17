"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LockKeyhole,
  Wallet,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

type CompanyCashConfig = {
  id: string;
  closing_time: string | null;
};

type CashRegister = {
  id: string;
  company_id: string;
  status: string;
  opened_at: string;
  opening_amount: number | null;
};

type CashRegisterAlertState =
  | "loading"
  | "no_company"
  | "no_open_cash"
  | "previous_day_open"
  | "closing_time_passed"
  | "open_ok"
  | "error";

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatTime(value: string | null | undefined) {
  if (!value) return null;

  return value.slice(0, 5);
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";

  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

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

function hasPassedClosingTime(closingTime: string | null | undefined) {
  if (!closingTime) return false;

  const [hourValue, minuteValue] = closingTime.split(":");

  const closingHour = Number(hourValue);
  const closingMinute = Number(minuteValue);

  if (
    Number.isNaN(closingHour) ||
    Number.isNaN(closingMinute) ||
    closingHour < 0 ||
    closingHour > 23 ||
    closingMinute < 0 ||
    closingMinute > 59
  ) {
    return false;
  }

  const now = new Date();
  const closingDate = new Date();

  closingDate.setHours(closingHour, closingMinute, 0, 0);

  return now.getTime() >= closingDate.getTime();
}

function getAlertState({
  company,
  openCashRegister,
}: {
  company: CompanyCashConfig | null;
  openCashRegister: CashRegister | null;
}): CashRegisterAlertState {
  if (!company) return "no_company";

  if (!openCashRegister) return "no_open_cash";

  if (isPreviousLocalDay(openCashRegister.opened_at)) {
    return "previous_day_open";
  }

  if (hasPassedClosingTime(company.closing_time)) {
    return "closing_time_passed";
  }

  return "open_ok";
}

export function CashRegisterAlert() {
  const supabase = useMemo(() => createClient(), []);

  const [alertState, setAlertState] =
    useState<CashRegisterAlertState>("loading");
  const [company, setCompany] = useState<CompanyCashConfig | null>(null);
  const [openCashRegister, setOpenCashRegister] =
    useState<CashRegister | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  const loadCashRegisterStatus = useCallback(async () => {
    setAlertState("loading");
    setErrorMessage("");

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setAlertState("error");
      setErrorMessage("Usuário não autenticado.");
      return;
    }

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (profileError) {
      setAlertState("error");
      setErrorMessage(profileError.message);
      return;
    }

    const companyId = profileData?.[0]?.company_id;

    if (!companyId) {
      setAlertState("no_company");
      return;
    }

    const { data: companyData, error: companyError } = await supabase
      .from("companies")
      .select("id, closing_time")
      .eq("id", companyId)
      .limit(1);

    if (companyError) {
      setAlertState("error");
      setErrorMessage(companyError.message);
      return;
    }

    const currentCompany = (companyData?.[0] || null) as
      | CompanyCashConfig
      | null;

    setCompany(currentCompany);

    if (!currentCompany) {
      setAlertState("no_company");
      return;
    }

    const { data: cashRegisterData, error: cashRegisterError } = await supabase
      .from("cash_registers")
      .select("id, company_id, status, opened_at, opening_amount")
      .eq("company_id", currentCompany.id)
      .eq("status", "open")
      .order("opened_at", { ascending: false })
      .limit(1);

    if (cashRegisterError) {
      setAlertState("error");
      setErrorMessage(cashRegisterError.message);
      return;
    }

    const currentOpenCashRegister = (cashRegisterData?.[0] || null) as
      | CashRegister
      | null;

    setOpenCashRegister(currentOpenCashRegister);

    setAlertState(
      getAlertState({
        company: currentCompany,
        openCashRegister: currentOpenCashRegister,
      })
    );
  }, [supabase]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadCashRegisterStatus();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadCashRegisterStatus]);

  if (alertState === "loading") {
    return (
      <div className="mb-6 rounded-3xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800">
            <Wallet className="h-5 w-5 text-neutral-500 dark:text-neutral-400" />
          </div>

          <div>
            <p className="font-semibold text-neutral-950 dark:text-neutral-50">
              Verificando caixa
            </p>

            <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
              Conferindo se existe um caixa aberto para a operação de hoje.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (alertState === "error") {
    return (
      <div className="mb-6 rounded-3xl border border-red-200 bg-red-50 p-5 text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/70 dark:bg-neutral-950/40">
            <AlertTriangle className="h-5 w-5" />
          </div>

          <div>
            <p className="font-semibold">Não foi possível verificar o caixa</p>

            <p className="mt-1 text-sm leading-6 opacity-90">
              {errorMessage ||
                "Ocorreu um erro ao consultar o status do caixa."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (alertState === "no_company") {
    return (
      <div className="mb-6 rounded-3xl border border-orange-200 bg-orange-50 p-5 text-orange-800 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-300">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/70 dark:bg-neutral-950/40">
            <AlertTriangle className="h-5 w-5" />
          </div>

          <div>
            <p className="font-semibold">Empresa não encontrada</p>

            <p className="mt-1 text-sm leading-6 opacity-90">
              Não foi possível localizar a empresa vinculada ao usuário atual.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (alertState === "no_open_cash") {
    return (
      <div className="mb-6 rounded-3xl border border-orange-200 bg-orange-50 p-5 text-orange-800 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-300">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/70 dark:bg-neutral-950/40">
              <LockKeyhole className="h-5 w-5" />
            </div>

            <div>
              <p className="font-semibold">Abertura de caixa necessária</p>

              <p className="mt-1 text-sm leading-6 opacity-90">
                Para iniciar a operação de hoje com vendas, comandas e
                pagamentos, abra o caixa informando o valor inicial.
              </p>
            </div>
          </div>

          <Link
            href="/caixa"
            className="inline-flex h-10 w-fit items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            Abrir caixa
          </Link>
        </div>
      </div>
    );
  }

  if (alertState === "previous_day_open") {
    return (
      <div className="mb-6 rounded-3xl border border-red-200 bg-red-50 p-5 text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/70 dark:bg-neutral-950/40">
              <AlertTriangle className="h-5 w-5" />
            </div>

            <div>
              <p className="font-semibold">
                Existe um caixa anterior ainda aberto
              </p>

              <p className="mt-1 text-sm leading-6 opacity-90">
                O caixa aberto em {formatDateTime(openCashRegister?.opened_at)}{" "}
                ainda não foi fechado. Feche esse caixa antes de iniciar uma
                nova operação.
              </p>

              <p className="mt-2 text-xs font-semibold opacity-90">
                Valor inicial: {formatMoney(openCashRegister?.opening_amount)}
              </p>
            </div>
          </div>

          <Link
            href="/caixa"
            className="inline-flex h-10 w-fit items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
          >
            Fechar caixa
          </Link>
        </div>
      </div>
    );
  }

  if (alertState === "closing_time_passed") {
    return (
      <div className="mb-6 rounded-3xl border border-blue-200 bg-blue-50 p-5 text-blue-800 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-300">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/70 dark:bg-neutral-950/40">
              <Clock className="h-5 w-5" />
            </div>

            <div>
              <p className="font-semibold">Horário de fechamento atingido</p>

              <p className="mt-1 text-sm leading-6 opacity-90">
                Sua loja está configurada para fechar às{" "}
                {formatTime(company?.closing_time) || "--:--"}. Feche o caixa
                para conferir vendas, pagamentos e movimentações do dia.
              </p>

              <p className="mt-2 text-xs font-semibold opacity-90">
                Caixa aberto desde {formatDateTime(openCashRegister?.opened_at)}
                . Valor inicial:{" "}
                {formatMoney(openCashRegister?.opening_amount)}
              </p>
            </div>
          </div>

          <Link
            href="/caixa"
            className="inline-flex h-10 w-fit items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            Fechar caixa
          </Link>
        </div>
      </div>
    );
  }

  if (alertState === "open_ok") {
    return (
      <div className="mb-6 rounded-3xl border border-green-200 bg-green-50 p-5 text-green-800 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-300">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/70 dark:bg-neutral-950/40">
              <CheckCircle2 className="h-5 w-5" />
            </div>

            <div>
              <p className="font-semibold">Caixa aberto para a operação</p>

              <p className="mt-1 text-sm leading-6 opacity-90">
                O caixa está aberto desde{" "}
                {formatDateTime(openCashRegister?.opened_at)}.
              </p>

              <p className="mt-2 text-xs font-semibold opacity-90">
                Valor inicial: {formatMoney(openCashRegister?.opening_amount)}
              </p>
            </div>
          </div>

          <Link
            href="/caixa"
            className="inline-flex h-10 w-fit items-center justify-center rounded-xl border border-green-200 bg-white px-4 text-sm font-semibold text-green-700 transition hover:bg-green-100 dark:border-green-500/20 dark:bg-neutral-950 dark:text-green-300 dark:hover:bg-green-500/10"
          >
            Ver caixa
          </Link>
        </div>
      </div>
    );
  }

  return null;
}