"use client";

import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Ban,
  Crown,
  Lock,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Unlock,
  XCircle,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  activateBasicCompany,
  activateProCompany,
  blockCompany,
  cancelCompany,
  expireCompany,
  extendTrial,
  renewSubscription,
  unblockCompany,
  updateCompanyPlan,
} from "@/app/(admin)/admin/empresas/actions";

type PlanType = "basic" | "pro";

type SubscriptionStatus =
  | "trialing"
  | "active"
  | "expired"
  | "canceled"
  | "blocked";

type CompanyActionData = {
  id: string;
  name: string;
  plan_type: PlanType | null;
  subscription_status: SubscriptionStatus | null;
  blocked_at: string | null;
};

type ModalType = "trial" | "plan" | "renew" | "danger" | "block" | null;

function isBlocked(company: CompanyActionData) {
  return company.subscription_status === "blocked" || Boolean(company.blocked_at);
}

function getPlanLabel(plan: PlanType | null) {
  return plan === "pro" ? "Pro" : "Básico";
}

function ActionButton({
  children,
  variant = "neutral",
}: {
  children: ReactNode;
  variant?: "neutral" | "primary" | "success" | "danger" | "warning";
}) {
  const classes = {
    neutral:
      "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-900",
    primary: "border-orange-500 bg-orange-500 text-white hover:bg-orange-600",
    success:
      "border-green-200 bg-green-50 text-green-700 hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20",
    danger:
      "border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20",
    warning:
      "border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20",
  }[variant];

  return (
    <button
      type="submit"
      className={`inline-flex h-10 w-full items-center justify-center rounded-xl border px-4 text-sm font-semibold transition ${classes}`}
    >
      {children}
    </button>
  );
}

function HiddenCompanyId({ companyId }: { companyId: string }) {
  return <input type="hidden" name="companyId" value={companyId} />;
}

export function AdminCompanyDetailActions({
  company,
}: {
  company: CompanyActionData;
}) {
  const [modal, setModal] = useState<ModalType>(null);
  const blocked = isBlocked(company);

  return (
    <>
      <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
              Ações administrativas
            </p>
            <p className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
              Ações sensíveis abrem em modais para evitar alterações acidentais.
            </p>
          </div>

          <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
            <MoreHorizontal className="h-4 w-4" />
          </span>
        </div>

        <div className="mt-5 grid gap-2">
          <button
            type="button"
            onClick={() => setModal("trial")}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-900"
          >
            <Plus className="h-4 w-4" />
            Prorrogar trial
          </button>

          <button
            type="button"
            onClick={() => setModal("plan")}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 text-sm font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
          >
            <Crown className="h-4 w-4" />
            Plano e ativação
          </button>

          <button
            type="button"
            onClick={() => setModal("renew")}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 text-sm font-semibold text-green-700 transition hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
          >
            <RotateCcw className="h-4 w-4" />
            Renovar assinatura
          </button>

          {blocked ? (
            <button
              type="button"
              onClick={() => setModal("danger")}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 text-sm font-semibold text-green-700 transition hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
            >
              <Unlock className="h-4 w-4" />
              Desbloquear
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setModal("block")}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20"
            >
              <Ban className="h-4 w-4" />
              Bloquear empresa
            </button>
          )}

          <button
            type="button"
            onClick={() => setModal("danger")}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-900"
          >
            <AlertTriangle className="h-4 w-4" />
            Outras ações
          </button>
        </div>
      </div>

      <Dialog open={modal === "trial"} onOpenChange={(open) => !open && setModal(null)}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Prorrogar trial</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Escolha um período para adicionar ao teste gratuito da empresa {company.name}.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2 sm:grid-cols-3">
            {[7, 10, 15].map((days) => (
              <form key={days} action={extendTrial}>
                <HiddenCompanyId companyId={company.id} />
                <input type="hidden" name="days" value={days} />
                <ActionButton>{`+${days} dias`}</ActionButton>
              </form>
            ))}
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setModal(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-900"
            >
              Fechar
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={modal === "plan"} onOpenChange={(open) => !open && setModal(null)}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Plano e ativação</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Plano atual: {getPlanLabel(company.plan_type)}. Use ativação para liberar 30 dias de assinatura.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <form action={activateBasicCompany}>
                <HiddenCompanyId companyId={company.id} />
                <ActionButton>
                  <span className="inline-flex items-center gap-2"><Lock className="h-4 w-4" /> Ativar Básico</span>
                </ActionButton>
              </form>

              <form action={activateProCompany}>
                <HiddenCompanyId companyId={company.id} />
                <ActionButton variant="primary">
                  <span className="inline-flex items-center gap-2"><Crown className="h-4 w-4" /> Ativar Pro</span>
                </ActionButton>
              </form>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                Alterar plano sem ativar assinatura
              </p>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <form action={updateCompanyPlan}>
                  <HiddenCompanyId companyId={company.id} />
                  <input type="hidden" name="planType" value="basic" />
                  <ActionButton>Definir Básico</ActionButton>
                </form>

                <form action={updateCompanyPlan}>
                  <HiddenCompanyId companyId={company.id} />
                  <input type="hidden" name="planType" value="pro" />
                  <ActionButton>Definir Pro</ActionButton>
                </form>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={modal === "renew"} onOpenChange={(open) => !open && setModal(null)}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Renovar assinatura</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Renovação manual do plano atual ou de um plano selecionado.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2 sm:grid-cols-2">
            {[30, 60].map((days) => (
              <form key={days} action={renewSubscription}>
                <HiddenCompanyId companyId={company.id} />
                <input type="hidden" name="days" value={days} />
                <input type="hidden" name="planType" value={company.plan_type || "pro"} />
                <ActionButton variant="success">Plano atual +{days} dias</ActionButton>
              </form>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={modal === "block"} onOpenChange={(open) => !open && setModal(null)}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Bloquear empresa</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              O bloqueio deve ser usado para inadimplência, abuso ou controle manual de acesso.
            </DialogDescription>
          </DialogHeader>

          <form action={blockCompany} className="space-y-4">
            <HiddenCompanyId companyId={company.id} />
            <textarea
              name="blockedReason"
              rows={4}
              placeholder="Motivo do bloqueio"
              className="w-full resize-none rounded-2xl border border-neutral-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-500/10 dark:border-neutral-700 dark:bg-neutral-950"
            />
            <ActionButton variant="danger">Bloquear empresa</ActionButton>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={modal === "danger"} onOpenChange={(open) => !open && setModal(null)}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Outras ações</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Ações administrativas sensíveis para {company.name}.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            {blocked && (
              <form action={unblockCompany}>
                <HiddenCompanyId companyId={company.id} />
                <ActionButton variant="success">
                  <span className="inline-flex items-center gap-2"><Unlock className="h-4 w-4" /> Desbloquear empresa</span>
                </ActionButton>
              </form>
            )}

            <form action={expireCompany}>
              <HiddenCompanyId companyId={company.id} />
              <ActionButton variant="warning">
                <span className="inline-flex items-center gap-2"><AlertTriangle className="h-4 w-4" /> Marcar como expirada</span>
              </ActionButton>
            </form>

            <form action={cancelCompany}>
              <HiddenCompanyId companyId={company.id} />
              <ActionButton variant="danger">
                <span className="inline-flex items-center gap-2"><XCircle className="h-4 w-4" /> Cancelar empresa</span>
              </ActionButton>
            </form>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
