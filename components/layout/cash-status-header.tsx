"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LockKeyhole,
  Wallet,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type CashStatus =
  | "closed"
  | "open"
  | "previous_day"
  | "closing_time_passed";

type CashStatusTone = "green" | "orange" | "red" | "blue";

type CashStatusResponse = {
  success: boolean;
  status: CashStatus;
  label: string;
  description: string;
  actionLabel: string;
  actionHref: string;
  tone: CashStatusTone;
  opening_time: string | null;
  closing_time: string | null;
  cash_register: {
    id: string;
    status: string;
    opening_balance: number;
    opened_at: string;
  } | null;
};

function formatTime(value: string | null | undefined) {
  if (!value) return "Não configurado";

  return value.slice(0, 5);
}

function CashStatusIcon({ status }: { status: CashStatus }) {
  if (status === "open") {
    return <CheckCircle2 className="h-4 w-4" />;
  }

  if (status === "previous_day") {
    return <AlertTriangle className="h-4 w-4" />;
  }

  if (status === "closing_time_passed") {
    return <Clock className="h-4 w-4" />;
  }

  return <LockKeyhole className="h-4 w-4" />;
}

function getStatusClass(tone: CashStatusTone) {
  const classes: Record<CashStatusTone, string> = {
    green:
      "border-green-200 bg-green-50 text-green-700 hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20",
    orange:
      "border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20",
    red: "border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20",
    blue: "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400 dark:hover:bg-blue-500/20",
  };

  return classes[tone];
}

function getIconBoxClass(tone: CashStatusTone) {
  const classes: Record<CashStatusTone, string> = {
    green:
      "bg-green-50 text-green-600 dark:bg-green-500/10 dark:text-green-400",
    orange:
      "bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400",
    red: "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400",
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
  };

  return classes[tone];
}

export function CashStatusHeader() {
  const [cashStatus, setCashStatus] = useState<CashStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileModalOpen, setMobileModalOpen] = useState(false);

  useEffect(() => {
    const abortController = new AbortController();

    async function loadCashStatus() {
      try {
        const response = await fetch("/api/cash/status", {
          method: "GET",
          cache: "no-store",
          signal: abortController.signal,
        });

        if (!response.ok) {
          setCashStatus(null);
          return;
        }

        const data = (await response.json()) as CashStatusResponse;

        if (data.success) {
          setCashStatus(data);
        } else {
          setCashStatus(null);
        }
      } catch {
        if (!abortController.signal.aborted) {
          setCashStatus(null);
        }
      } finally {
        if (!abortController.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadCashStatus();

    return () => {
      abortController.abort();
    };
  }, []);

  if (loading) {
    return (
      <>
        <div className="hidden h-10 items-center gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 px-3 text-xs font-semibold text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 md:inline-flex">
          <Wallet className="h-4 w-4" />
          <span>Caixa...</span>
        </div>

        <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-50 text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 md:hidden">
          <Wallet className="h-4 w-4" />
        </div>
      </>
    );
  }

  if (!cashStatus) return null;

  return (
    <>
      <Link
        href={cashStatus.actionHref}
        title={cashStatus.description}
        className={`hidden h-10 items-center justify-center gap-2 rounded-2xl border px-3 text-xs font-bold transition sm:px-3.5 md:inline-flex ${getStatusClass(
          cashStatus.tone,
        )}`}
      >
        <CashStatusIcon status={cashStatus.status} />
        <span>{cashStatus.label}</span>
      </Link>

      <Dialog open={mobileModalOpen} onOpenChange={setMobileModalOpen}>
        <DialogTrigger asChild>
          <button
            type="button"
            title={cashStatus.label}
            aria-label={cashStatus.label}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border text-xs font-bold transition md:hidden ${getStatusClass(
              cashStatus.tone,
            )}`}
          >
            <CashStatusIcon status={cashStatus.status} />
          </button>
        </DialogTrigger>

        <DialogContent className="max-w-[calc(100vw-2rem)] rounded-3xl border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-950 sm:max-w-sm">
          <DialogHeader>
            <div
              className={`mb-3 flex h-12 w-12 items-center justify-center rounded-2xl ${getIconBoxClass(
                cashStatus.tone,
              )}`}
            >
              <CashStatusIcon status={cashStatus.status} />
            </div>

            <DialogTitle className="text-left text-xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
              {cashStatus.label}
            </DialogTitle>

            <DialogDescription className="text-left text-sm leading-6 text-neutral-500 dark:text-neutral-400">
              {cashStatus.description}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-sm dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-center justify-between gap-4">
              <span className="text-neutral-500 dark:text-neutral-400">
                Abertura
              </span>

              <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                {formatTime(cashStatus.opening_time)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-neutral-500 dark:text-neutral-400">
                Fechamento
              </span>

              <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                {formatTime(cashStatus.closing_time)}
              </span>
            </div>
          </div>

          <Link
            href={cashStatus.actionHref}
            onClick={() => setMobileModalOpen(false)}
            className={`mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-bold transition ${getStatusClass(
              cashStatus.tone,
            )}`}
          >
            {cashStatus.actionLabel}
          </Link>
        </DialogContent>
      </Dialog>
    </>
  );
}