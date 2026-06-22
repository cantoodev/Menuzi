import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  ChevronDown,
  ExternalLink,
  MessageCircle,
  ShieldCheck,
  Wifi,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { AdminWhatsAppActions } from "@/components/admin/admin-whatsapp-actions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type CompanyRow = {
  id: string;
  name: string;
  slug: string | null;
  whatsapp: string | null;
  plan_type: string | null;
  subscription_status: string | null;
};

type WhatsAppInstanceRow = {
  id: string;
  instance_name: string;
  phone: string | null;
  status: string | null;
  warmup_status: string | null;
  connected_at: string | null;
  disconnected_at: string | null;
  updated_at: string | null;
  last_error: string | null;
};

type WhatsAppSettingsRow = {
  enabled: boolean | null;
  monthly_message_limit: number | null;
  greeting_enabled: boolean | null;
  greeting_message: string | null;
  greeting_send_menu_link: boolean | null;
};

type LogRow = {
  id: string;
  status: string | null;
  event_type?: string | null;
  reply_type?: string | null;
  to_phone?: string | null;
  contact_phone?: string | null;
  message: string | null;
  error_message: string | null;
  sent_at: string | null;
  created_at: string;
};

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?redirectTo=/admin/whatsapp");

  const { data: profileData, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .limit(1);

  if (profileError) redirect("/dashboard");
  if (profileData?.[0]?.role !== "admin") redirect("/dashboard");
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";

  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStatusLabel(status: string | null | undefined) {
  if (status === "connected") return "Conectado";
  if (status === "qrcode") return "QR Code";
  if (status === "connecting") return "Conectando";
  if (status === "disconnected") return "Desconectado";
  if (status === "error") return "Erro";

  return "Não configurado";
}

function getWarmupLabel(status: string | null | undefined) {
  if (status === "completed") return "Concluído";
  if (status === "warming_up") return "Em aquecimento";
  if (status === "restricted") return "Restrito";
  if (status === "paused") return "Pausado";

  return "Pendente";
}

function getLogLabel(log: LogRow) {
  return log.event_type || log.reply_type || "-";
}

function getLogPhone(log: LogRow) {
  return log.to_phone || log.contact_phone || "-";
}

function getLogStatusLabel(status: string | null) {
  if (status === "sent") return "Enviado";
  if (status === "failed") return "Falhou";
  if (status === "skipped") return "Ignorado";
  if (status === "pending") return "Pendente";
  if (status === "processing") return "Processando";

  return "Sem status";
}

function getLogStatusClass(status: string | null) {
  if (status === "sent") {
    return "border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "failed") {
    return "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400";
  }

  if (status === "skipped") {
    return "border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300";
  }

  return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
}

export default async function AdminWhatsAppDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();

  const { id: companyId } = await params;
  const supabaseAdmin = createAdminClient();

  const [
    companyResult,
    instanceResult,
    settingsResult,
    orderLogsResult,
    greetingLogsResult,
  ] = await Promise.all([
    supabaseAdmin
      .from("companies")
      .select("id, name, slug, whatsapp, plan_type, subscription_status")
      .eq("id", companyId)
      .limit(1),
    supabaseAdmin
      .from("whatsapp_instances")
      .select(
        "id, instance_name, phone, status, warmup_status, connected_at, disconnected_at, updated_at, last_error",
      )
      .eq("company_id", companyId)
      .limit(1),
    supabaseAdmin
      .from("whatsapp_automation_settings")
      .select(
        "enabled, monthly_message_limit, greeting_enabled, greeting_message, greeting_send_menu_link",
      )
      .eq("company_id", companyId)
      .limit(1),
    supabaseAdmin
      .from("whatsapp_message_logs")
      .select(
        "id, status, event_type, to_phone, message, error_message, sent_at, created_at",
      )
      .eq("company_id", companyId)
      .order("created_at", { ascending: false })
      .limit(30),
    supabaseAdmin
      .from("whatsapp_auto_reply_logs")
      .select(
        "id, status, reply_type, contact_phone, message, error_message, sent_at, created_at",
      )
      .eq("company_id", companyId)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  if (companyResult.error) throw new Error(companyResult.error.message);
  if (instanceResult.error) throw new Error(instanceResult.error.message);
  if (settingsResult.error) throw new Error(settingsResult.error.message);
  if (orderLogsResult.error) throw new Error(orderLogsResult.error.message);
  if (greetingLogsResult.error) {
    throw new Error(greetingLogsResult.error.message);
  }

  const company = (companyResult.data?.[0] || null) as CompanyRow | null;

  if (!company) redirect("/admin/whatsapp");

  const instance = (instanceResult.data?.[0] ||
    null) as WhatsAppInstanceRow | null;
  const settings = (settingsResult.data?.[0] ||
    null) as WhatsAppSettingsRow | null;
  const orderLogs = (orderLogsResult.data || []) as LogRow[];
  const greetingLogs = (greetingLogsResult.data || []) as LogRow[];
  const allLogs = [...orderLogs, ...greetingLogs].sort((a, b) => {
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const sentCount = allLogs.filter((log) => log.status === "sent").length;
  const failedCount = allLogs.filter((log) => log.status === "failed").length;
  const pendingCount = allLogs.filter((log) => {
    return log.status === "pending" || log.status === "processing";
  }).length;

  return (
    <main className="min-h-screen bg-neutral-100 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <section className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Link
            href="/admin/whatsapp"
            className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-500 transition hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao WhatsApp
          </Link>

          <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400">
                <MessageCircle className="h-3.5 w-3.5" />
                Detalhe WhatsApp
              </span>

              <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
                {company.name}
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                Diagnóstico e ações administrativas da integração. Informações
                técnicas e logs ficam recolhidos para facilitar o suporte.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {company.slug && (
                <a
                  href={`/cardapio/${company.slug}`}
                  target="_blank"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 text-sm font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
                >
                  Cardápio
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}

              <Link
                href={`/admin/empresas/${company.id}`}
                className="inline-flex h-11 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                Ver empresa
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              title="Conexão"
              value={getStatusLabel(instance?.status)}
              description={instance?.instance_name || "Sem instância"}
              icon={instance?.status === "connected" ? Wifi : XCircle}
            />
            <MetricCard
              title="Aquecimento"
              value={getWarmupLabel(instance?.warmup_status)}
              description={`Atualizado em ${formatDateTime(instance?.updated_at)}`}
              icon={ShieldCheck}
            />
            <MetricCard
              title="Saudação"
              value={settings?.greeting_enabled ? "Ativa" : "Desativada"}
              description={
                settings?.greeting_send_menu_link === false
                  ? "Sem link automático"
                  : "Com link do cardápio"
              }
              icon={MessageCircle}
            />
            <MetricCard
              title="Falhas"
              value={String(failedCount)}
              description={`${sentCount} enviado(s), ${pendingCount} pendente(s)`}
              icon={BarChart3}
            />
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:px-8 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <SectionCard
            title="Resumo da integração"
            description="Dados principais para suporte rápido."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoBox label="Instância" value={instance?.instance_name || "-"} />
              <InfoBox
                label="Telefone"
                value={instance?.phone || company.whatsapp || "-"}
              />
              <InfoBox label="Plano" value={company.plan_type || "basic"} />
              <InfoBox
                label="Assinatura"
                value={company.subscription_status || "-"}
              />
            </div>

            {instance?.last_error && (
              <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm leading-6 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
                {instance.last_error}
              </p>
            )}
          </SectionCard>

          <DisclosureCard title="Logs de pedidos" count={orderLogs.length}>
            <LogsList logs={orderLogs} />
          </DisclosureCard>

          <DisclosureCard title="Logs de saudação automática" count={greetingLogs.length}>
            <LogsList logs={greetingLogs} />
          </DisclosureCard>

          <DisclosureCard title="Configurações técnicas" count={4}>
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoBox
                label="Automações"
                value={settings?.enabled ? "Ativas" : "Desativadas"}
              />
              <InfoBox
                label="Saudação"
                value={settings?.greeting_enabled ? "Ativa" : "Desativada"}
              />
              <InfoBox
                label="Limite mensal"
                value={String(settings?.monthly_message_limit || 0)}
              />
              <InfoBox
                label="Link no cardápio"
                value={settings?.greeting_send_menu_link === false ? "Não" : "Sim"}
              />
            </div>

            {settings?.greeting_message && (
              <div className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="text-xs font-bold uppercase tracking-wide text-neutral-400">
                  Mensagem de saudação
                </p>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-neutral-700 dark:text-neutral-300">
                  {settings.greeting_message}
                </p>
              </div>
            )}
          </DisclosureCard>
        </div>

        <div className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <AdminWhatsAppActions
            companyId={company.id}
            companyName={company.name}
            hasInstance={Boolean(instance)}
            instanceStatus={instance?.status || null}
            warmupStatus={instance?.warmup_status || null}
            monthlyMessageLimit={settings?.monthly_message_limit || 0}
            automationsEnabled={Boolean(settings?.enabled)}
            greetingEnabled={Boolean(settings?.greeting_enabled)}
            greetingSendMenuLink={settings?.greeting_send_menu_link !== false}
          />

          <SectionCard title="Status rápido">
            <InfoRow label="Conexão" value={getStatusLabel(instance?.status)} />
            <InfoRow
              label="Aquecimento"
              value={getWarmupLabel(instance?.warmup_status)}
            />
            <InfoRow
              label="Conectado em"
              value={formatDateTime(instance?.connected_at)}
            />
            <InfoRow
              label="Desconectado em"
              value={formatDateTime(instance?.disconnected_at)}
            />
          </SectionCard>
        </div>
      </section>
    </main>
  );
}

function LogsList({ logs }: { logs: LogRow[] }) {
  if (logs.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500 dark:border-neutral-700 dark:text-neutral-400">
        Nenhum log registrado.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {logs.map((log) => (
        <div
          key={`${getLogLabel(log)}-${log.id}`}
          className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${getLogStatusClass(
                log.status,
              )}`}
            >
              {getLogStatusLabel(log.status)} · {getLogLabel(log)}
            </span>
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              {formatDateTime(log.created_at)}
            </span>
          </div>

          <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-neutral-400">
            {getLogPhone(log)}
          </p>

          <p className="mt-2 line-clamp-3 text-sm leading-6 text-neutral-700 dark:text-neutral-300">
            {log.message || "-"}
          </p>

          {log.error_message && (
            <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-400">
              {log.error_message}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function MetricCard({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
}) {
  return (
    <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">{title}</p>
          <h2 className="mt-3 text-2xl font-black tracking-tight">{value}</h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-500">
            {description}
          </p>
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function DisclosureCard({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <details className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
        <span>
          <span className="block text-lg font-black tracking-tight">{title}</span>
          <span className="mt-1 block text-sm text-neutral-500 dark:text-neutral-400">
            {count} registro(s)
          </span>
        </span>
        <ChevronDown className="h-5 w-5 text-neutral-400" />
      </summary>

      <div className="mt-5">{children}</div>
    </details>
  );
}

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="mb-4">
        <h2 className="text-lg font-black tracking-tight">{title}</h2>
        {description && (
          <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
            {description}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
      <p className="text-xs text-neutral-500 dark:text-neutral-400">{label}</p>
      <p className="mt-1 truncate text-sm font-bold text-neutral-950 dark:text-neutral-50">
        {value}
      </p>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-neutral-100 py-3 text-sm last:border-b-0 dark:border-neutral-800">
      <span className="text-neutral-500 dark:text-neutral-400">{label}</span>
      <span className="max-w-[220px] truncate text-right font-bold">{value}</span>
    </div>
  );
}
