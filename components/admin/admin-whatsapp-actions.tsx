"use client";

import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronDown,
  MessageCircle,
  PowerOff,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Unlock,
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
  completeWhatsAppWarmup,
  disableWhatsAppAutomations,
  releaseCompanyWhatsAppRestriction,
  resetWhatsAppWarmup,
  restrictCompanyWhatsApp,
  updateWhatsAppGreetingSettings,
  updateWhatsAppMonthlyLimit,
} from "@/app/(admin)/admin/whatsapp/actions";

type ModalType =
  | "limit"
  | "greeting"
  | "warmup"
  | "restrict"
  | "disable"
  | null;

type AdminWhatsAppActionsProps = {
  companyId: string;
  companyName: string;
  hasInstance: boolean;
  instanceStatus: string | null;
  warmupStatus: string | null;
  monthlyMessageLimit: number;
  automationsEnabled: boolean;
  greetingEnabled: boolean;
  greetingSendMenuLink: boolean;
};

function getWarmupLabel(status: string | null | undefined) {
  if (status === "completed") return "Aquecimento concluído";
  if (status === "warming_up") return "Em aquecimento";
  if (status === "restricted") return "Restrito";
  if (status === "paused") return "Pausado";

  return "Pendente";
}

export function AdminWhatsAppActions({
  companyId,
  companyName,
  hasInstance,
  instanceStatus,
  warmupStatus,
  monthlyMessageLimit,
  automationsEnabled,
  greetingEnabled,
  greetingSendMenuLink,
}: AdminWhatsAppActionsProps) {
  const [modal, setModal] = useState<ModalType>(null);
  const isRestricted = warmupStatus === "restricted";

  return (
    <>
      <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-black tracking-tight text-neutral-950 dark:text-neutral-50">
              Ações administrativas
            </h2>
            <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
              Altere somente o necessário para suporte desta empresa.
            </p>
          </div>

          <span className="inline-flex rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-bold text-neutral-600 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400">
            {getWarmupLabel(warmupStatus)}
          </span>
        </div>

        <div className="mt-5 grid gap-2">
          <ActionButton
            icon={SlidersHorizontal}
            title="Limite mensal"
            description={`${monthlyMessageLimit} mensagem(ns)`}
            onClick={() => setModal("limit")}
          />

          <ActionButton
            icon={MessageCircle}
            title="Saudação automática"
            description={greetingEnabled ? "Ativa" : "Desativada"}
            onClick={() => setModal("greeting")}
          />
        </div>

        <details className="mt-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-neutral-700 dark:text-neutral-300">
            Ações avançadas
            <ChevronDown className="h-4 w-4 text-neutral-400" />
          </summary>

          <div className="mt-3 grid gap-2">
            <ActionButton
              icon={ShieldCheck}
              title="Aquecimento"
              description={getWarmupLabel(warmupStatus)}
              onClick={() => setModal("warmup")}
              disabled={!hasInstance}
            />

            <ActionButton
              icon={isRestricted ? Unlock : Ban}
              title={isRestricted ? "Liberar restrição" : "Restringir WhatsApp"}
              description={
                isRestricted
                  ? "Remover bloqueio administrativo"
                  : "Bloquear automações por segurança"
              }
              onClick={() => setModal("restrict")}
              disabled={!hasInstance}
              danger={!isRestricted}
            />

            <ActionButton
              icon={PowerOff}
              title="Desativar automações"
              description={
                automationsEnabled || greetingEnabled
                  ? "Há automações ativas"
                  : "Já está desativado"
              }
              onClick={() => setModal("disable")}
              danger
            />
          </div>
        </details>

        {!hasInstance && (
          <Notice tone="warning">
            Esta empresa ainda não possui instância WhatsApp. As ações de
            aquecimento e restrição ficam indisponíveis até a criação da
            conexão.
          </Notice>
        )}

        {instanceStatus !== "connected" && hasInstance && (
          <Notice tone="warning">
            A instância não está conectada. Evite liberar automações antes de
            confirmar a conexão no painel da empresa.
          </Notice>
        )}
      </section>

      <Dialog
        open={modal === "limit"}
        onOpenChange={(open) => setModal(open ? "limit" : null)}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Alterar limite mensal</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Defina o limite mensal de mensagens para {companyName}.
            </DialogDescription>
          </DialogHeader>

          <form action={updateWhatsAppMonthlyLimit} className="space-y-4">
            <input type="hidden" name="companyId" value={companyId} />

            <div>
              <label className="mb-2 block text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                Limite mensal
              </label>
              <input
                type="number"
                min={0}
                max={100000}
                name="monthlyMessageLimit"
                defaultValue={monthlyMessageLimit}
                className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
              />
              <p className="mt-2 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                Use 0 para bloquear o consumo mensal. Máximo permitido: 100.000.
              </p>
            </div>

            <ModalFooter onCancel={() => setModal(null)}>
              <button className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600">
                <Save className="h-4 w-4" />
                Salvar limite
              </button>
            </ModalFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={modal === "greeting"}
        onOpenChange={(open) => setModal(open ? "greeting" : null)}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Saudação automática</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Controle a resposta automática diária quando um cliente chama o
              WhatsApp da empresa.
            </DialogDescription>
          </DialogHeader>

          <form action={updateWhatsAppGreetingSettings} className="space-y-4">
            <input type="hidden" name="companyId" value={companyId} />

            <ToggleCard
              name="greetingEnabled"
              title="Ativar saudação automática"
              description="Responder uma vez por dia para cada número que chamar."
              defaultChecked={greetingEnabled}
            />

            <ToggleCard
              name="greetingSendMenuLink"
              title="Incluir link do cardápio"
              description="Mantém o link do cardápio digital na resposta automática."
              defaultChecked={greetingSendMenuLink}
            />

            <ModalFooter onCancel={() => setModal(null)}>
              <button className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600">
                <Save className="h-4 w-4" />
                Salvar saudação
              </button>
            </ModalFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={modal === "warmup"}
        onOpenChange={(open) => setModal(open ? "warmup" : null)}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Aquecimento do WhatsApp</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Status atual: {getWarmupLabel(warmupStatus)}.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 sm:grid-cols-2">
            <form action={completeWhatsAppWarmup}>
              <input type="hidden" name="companyId" value={companyId} />
              <button
                disabled={!hasInstance}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                Concluir
              </button>
            </form>

            <form action={resetWhatsAppWarmup}>
              <input type="hidden" name="companyId" value={companyId} />
              <button
                disabled={!hasInstance}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <RotateCcw className="h-4 w-4" />
                Reiniciar
              </button>
            </form>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setModal(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Fechar
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={modal === "restrict"}
        onOpenChange={(open) => setModal(open ? "restrict" : null)}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>
              {isRestricted ? "Liberar restrição" : "Restringir WhatsApp"}
            </DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Esta ação afeta as automações da empresa. Use apenas quando houver
              necessidade de suporte ou segurança.
            </DialogDescription>
          </DialogHeader>

          {isRestricted ? (
            <form action={releaseCompanyWhatsAppRestriction}>
              <input type="hidden" name="companyId" value={companyId} />
              <DialogFooter>
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  Cancelar
                </button>
                <button className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700">
                  <Unlock className="h-4 w-4" />
                  Liberar
                </button>
              </DialogFooter>
            </form>
          ) : (
            <form action={restrictCompanyWhatsApp} className="space-y-4">
              <input type="hidden" name="companyId" value={companyId} />

              <div>
                <label className="mb-2 block text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                  Motivo da restrição
                </label>
                <textarea
                  name="restrictionReason"
                  rows={4}
                  placeholder="Ex: excesso de falhas, suspeita de restrição ou uso inseguro."
                  className="w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                />
              </div>

              <Notice tone="danger">
                Ao restringir, as automações e a saudação automática serão
                desativadas.
              </Notice>

              <ModalFooter onCancel={() => setModal(null)}>
                <button className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700">
                  <Ban className="h-4 w-4" />
                  Restringir
                </button>
              </ModalFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={modal === "disable"}
        onOpenChange={(open) => setModal(open ? "disable" : null)}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Desativar automações</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Desativa notificações automáticas e saudação automática sem
              desconectar a instância.
            </DialogDescription>
          </DialogHeader>

          <form action={disableWhatsAppAutomations}>
            <input type="hidden" name="companyId" value={companyId} />

            <Notice tone="danger">
              A empresa continuará com a conexão salva, mas não enviará
              automações até que elas sejam reativadas pelo painel da empresa ou
              pelo admin.
            </Notice>

            <DialogFooter className="mt-4">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                Cancelar
              </button>
              <button className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700">
                <PowerOff className="h-4 w-4" />
                Desativar
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ActionButton({
  icon: Icon,
  title,
  description,
  onClick,
  disabled = false,
  danger = false,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
        danger
          ? "border-red-200 bg-red-50 hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:hover:bg-red-500/20"
          : "border-neutral-200 bg-neutral-50 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-800"
      }`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          danger
            ? "bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-400"
            : "bg-white text-neutral-700 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-300 dark:ring-neutral-800"
        }`}
      >
        <Icon className="h-4 w-4" />
      </span>

      <span className="min-w-0">
        <span
          className={`block text-sm font-bold ${
            danger
              ? "text-red-700 dark:text-red-300"
              : "text-neutral-950 dark:text-neutral-50"
          }`}
        >
          {title}
        </span>
        <span
          className={`mt-0.5 block truncate text-xs ${
            danger
              ? "text-red-700/80 dark:text-red-300/80"
              : "text-neutral-500 dark:text-neutral-400"
          }`}
        >
          {description}
        </span>
      </span>
    </button>
  );
}

function ToggleCard({
  name,
  title,
  description,
  defaultChecked,
}: {
  name: string;
  title: string;
  description: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex items-start gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="mt-1 h-5 w-5 rounded border-neutral-300 accent-orange-500"
      />
      <span>
        <span className="block text-sm font-bold">{title}</span>
        <span className="mt-1 block text-xs leading-5 text-neutral-500 dark:text-neutral-400">
          {description}
        </span>
      </span>
    </label>
  );
}

function Notice({
  children,
  tone,
}: {
  children: ReactNode;
  tone: "warning" | "danger";
}) {
  const className =
    tone === "danger"
      ? "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
      : "border-yellow-200 bg-yellow-50 text-yellow-800 dark:border-yellow-500/20 dark:bg-yellow-500/10 dark:text-yellow-200";

  return (
    <div className={`mt-4 rounded-2xl border p-4 text-sm leading-6 ${className}`}>
      <div className="flex gap-3">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>{children}</div>
      </div>
    </div>
  );
}

function ModalFooter({
  children,
  onCancel,
}: {
  children: ReactNode;
  onCancel: () => void;
}) {
  return (
    <DialogFooter>
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
      >
        Cancelar
      </button>
      {children}
    </DialogFooter>
  );
}
