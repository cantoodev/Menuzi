"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  Globe2,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Timer,
  Unlock,
  XCircle,
  type LucideIcon,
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

export type AdminCompanyCardPlanType = "basic" | "pro";

export type AdminCompanyCardSubscriptionStatus =
  | "trialing"
  | "active"
  | "expired"
  | "canceled"
  | "blocked";

export type AdminCompanyCardCompany = {
  id: string;
  name: string;
  slug: string | null;
  whatsapp: string | null;
  city: string | null;
  state: string | null;
  trial_starts_at: string | null;
  trial_ends_at: string | null;
  subscription_ends_at: string | null;
  subscription_status: AdminCompanyCardSubscriptionStatus | null;
  plan_type: AdminCompanyCardPlanType | null;
  blocked_at: string | null;
  blocked_reason: string | null;
  onboarding_completed: boolean | null;
};

type ModalType =
  | "plan"
  | "trial"
  | "activate"
  | "renew"
  | "danger"
  | "block"
  | null;

type EffectiveStatus = AdminCompanyCardSubscriptionStatus;

function normalizePhone(value: string | null | undefined) {
  return String(value || "").replace(/\D/g, "");
}

function getWhatsAppUrl(phone: string | null) {
  const digits = normalizePhone(phone);

  if (!digits) return null;

  const normalizedPhone = digits.length <= 11 ? `55${digits}` : digits;

  return `https://wa.me/${normalizedPhone}`;
}

function getDaysRemaining(value: string | null) {
  if (!value) return null;

  const now = new Date();
  const endDate = new Date(value);

  now.setHours(0, 0, 0, 0);
  endDate.setHours(0, 0, 0, 0);

  return Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function formatDate(date: string | null) {
  if (!date) return "-";

  return new Date(date).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getEffectiveStatus(company: AdminCompanyCardCompany): EffectiveStatus {
  const status = company.subscription_status;

  if (status === "blocked" || company.blocked_at) return "blocked";

  if (status === "active") {
    const subscriptionDaysRemaining = getDaysRemaining(
      company.subscription_ends_at,
    );

    if (subscriptionDaysRemaining !== null && subscriptionDaysRemaining < 0) {
      return "expired";
    }

    return "active";
  }

  if (status === "trialing") {
    const trialDaysRemaining = getDaysRemaining(company.trial_ends_at);

    if (trialDaysRemaining !== null && trialDaysRemaining < 0) {
      return "expired";
    }

    return "trialing";
  }

  return status || "expired";
}

function getStatusLabel(company: AdminCompanyCardCompany) {
  const status = getEffectiveStatus(company);

  if (status === "active") return "Ativa";
  if (status === "blocked") return "Bloqueada";
  if (status === "canceled") return "Cancelada";
  if (status === "expired") return "Expirada";
  if (status === "trialing") return "Teste ativo";

  return "Sem status";
}

function getStatusClass(company: AdminCompanyCardCompany) {
  const status = getEffectiveStatus(company);
  const trialDaysRemaining = getDaysRemaining(company.trial_ends_at);
  const subscriptionDaysRemaining = getDaysRemaining(
    company.subscription_ends_at,
  );

  if (status === "active") {
    if (subscriptionDaysRemaining !== null && subscriptionDaysRemaining <= 3) {
      return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
    }

    return "border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "expired" || status === "canceled" || status === "blocked") {
    return "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400";
  }

  if (
    status === "trialing" &&
    trialDaysRemaining !== null &&
    trialDaysRemaining <= 3
  ) {
    return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
  }

  return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400";
}

function getStatusIcon(company: AdminCompanyCardCompany) {
  const status = getEffectiveStatus(company);

  if (status === "active") return CheckCircle2;
  if (status === "expired" || status === "canceled" || status === "blocked") {
    return XCircle;
  }

  const trialDaysRemaining = getDaysRemaining(company.trial_ends_at);

  if (
    status === "trialing" &&
    trialDaysRemaining !== null &&
    trialDaysRemaining <= 3
  ) {
    return AlertTriangle;
  }

  return Clock;
}

function getRemainingLabel(company: AdminCompanyCardCompany) {
  const status = getEffectiveStatus(company);
  const daysRemaining =
    status === "active"
      ? getDaysRemaining(company.subscription_ends_at)
      : getDaysRemaining(company.trial_ends_at);

  if (daysRemaining === null) return "Sem vencimento";
  if (daysRemaining < 0) return `Expirou há ${Math.abs(daysRemaining)} dia(s)`;
  if (daysRemaining === 0) return "Expira hoje";

  return `${daysRemaining} dia(s)`;
}

function getRemainingClass(company: AdminCompanyCardCompany) {
  const status = getEffectiveStatus(company);

  if (status === "expired" || status === "blocked" || status === "canceled") {
    return "text-red-600 dark:text-red-400";
  }

  const daysRemaining =
    status === "active"
      ? getDaysRemaining(company.subscription_ends_at)
      : getDaysRemaining(company.trial_ends_at);

  if (daysRemaining === null) return "text-neutral-500 dark:text-neutral-400";
  if (daysRemaining < 0) return "text-red-600 dark:text-red-400";
  if (daysRemaining <= 3) return "text-orange-600 dark:text-orange-400";

  return "text-green-600 dark:text-green-400";
}

function getPlanLabel(planType: AdminCompanyCardPlanType | null) {
  if (planType === "pro") return "Pro";

  return "Básico";
}

function getPlanClass(planType: AdminCompanyCardPlanType | null) {
  if (planType === "pro") {
    return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
  }

  return "border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300";
}

function getPlanIcon(planType: AdminCompanyCardPlanType | null) {
  if (planType === "pro") return Crown;

  return Lock;
}

function getCompanyInitials(name: string) {
  const words = name
    .trim()
    .split(" ")
    .filter(Boolean)
    .slice(0, 2);

  if (words.length === 0) return "M";

  return words.map((word) => word[0]?.toUpperCase()).join("");
}

function hiddenCompanyId(company: AdminCompanyCardCompany) {
  return <input type="hidden" name="companyId" value={company.id} />;
}

export function AdminCompanyCard({
  company,
}: {
  company: AdminCompanyCardCompany;
}) {
  const [modal, setModal] = useState<ModalType>(null);

  const statusLabel = getStatusLabel(company);
  const statusClass = getStatusClass(company);
  const StatusIcon = getStatusIcon(company);
  const PlanIcon = getPlanIcon(company.plan_type);
  const planClass = getPlanClass(company.plan_type);
  const planLabel = getPlanLabel(company.plan_type);
  const isBlocked = getEffectiveStatus(company) === "blocked";
  const whatsAppUrl = getWhatsAppUrl(company.whatsapp);
  const publicMenuPath = company.slug ? `/cardapio/${company.slug}` : null;
  const location = [company.city, company.state].filter(Boolean).join(" - ");

  const periodLabel = useMemo(() => {
    const status = getEffectiveStatus(company);

    if (status === "active") {
      return `Assinatura até ${formatDate(company.subscription_ends_at)}`;
    }

    if (status === "trialing") {
      return `Trial até ${formatDate(company.trial_ends_at)}`;
    }

    return "Sem período ativo";
  }, [company]);

  return (
    <>
      <article className="group overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-md dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-orange-500/30">
        <div className="p-4">
          <div className="relative overflow-hidden rounded-2xl border border-neutral-200 bg-gradient-to-br from-orange-50 via-white to-neutral-100 p-4 dark:border-neutral-800 dark:from-orange-500/10 dark:via-neutral-950 dark:to-neutral-900">
            <div className="absolute right-4 top-4 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-bold text-neutral-500 ring-1 ring-neutral-200 backdrop-blur dark:bg-neutral-950/70 dark:text-neutral-400 dark:ring-neutral-800">
              ID {company.id.slice(0, 6)}
            </div>

            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-neutral-950 text-lg font-black tracking-tight text-white shadow-sm dark:bg-white dark:text-neutral-950">
              {getCompanyInitials(company.name)}
            </div>

            <div className="mt-4 min-w-0">
              <h3 className="truncate text-lg font-black tracking-tight text-neutral-950 dark:text-neutral-50">
                {company.name}
              </h3>

              <p className="mt-1 truncate text-sm text-neutral-500 dark:text-neutral-400">
                {company.slug ? `/cardapio/${company.slug}` : "Sem cardápio público"}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Badge className={statusClass} icon={StatusIcon}>
              {statusLabel}
            </Badge>

            <Badge className={planClass} icon={PlanIcon}>
              {planLabel}
            </Badge>

            {company.onboarding_completed === true ? (
              <Badge
                className="border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400"
                icon={CheckCircle2}
              >
                Onboarding OK
              </Badge>
            ) : (
              <Badge
                className="border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400"
                icon={AlertTriangle}
              >
                Pendente
              </Badge>
            )}
          </div>

          <div className="mt-4 space-y-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-sm dark:border-neutral-800 dark:bg-neutral-950">
            <InfoRow icon={Timer} label="Prazo" value={getRemainingLabel(company)} valueClassName={getRemainingClass(company)} />
            <InfoRow icon={CalendarClock} label="Período" value={periodLabel} />
            <InfoRow icon={MessageCircle} label="WhatsApp" value={company.whatsapp || "Não informado"} />
            <InfoRow icon={Globe2} label="Local" value={location || "Não informado"} />
          </div>

          {company.blocked_reason && (
            <div className="mt-3 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
              <strong>Bloqueio:</strong> {company.blocked_reason}
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link
              href={`/admin/empresas/${company.id}`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-neutral-950 px-3 text-sm font-semibold text-white transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
            >
              Detalhes
              <ArrowUpRight className="h-4 w-4" />
            </Link>

            <button
              type="button"
              onClick={() => setModal("plan")}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Ações
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            {publicMenuPath && (
              <a
                href={publicMenuPath}
                target="_blank"
                className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
              >
                Cardápio
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            {whatsAppUrl && (
              <a
                href={whatsAppUrl}
                target="_blank"
                className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50 px-3 text-xs font-semibold text-green-700 transition hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
              >
                WhatsApp
                <MessageCircle className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </article>

      <Dialog open={modal === "plan"} onOpenChange={(open) => setModal(open ? "plan" : null)}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Gerenciar {company.name}</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Escolha uma ação administrativa para esta empresa.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 sm:grid-cols-2">
            <ModalActionButton icon={Crown} label="Alterar plano" onClick={() => setModal("activate")} />
            <ModalActionButton icon={Plus} label="Prorrogar trial" onClick={() => setModal("trial")} />
            <ModalActionButton icon={RotateCcw} label="Renovar assinatura" onClick={() => setModal("renew")} />
            <ModalActionButton icon={AlertTriangle} label="Status e bloqueio" onClick={() => setModal(isBlocked ? "danger" : "block")} />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={modal === "activate"} onOpenChange={(open) => setModal(open ? "activate" : null)}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Plano da empresa</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Altere o tipo de plano ou ative uma assinatura por 30 dias.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 sm:grid-cols-2">
            <form action={updateCompanyPlan}>
              {hiddenCompanyId(company)}
              <input type="hidden" name="planType" value="basic" />
              <SubmitAction icon={Lock} variant="neutral">Definir como Básico</SubmitAction>
            </form>

            <form action={updateCompanyPlan}>
              {hiddenCompanyId(company)}
              <input type="hidden" name="planType" value="pro" />
              <SubmitAction icon={Crown} variant="warning">Definir como Pro</SubmitAction>
            </form>

            <form action={activateBasicCompany}>
              {hiddenCompanyId(company)}
              <SubmitAction icon={Lock} variant="neutral">Ativar Básico 30 dias</SubmitAction>
            </form>

            <form action={activateProCompany}>
              {hiddenCompanyId(company)}
              <SubmitAction icon={CheckCircle2} variant="success">Ativar Pro 30 dias</SubmitAction>
            </form>
          </div>

          <DialogFooter>
            <CloseButton onClick={() => setModal(null)} />
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={modal === "trial"} onOpenChange={(open) => setModal(open ? "trial" : null)}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Prorrogar trial</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              O plano será marcado como Pro em período de teste.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 sm:grid-cols-3">
            {[7, 10, 15].map((days) => (
              <form key={days} action={extendTrial}>
                {hiddenCompanyId(company)}
                <input type="hidden" name="days" value={days} />
                <SubmitAction icon={Plus} variant="neutral">+{days} dias</SubmitAction>
              </form>
            ))}
          </div>

          <DialogFooter>
            <CloseButton onClick={() => setModal(null)} />
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={modal === "renew"} onOpenChange={(open) => setModal(open ? "renew" : null)}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Renovar assinatura</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Renove o plano atual ou escolha o plano da renovação.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3">
            <form action={renewSubscription}>
              {hiddenCompanyId(company)}
              <input type="hidden" name="planType" value={company.plan_type || "pro"} />
              <input type="hidden" name="days" value="30" />
              <SubmitAction icon={RotateCcw} variant="success">Renovar plano atual +30 dias</SubmitAction>
            </form>

            <div className="grid gap-3 sm:grid-cols-2">
              <form action={renewSubscription}>
                {hiddenCompanyId(company)}
                <input type="hidden" name="planType" value="basic" />
                <input type="hidden" name="days" value="30" />
                <SubmitAction icon={Lock} variant="neutral">Renovar Básico +30 dias</SubmitAction>
              </form>

              <form action={renewSubscription}>
                {hiddenCompanyId(company)}
                <input type="hidden" name="planType" value="pro" />
                <input type="hidden" name="days" value="30" />
                <SubmitAction icon={Crown} variant="warning">Renovar Pro +30 dias</SubmitAction>
              </form>
            </div>
          </div>

          <DialogFooter>
            <CloseButton onClick={() => setModal(null)} />
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={modal === "block"} onOpenChange={(open) => setModal(open ? "block" : null)}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Bloquear empresa</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              A empresa ficará bloqueada até liberação manual.
            </DialogDescription>
          </DialogHeader>

          <form action={blockCompany} className="space-y-4">
            {hiddenCompanyId(company)}
            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Motivo do bloqueio
              </label>
              <textarea
                name="blockedReason"
                rows={4}
                placeholder="Ex: inadimplência, uso indevido ou solicitação manual."
                className="w-full resize-none rounded-2xl border border-neutral-300 bg-white px-3 py-3 text-sm text-neutral-950 outline-none transition focus:border-red-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
              />
            </div>
            <SubmitAction icon={Ban} variant="danger">Bloquear empresa</SubmitAction>
          </form>

          <DialogFooter>
            <CloseButton onClick={() => setModal(null)} />
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={modal === "danger"} onOpenChange={(open) => setModal(open ? "danger" : null)}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Status e ações sensíveis</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Use estas ações com cuidado. Elas alteram o acesso comercial da empresa.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 sm:grid-cols-2">
            <form action={expireCompany}>
              {hiddenCompanyId(company)}
              <SubmitAction icon={AlertTriangle} variant="warning">Expirar agora</SubmitAction>
            </form>

            <form action={cancelCompany}>
              {hiddenCompanyId(company)}
              <SubmitAction icon={XCircle} variant="danger">Cancelar</SubmitAction>
            </form>

            {isBlocked && (
              <form action={unblockCompany} className="sm:col-span-2">
                {hiddenCompanyId(company)}
                <SubmitAction icon={Unlock} variant="success">Desbloquear empresa</SubmitAction>
              </form>
            )}
          </div>

          <DialogFooter>
            <CloseButton onClick={() => setModal(null)} />
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
  valueClassName = "text-neutral-950 dark:text-neutral-50",
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-neutral-500 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-neutral-800">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400 dark:text-neutral-500">
          {label}
        </p>
        <p className={`truncate text-sm font-semibold ${valueClassName}`}>{value}</p>
      </div>
    </div>
  );
}

function Badge({
  children,
  icon: Icon,
  className,
}: {
  children: ReactNode;
  icon?: LucideIcon;
  className: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${className}`}
    >
      {Icon && <Icon className="h-3.5 w-3.5" />}
      {children}
    </span>
  );
}

function ModalActionButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-left transition hover:border-orange-200 hover:bg-orange-50 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-orange-500/30 dark:hover:bg-orange-500/10"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-orange-600 ring-1 ring-neutral-200 dark:bg-neutral-950 dark:text-orange-400 dark:ring-neutral-800">
        <Icon className="h-5 w-5" />
      </div>
      <span className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
        {label}
      </span>
    </button>
  );
}

function SubmitAction({
  children,
  icon: Icon,
  variant,
}: {
  children: ReactNode;
  icon: LucideIcon;
  variant: "neutral" | "success" | "warning" | "danger";
}) {
  const classes = {
    neutral:
      "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800",
    success:
      "border-green-200 bg-green-50 text-green-700 hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20",
    warning:
      "border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20",
    danger:
      "border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20",
  };

  return (
    <button
      type="submit"
      className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-bold transition ${classes[variant]}`}
    >
      <Icon className="h-4 w-4" />
      {children}
    </button>
  );
}

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
    >
      Fechar
    </button>
  );
}
