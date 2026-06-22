import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Filter,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Wifi,
  WifiOff,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type CompanyRow = {
  id: string;
  name: string;
  slug: string | null;
  whatsapp: string | null;
  plan_type: string | null;
  subscription_status: string | null;
  blocked_at: string | null;
};

type WhatsAppInstanceRow = {
  id: string;
  company_id: string;
  instance_name: string;
  phone: string | null;
  status: string | null;
  warmup_status: string | null;
  updated_at: string | null;
  last_error: string | null;
};

type WhatsAppSettingsRow = {
  company_id: string;
  enabled: boolean | null;
  monthly_message_limit: number | null;
  greeting_enabled: boolean | null;
};

type WhatsAppLogRow = {
  id: string;
  company_id: string;
  status: string | null;
  created_at: string;
};

type GreetingLogRow = {
  id: string;
  company_id: string;
  status: string | null;
  created_at: string;
};

type AdminWhatsAppSearchParams = {
  q?: string | string[];
  health?: string | string[];
  connection?: string | string[];
  warmup?: string | string[];
};

type WhatsAppHealth =
  | "healthy"
  | "attention"
  | "disconnected"
  | "restricted"
  | "not_configured";

type WhatsAppCompanySummary = {
  company: CompanyRow;
  instance: WhatsAppInstanceRow | null;
  settings: WhatsAppSettingsRow | null;
  sentThisMonth: number;
  failed24h: number;
  pending24h: number;
  lastMessageAt: string | null;
  health: WhatsAppHealth;
};

async function requireAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/admin/whatsapp");
  }

  const { data: profileData, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .limit(1);

  if (profileError) {
    redirect("/dashboard");
  }

  if (profileData?.[0]?.role !== "admin") {
    redirect("/dashboard");
  }
}

function getStringSearchParam(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0] || "";

  return value || "";
}

function normalizeText(value: string | null | undefined) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function getMonthStartDate() {
  const date = new Date();

  date.setDate(1);
  date.setHours(0, 0, 0, 0);

  return date;
}

function getLast24HoursDate() {
  const date = new Date();

  date.setHours(date.getHours() - 24);

  return date;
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

function getConnectionLabel(status: string | null | undefined) {
  if (status === "connected") return "Conectado";
  if (status === "connecting") return "Conectando";
  if (status === "qrcode") return "QR Code";
  if (status === "disconnected") return "Desconectado";
  if (status === "error") return "Erro";
  if (status === "created") return "Criado";

  return "Não configurado";
}

function getWarmupLabel(status: string | null | undefined) {
  if (status === "completed") return "Concluído";
  if (status === "warming_up") return "Em aquecimento";
  if (status === "paused") return "Pausado";
  if (status === "restricted") return "Restrito";

  return "Pendente";
}

function getHealth(params: {
  instance: WhatsAppInstanceRow | null;
  failed24h: number;
  pending24h: number;
}): WhatsAppHealth {
  if (!params.instance) return "not_configured";
  if (params.instance.warmup_status === "restricted") return "restricted";

  if (
    params.instance.status === "disconnected" ||
    params.instance.status === "error"
  ) {
    return "disconnected";
  }

  if (
    params.instance.status !== "connected" ||
    params.instance.warmup_status !== "completed" ||
    params.failed24h > 0 ||
    params.pending24h > 2
  ) {
    return "attention";
  }

  return "healthy";
}

function getHealthLabel(health: WhatsAppHealth) {
  if (health === "healthy") return "Saudável";
  if (health === "attention") return "Atenção";
  if (health === "disconnected") return "Desconectado";
  if (health === "restricted") return "Restrito";

  return "Não configurado";
}

function getHealthClass(health: WhatsAppHealth) {
  if (health === "healthy") {
    return "border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400";
  }

  if (health === "attention") {
    return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
  }

  if (health === "restricted" || health === "disconnected") {
    return "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400";
  }

  return "border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300";
}

function getHealthIcon(health: WhatsAppHealth) {
  if (health === "healthy") return ShieldCheck;
  if (health === "attention") return AlertTriangle;
  if (health === "disconnected") return WifiOff;
  if (health === "restricted") return XCircle;

  return MessageCircle;
}

function getLatestDate(values: string[]) {
  const timestamps = values
    .map((value) => new Date(value).getTime())
    .filter((value) => !Number.isNaN(value));

  if (timestamps.length === 0) return null;

  return new Date(Math.max(...timestamps)).toISOString();
}

function companyMatchesFilters(
  summary: WhatsAppCompanySummary,
  filters: { query: string; health: string; connection: string; warmup: string },
) {
  const searchable = normalizeText(
    [
      summary.company.name,
      summary.company.slug,
      summary.company.whatsapp,
      summary.instance?.instance_name,
      summary.instance?.phone,
      summary.company.id,
    ]
      .filter(Boolean)
      .join(" "),
  );

  if (filters.query && !searchable.includes(normalizeText(filters.query))) {
    return false;
  }

  if (filters.health !== "all" && summary.health !== filters.health) {
    return false;
  }

  if (
    filters.connection !== "all" &&
    (summary.instance?.status || "not_configured") !== filters.connection
  ) {
    return false;
  }

  if (
    filters.warmup !== "all" &&
    (summary.instance?.warmup_status || "not_started") !== filters.warmup
  ) {
    return false;
  }

  return true;
}

export default async function AdminWhatsAppPage({
  searchParams,
}: {
  searchParams?: Promise<AdminWhatsAppSearchParams>;
}) {
  await requireAdmin();

  const params = (await searchParams) || {};
  const query = getStringSearchParam(params.q);
  const healthFilter = getStringSearchParam(params.health) || "all";
  const connectionFilter = getStringSearchParam(params.connection) || "all";
  const warmupFilter = getStringSearchParam(params.warmup) || "all";

  const supabaseAdmin = createAdminClient();
  const monthStart = getMonthStartDate();
  const last24h = getLast24HoursDate();

  const [
    companiesResult,
    instancesResult,
    settingsResult,
    orderLogsResult,
    greetingLogsResult,
  ] = await Promise.all([
    supabaseAdmin
      .from("companies")
      .select(
        "id, name, slug, whatsapp, plan_type, subscription_status, blocked_at",
      )
      .order("name", { ascending: true }),
    supabaseAdmin
      .from("whatsapp_instances")
      .select(
        "id, company_id, instance_name, phone, status, warmup_status, updated_at, last_error",
      ),
    supabaseAdmin
      .from("whatsapp_automation_settings")
      .select("company_id, enabled, monthly_message_limit, greeting_enabled"),
    supabaseAdmin
      .from("whatsapp_message_logs")
      .select("id, company_id, status, created_at")
      .gte("created_at", monthStart.toISOString())
      .limit(3000),
    supabaseAdmin
      .from("whatsapp_auto_reply_logs")
      .select("id, company_id, status, created_at")
      .gte("created_at", monthStart.toISOString())
      .limit(3000),
  ]);

  if (companiesResult.error) throw new Error(companiesResult.error.message);
  if (instancesResult.error) throw new Error(instancesResult.error.message);
  if (settingsResult.error) throw new Error(settingsResult.error.message);
  if (orderLogsResult.error) throw new Error(orderLogsResult.error.message);
  if (greetingLogsResult.error) {
    throw new Error(greetingLogsResult.error.message);
  }

  const companies = (companiesResult.data || []) as CompanyRow[];
  const instances = (instancesResult.data || []) as WhatsAppInstanceRow[];
  const settings = (settingsResult.data || []) as WhatsAppSettingsRow[];
  const orderLogs = (orderLogsResult.data || []) as WhatsAppLogRow[];
  const greetingLogs = (greetingLogsResult.data || []) as GreetingLogRow[];

  const instanceByCompany = new Map(
    instances.map((instance) => [instance.company_id, instance]),
  );
  const settingsByCompany = new Map(
    settings.map((setting) => [setting.company_id, setting]),
  );

  const summaries = companies.map((company) => {
    const instance = instanceByCompany.get(company.id) || null;
    const companySettings = settingsByCompany.get(company.id) || null;
    const companyLogs = [
      ...orderLogs.filter((log) => log.company_id === company.id),
      ...greetingLogs.filter((log) => log.company_id === company.id),
    ];

    const sentThisMonth = companyLogs.filter(
      (log) => log.status === "sent",
    ).length;
    const failed24h = companyLogs.filter((log) => {
      return (
        log.status === "failed" &&
        new Date(log.created_at).getTime() >= last24h.getTime()
      );
    }).length;
    const pending24h = companyLogs.filter((log) => {
      return (
        (log.status === "pending" || log.status === "processing") &&
        new Date(log.created_at).getTime() >= last24h.getTime()
      );
    }).length;

    const health = getHealth({ instance, failed24h, pending24h });

    return {
      company,
      instance,
      settings: companySettings,
      sentThisMonth,
      failed24h,
      pending24h,
      lastMessageAt: getLatestDate(companyLogs.map((log) => log.created_at)),
      health,
    } satisfies WhatsAppCompanySummary;
  });

  const filteredSummaries = summaries.filter((summary) =>
    companyMatchesFilters(summary, {
      query,
      health: healthFilter,
      connection: connectionFilter,
      warmup: warmupFilter,
    }),
  );

  const connectedCount = summaries.filter(
    (summary) => summary.instance?.status === "connected",
  ).length;
  const healthyCount = summaries.filter(
    (summary) => summary.health === "healthy",
  ).length;
  const attentionCount = summaries.filter(
    (summary) => summary.health === "attention",
  ).length;
  const failed24hTotal = summaries.reduce(
    (total, summary) => total + summary.failed24h,
    0,
  );

  const stats = [
    {
      title: "Conectadas",
      value: String(connectedCount),
      description: "Instâncias online",
      icon: Wifi,
      color: "text-green-600 dark:text-green-400",
      bg: "bg-green-50 dark:bg-green-500/10",
    },
    {
      title: "Saudáveis",
      value: String(healthyCount),
      description: "Sem alertas recentes",
      icon: ShieldCheck,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-500/10",
    },
    {
      title: "Atenção",
      value: String(attentionCount),
      description: "Exigem revisão",
      icon: AlertTriangle,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      title: "Falhas 24h",
      value: String(failed24hTotal),
      description: "Pedidos e saudações",
      icon: XCircle,
      color: "text-red-600 dark:text-red-400",
      bg: "bg-red-50 dark:bg-red-500/10",
    },
  ];

  return (
    <main className="min-h-screen bg-neutral-100 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <section className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400">
                <MessageCircle className="h-3.5 w-3.5" />
                Admin WhatsApp
              </span>

              <h1 className="mt-4 text-3xl font-black tracking-tight text-neutral-950 dark:text-neutral-50 sm:text-4xl">
                Integrações WhatsApp
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                Acompanhe o essencial: conexão, saúde, uso mensal e falhas.
                Detalhes técnicos ficam recolhidos para manter a tela limpa.
              </p>
            </div>

            <div className="rounded-full bg-neutral-100 px-4 py-2 text-xs font-bold text-neutral-600 ring-1 ring-neutral-200 dark:bg-neutral-950 dark:text-neutral-400 dark:ring-neutral-800">
              {filteredSummaries.length} de {summaries.length} empresa(s)
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <StatCard key={stat.title} {...stat} />
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <details className="mb-5 rounded-3xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-neutral-950 dark:text-neutral-50">
            <span className="inline-flex items-center gap-2">
              <Filter className="h-4 w-4 text-orange-500" />
              Filtros de busca
            </span>

            <ChevronDown className="h-4 w-4 text-neutral-400" />
          </summary>

          <form className="mt-4 grid gap-3 lg:grid-cols-[1fr_180px_190px_190px_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                name="q"
                defaultValue={query}
                placeholder="Buscar por empresa, instância, telefone ou ID..."
                className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-10 pr-3 text-sm outline-none transition focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 dark:border-neutral-800 dark:bg-neutral-950"
              />
            </div>

            <SelectFilter
              name="health"
              defaultValue={healthFilter}
              label="Saúde"
            >
              <option value="all">Todas</option>
              <option value="healthy">Saudável</option>
              <option value="attention">Atenção</option>
              <option value="disconnected">Desconectado</option>
              <option value="restricted">Restrito</option>
              <option value="not_configured">Não configurado</option>
            </SelectFilter>

            <SelectFilter
              name="connection"
              defaultValue={connectionFilter}
              label="Conexão"
            >
              <option value="all">Todas</option>
              <option value="connected">Conectado</option>
              <option value="disconnected">Desconectado</option>
              <option value="error">Erro</option>
              <option value="qrcode">QR Code</option>
              <option value="not_configured">Não configurado</option>
            </SelectFilter>

            <SelectFilter
              name="warmup"
              defaultValue={warmupFilter}
              label="Aquecimento"
            >
              <option value="all">Todos</option>
              <option value="completed">Concluído</option>
              <option value="warming_up">Em aquecimento</option>
              <option value="restricted">Restrito</option>
              <option value="not_started">Pendente</option>
            </SelectFilter>

            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              <button className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600">
                <Filter className="h-4 w-4" />
                Filtrar
              </button>

              <Link
                href="/admin/whatsapp"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <RefreshCw className="h-4 w-4" />
                Limpar
              </Link>
            </div>
          </form>
        </details>

        {filteredSummaries.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-neutral-300 bg-white p-10 text-center dark:border-neutral-700 dark:bg-neutral-900">
            <WifiOff className="mx-auto h-10 w-10 text-neutral-400" />
            <h2 className="mt-4 text-lg font-bold">Nenhuma empresa encontrada</h2>
            <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
              Ajuste os filtros para visualizar outras integrações.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {filteredSummaries.map((summary) => (
              <WhatsAppCompanyCard
                key={summary.company.id}
                summary={summary}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function SelectFilter({
  name,
  defaultValue,
  label,
  children,
}: {
  name: string;
  defaultValue: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <select
        name={name}
        defaultValue={defaultValue}
        className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm outline-none transition focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 dark:border-neutral-800 dark:bg-neutral-950"
      >
        {children}
      </select>
    </label>
  );
}

function WhatsAppCompanyCard({ summary }: { summary: WhatsAppCompanySummary }) {
  const HealthIcon = getHealthIcon(summary.health);
  const usageLimit = Number(summary.settings?.monthly_message_limit || 0);
  const usagePercentage =
    usageLimit > 0
      ? Math.min(Math.round((summary.sentThisMonth / usageLimit) * 100), 100)
      : 0;

  return (
    <article className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-md dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-orange-500/30">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-black tracking-tight text-neutral-950 dark:text-neutral-50">
            {summary.company.name}
          </h3>

          <p className="mt-1 truncate text-sm text-neutral-500 dark:text-neutral-400">
            {summary.instance?.phone || summary.company.whatsapp || "Sem número"}
          </p>
        </div>

        <Badge className={getHealthClass(summary.health)} icon={HealthIcon}>
          {getHealthLabel(summary.health)}
        </Badge>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <InfoBox
          label="Conexão"
          value={getConnectionLabel(summary.instance?.status)}
        />
        <InfoBox
          label="Uso mensal"
          value={`${summary.sentThisMonth}/${usageLimit}`}
        />
        <InfoBox label="Falhas 24h" value={String(summary.failed24h)} />
      </div>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
        <div
          className="h-full rounded-full bg-orange-500 transition-all"
          style={{ width: `${usagePercentage}%` }}
        />
      </div>

      <details className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs font-bold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
          Detalhes da integração
          <ChevronDown className="h-4 w-4" />
        </summary>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <InfoBox
            label="Instância"
            value={summary.instance?.instance_name || "Não criada"}
          />
          <InfoBox
            label="Aquecimento"
            value={getWarmupLabel(summary.instance?.warmup_status)}
          />
          <InfoBox
            label="Saudação"
            value={summary.settings?.greeting_enabled ? "Ativa" : "Desativada"}
          />
          <InfoBox
            label="Último envio"
            value={formatDateTime(summary.lastMessageAt)}
          />
        </div>

        {summary.instance?.last_error && (
          <p className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
            {summary.instance.last_error}
          </p>
        )}
      </details>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <Link
          href={`/admin/whatsapp/${summary.company.id}`}
          className="inline-flex h-10 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
        >
          Abrir detalhes
        </Link>

        <Link
          href={`/admin/empresas/${summary.company.id}`}
          className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
        >
          Empresa
        </Link>
      </div>
    </article>
  );
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
      <p className="text-xs text-neutral-500 dark:text-neutral-400">{label}</p>
      <p className="mt-1 truncate text-sm font-bold text-neutral-950 dark:text-neutral-50">
        {value}
      </p>
    </div>
  );
}

function Badge({
  children,
  icon: Icon,
  className,
}: {
  children: ReactNode;
  icon: LucideIcon;
  className: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${className}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {children}
    </span>
  );
}

function StatCard({
  title,
  value,
  description,
  icon: Icon,
  color,
  bg,
}: {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
  color: string;
  bg: string;
}) {
  return (
    <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
            {title}
          </p>
          <h2 className="mt-3 text-3xl font-black tracking-tight text-neutral-950 dark:text-neutral-50">
            {value}
          </h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-500">
            {description}
          </p>
        </div>
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${bg}`}>
          <Icon className={`h-5 w-5 ${color}`} />
        </div>
      </div>
    </div>
  );
}
