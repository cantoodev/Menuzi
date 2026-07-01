"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  AlertTriangle,
  CircleDollarSign,
  Clock,
  MapPin,
  PackageCheck,
  Plus,
  Radar,
  Route,
  Trash2,
  Truck,
} from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/layout/page-header";
import { ContentCard } from "@/components/layout/content-card";
import { EmptyState } from "@/components/layout/empty-state";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Company = {
  id: string;
  address: string | null;
  number: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  latitude: number | null;
  longitude: number | null;
};

type DeliveryRadiusRule = {
  id: string;
  company_id: string;
  name: string;
  min_distance_km: number;
  max_distance_km: number;
  delivery_fee: number;
  minimum_order: number;
  estimated_time: string | null;
  active: boolean;
  created_at: string;
};

function parseCurrency(value: string) {
  const normalizedValue = value.replace(",", ".");
  const numberValue = Number(normalizedValue);

  if (Number.isNaN(numberValue)) {
    return null;
  }

  return numberValue;
}

function formatMoney(value: number) {
  return Number(value).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function getDeliveryRuleByDistance(
  rules: DeliveryRadiusRule[],
  distance: number
) {
  return rules.find((rule) => {
    const minDistance = Number(rule.min_distance_km);
    const maxDistance = Number(rule.max_distance_km);

    return distance >= minDistance && distance <= maxDistance;
  });
}

export default function DeliveryPage() {
  const supabase = useMemo(() => createClient(), []);

  const [simulationDistance, setSimulationDistance] = useState("");

  const [company, setCompany] = useState<Company | null>(null);
  const [rules, setRules] = useState<DeliveryRadiusRule[]>([]);

  const [name, setName] = useState("");
  const [minDistanceKm, setMinDistanceKm] = useState("");
  const [maxDistanceKm, setMaxDistanceKm] = useState("");
  const [deliveryFee, setDeliveryFee] = useState("");
  const [minimumOrder, setMinimumOrder] = useState("");
  const [estimatedTime, setEstimatedTime] = useState("");

  const [ruleToDelete, setRuleToDelete] =
    useState<DeliveryRadiusRule | null>(null);

  const [loading, setLoading] = useState(true);
  const [updatingCoordinates, setUpdatingCoordinates] = useState(false);

  const getDeliveryRules = useCallback(
    async (companyId: string) => {
      const { data, error } = await supabase
        .from("delivery_radius_rules")
        .select("*")
        .eq("company_id", companyId)
        .eq("active", true)
        .order("min_distance_km", { ascending: true });

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as DeliveryRadiusRule[];
    },
    [supabase]
  );

  const getCompanyData = useCallback(async () => {
    setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      return;
    }

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (profileError) {
      toast.error(profileError.message);
      setLoading(false);
      return;
    }

    const companyId = profileData?.[0]?.company_id;

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      setLoading(false);
      return;
    }

    const { data: companyData, error: companyError } = await supabase
      .from("companies")
      .select(
        "id, address, number, neighborhood, city, state, zip_code, latitude, longitude"
      )
      .eq("id", companyId)
      .limit(1);

    if (companyError) {
      toast.error(companyError.message);
      setLoading(false);
      return;
    }

    const currentCompany = (companyData?.[0] || null) as Company | null;
    const deliveryRulesData = currentCompany
      ? await getDeliveryRules(currentCompany.id)
      : [];

    setCompany(currentCompany);
    setRules(deliveryRulesData);
    setLoading(false);
  }, [getDeliveryRules, supabase]);

  const refreshDeliveryRules = useCallback(
    async (companyId: string) => {
      const deliveryRulesData = await getDeliveryRules(companyId);
      setRules(deliveryRulesData);
    },
    [getDeliveryRules]
  );

  function getFullAddress() {
    if (!company?.address) {
      return "Endereço do estabelecimento não configurado.";
    }

    const firstLine = `${company.address}${
      company.number ? `, ${company.number}` : ""
    }`;

    const secondLine = [company.neighborhood, company.city, company.state]
      .filter(Boolean)
      .join(" - ");

    const zipCodeLine = company.zip_code ? `CEP: ${company.zip_code}` : "";

    return [firstLine, secondLine, zipCodeLine].filter(Boolean).join(" • ");
  }

  async function handleCreateRule(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!company) {
      toast.error("Empresa não encontrada.");
      return;
    }

    if (!name.trim()) {
      toast.warning("Informe o nome da faixa de entrega.");
      return;
    }

    const formattedMinDistance = parseCurrency(minDistanceKm);
    const formattedMaxDistance = parseCurrency(maxDistanceKm);
    const formattedDeliveryFee = parseCurrency(deliveryFee);
    const formattedMinimumOrder = parseCurrency(minimumOrder || "0");

    if (formattedMinDistance === null || formattedMinDistance < 0) {
      toast.warning("Informe uma distância mínima válida.");
      return;
    }

    if (formattedMaxDistance === null || formattedMaxDistance <= 0) {
      toast.warning("Informe uma distância máxima válida.");
      return;
    }

    if (formattedMaxDistance <= formattedMinDistance) {
      toast.warning("A distância máxima precisa ser maior que a mínima.");
      return;
    }

    if (formattedDeliveryFee === null || formattedDeliveryFee < 0) {
      toast.warning("Informe uma taxa de entrega válida.");
      return;
    }

    if (formattedMinimumOrder === null || formattedMinimumOrder < 0) {
      toast.warning("Informe um pedido mínimo válido.");
      return;
    }

    const hasOverlap = rules.some((rule) => {
      const ruleMin = Number(rule.min_distance_km);
      const ruleMax = Number(rule.max_distance_km);

      return formattedMinDistance < ruleMax && formattedMaxDistance > ruleMin;
    });

    if (hasOverlap) {
      toast.warning(
        "Essa faixa de distância entra em conflito com uma regra já cadastrada."
      );
      return;
    }

    const { error } = await supabase.from("delivery_radius_rules").insert({
      company_id: company.id,
      name: name.trim(),
      min_distance_km: formattedMinDistance,
      max_distance_km: formattedMaxDistance,
      delivery_fee: formattedDeliveryFee,
      minimum_order: formattedMinimumOrder,
      estimated_time: estimatedTime.trim() || null,
      active: true,
    });

    if (error) {
      toast.error(error.message);
      return;
    }

    setName("");
    setMinDistanceKm("");
    setMaxDistanceKm("");
    setDeliveryFee("");
    setMinimumOrder("");
    setEstimatedTime("");

    await refreshDeliveryRules(company.id);

    toast.success("Regra de entrega cadastrada com sucesso!");
  }

  async function handleDeleteRule() {
    if (!company || !ruleToDelete) return;

    const { error } = await supabase
      .from("delivery_radius_rules")
      .update({ active: false })
      .eq("id", ruleToDelete.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    setRuleToDelete(null);

    await refreshDeliveryRules(company.id);

    toast.success("Regra de entrega removida!");
  }

  async function handleUpdateCompanyCoordinates() {
    if (!company) {
      toast.error("Empresa não encontrada.");
      return;
    }

    setUpdatingCoordinates(true);

    try {
      const response = await fetch("/api/delivery/geocode-company", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          companyId: company.id,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        toast.error(
          result.error || "Não foi possível atualizar as coordenadas."
        );
        return;
      }

      toast.success("Coordenadas da loja atualizadas com sucesso!");

      await getCompanyData();
    } catch {
      toast.error("Não foi possível atualizar as coordenadas.");
    } finally {
      setUpdatingCoordinates(false);
    }
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void getCompanyData();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [getCompanyData]);

  const maxDeliveryRadius = useMemo(() => {
    if (rules.length === 0) return 0;

    return Math.max(...rules.map((rule) => Number(rule.max_distance_km)));
  }, [rules]);

  const averageDeliveryFee = useMemo(() => {
    if (rules.length === 0) return 0;

    const total = rules.reduce((acc, rule) => {
      return acc + Number(rule.delivery_fee);
    }, 0);

    return total / rules.length;
  }, [rules]);

  const simulatedDistance = useMemo(() => {
    if (!simulationDistance.trim()) return null;

    const parsedDistance = Number(simulationDistance.replace(",", "."));

    if (Number.isNaN(parsedDistance) || parsedDistance < 0) {
      return null;
    }

    return parsedDistance;
  }, [simulationDistance]);

  const simulatedRule = useMemo(() => {
    if (simulatedDistance === null) return null;

    return getDeliveryRuleByDistance(rules, simulatedDistance);
  }, [simulatedDistance, rules]);

  const isSimulationOutsideArea =
    simulatedDistance !== null && !simulatedRule && rules.length > 0;

  const hasAddressConfigured = Boolean(
    company?.address && company.city && company.state
  );

  const hasCoordinatesConfigured = Boolean(
    company?.latitude && company?.longitude
  );

  const stats = [
    {
      title: "Faixas ativas",
      value: String(rules.length),
      icon: Radar,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      title: "Raio máximo",
      value: `${maxDeliveryRadius.toLocaleString("pt-BR")} km`,
      icon: Route,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-500/10",
    },
    {
      title: "Taxa média",
      value: formatMoney(averageDeliveryFee),
      icon: CircleDollarSign,
      color: "text-green-600 dark:text-green-400",
      bg: "bg-green-50 dark:bg-green-500/10",
    },
    {
      title: "Origem",
      value: hasAddressConfigured ? "Configurada" : "Pendente",
      icon: MapPin,
      color: hasAddressConfigured
        ? "text-green-600 dark:text-green-400"
        : "text-red-600 dark:text-red-400",
      bg: hasAddressConfigured
        ? "bg-green-50 dark:bg-green-500/10"
        : "bg-red-50 dark:bg-red-500/10",
    },
  ];

  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden">
      <PageHeader
        title="Delivery"
        description="Configure faixas de entrega por raio, taxa de frete, pedido mínimo e tempo estimado."
      />

      <div className="grid min-w-0 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                    {stat.title}
                  </p>

                  <h2 className="mt-3 text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                    {loading ? "..." : stat.value}
                  </h2>
                </div>

                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.bg}`}
                >
                  <Icon className={`h-5 w-5 ${stat.color}`} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {!hasAddressConfigured && !loading && (
        <div className="mt-6 rounded-2xl border border-orange-200 bg-orange-50 p-5 dark:border-orange-500/20 dark:bg-orange-500/10">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-neutral-950">
              <AlertTriangle className="h-5 w-5 text-orange-500" />
            </div>

            <div>
              <h2 className="font-semibold text-neutral-950 dark:text-neutral-50">
                Endereço do estabelecimento pendente
              </h2>

              <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                Configure o endereço da loja em <strong>Configurações</strong>.
                Ele será usado como ponto de origem para calcular o delivery por
                raio.
              </p>
            </div>
          </div>
        </div>
      )}

      {hasAddressConfigured && !hasCoordinatesConfigured && !loading && (
        <div className="mt-6 rounded-2xl border border-blue-200 bg-blue-50 p-5 dark:border-blue-500/20 dark:bg-blue-500/10">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-neutral-950">
              <MapPin className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>

            <div>
              <h2 className="font-semibold text-neutral-950 dark:text-neutral-50">
                Coordenadas da loja pendentes
              </h2>

              <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                O endereço já está configurado. Clique em{" "}
                <strong>Atualizar coordenadas</strong> no card de endereço para
                otimizar o cálculo do frete.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 grid min-w-0 gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
        <div className="min-w-0 space-y-6">
          <ContentCard
            title="Nova faixa de entrega"
            description="Defina uma faixa de distância, taxa de entrega, pedido mínimo e tempo estimado."
          >
            <form onSubmit={handleCreateRule} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Nome da faixa
                </label>

                <input
                  type="text"
                  placeholder="Ex: Próximo, Médio, Longe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-11 w-full min-w-0 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Distância mínima (km)
                  </label>

                  <input
                    type="text"
                    placeholder="Ex: 0"
                    value={minDistanceKm}
                    onChange={(e) => setMinDistanceKm(e.target.value)}
                    className="h-11 w-full min-w-0 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    required
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Distância máxima (km)
                  </label>

                  <input
                    type="text"
                    placeholder="Ex: 2"
                    value={maxDistanceKm}
                    onChange={(e) => setMaxDistanceKm(e.target.value)}
                    className="h-11 w-full min-w-0 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    required
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Taxa de entrega
                  </label>

                  <input
                    type="text"
                    placeholder="Ex: 5,00"
                    value={deliveryFee}
                    onChange={(e) => setDeliveryFee(e.target.value)}
                    className="h-11 w-full min-w-0 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    required
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Pedido mínimo
                  </label>

                  <input
                    type="text"
                    placeholder="Ex: 20,00"
                    value={minimumOrder}
                    onChange={(e) => setMinimumOrder(e.target.value)}
                    className="h-11 w-full min-w-0 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Tempo estimado
                </label>

                <input
                  type="text"
                  placeholder="Ex: 30 a 45 min"
                  value={estimatedTime}
                  onChange={(e) => setEstimatedTime(e.target.value)}
                  className="h-11 w-full min-w-0 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <button
                type="submit"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 sm:w-auto"
              >
                <Plus className="h-4 w-4" />
                Cadastrar faixa
              </button>
            </form>
          </ContentCard>

          <ContentCard
            title="Faixas cadastradas"
            description="Regras ativas usadas para calcular o frete por distância."
          >
            {rules.length === 0 ? (
              <EmptyState
                icon={Truck}
                title="Nenhuma faixa cadastrada"
                description="Cadastre faixas de entrega para definir taxas por distância."
              />
            ) : (
              <div className="min-w-0 overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <div className="hidden grid-cols-[minmax(0,1.2fr)_minmax(96px,130px)_minmax(80px,120px)_minmax(80px,120px)_minmax(80px,120px)_56px] gap-4 border-b border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 lg:grid">
                  <span>Faixa</span>
                  <span>Distância</span>
                  <span className="text-right">Taxa</span>
                  <span className="text-right">Mínimo</span>
                  <span>Tempo</span>
                  <span className="text-right">Ações</span>
                </div>

                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {rules.map((rule) => (
                    <div
                      key={rule.id}
                      className="grid min-w-0 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_minmax(96px,130px)_minmax(80px,120px)_minmax(80px,120px)_minmax(80px,120px)_56px] lg:items-center"
                    >
                      <div className="min-w-0 sm:col-span-2 lg:col-span-1">
                        <p className="truncate font-semibold text-neutral-950 dark:text-neutral-50">
                          {rule.name}
                        </p>

                        <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                          Regra ativa
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 lg:hidden">
                          Distância
                        </p>

                        <p className="text-sm text-neutral-600 dark:text-neutral-300">
                          {Number(rule.min_distance_km).toLocaleString("pt-BR")}{" "}
                          até{" "}
                          {Number(rule.max_distance_km).toLocaleString("pt-BR")}{" "}
                          km
                        </p>
                      </div>

                      <div className="md:text-right">
                        <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 lg:hidden">
                          Taxa
                        </p>

                        <p className="font-semibold text-green-600 dark:text-green-400">
                          {formatMoney(rule.delivery_fee)}
                        </p>
                      </div>

                      <div className="md:text-right">
                        <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 lg:hidden">
                          Pedido mínimo
                        </p>

                        <p className="text-sm text-neutral-600 dark:text-neutral-300">
                          {formatMoney(rule.minimum_order)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 lg:hidden">
                          Tempo
                        </p>

                        <p className="text-sm text-neutral-600 dark:text-neutral-300">
                          {rule.estimated_time || "Não informado"}
                        </p>
                      </div>

                      <div className="md:text-right">
                        <button
                          type="button"
                          onClick={() => setRuleToDelete(rule)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                          title="Remover faixa"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </ContentCard>
        </div>

        <div className="min-w-0 space-y-6 2xl:sticky 2xl:top-24 2xl:self-start">
          <ContentCard
            title="Simular frete"
            description="Digite uma distância em km para testar qual faixa será aplicada."
          >
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Distância do cliente
                </label>

                <div className="flex min-w-0 items-center gap-2">
                  <input
                    type="text"
                    placeholder="Ex: 3,5"
                    value={simulationDistance}
                    onChange={(e) => setSimulationDistance(e.target.value)}
                    className="h-11 w-full min-w-0 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  />

                  <span className="shrink-0 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm font-medium text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400">
                    km
                  </span>
                </div>

                <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                  Essa simulação usa as mesmas faixas de distância cadastradas.
                </p>
              </div>

              {!simulationDistance.trim() && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                      <Route className="h-5 w-5 text-orange-500" />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        Aguardando distância
                      </p>

                      <p className="mt-1 break-words text-sm text-neutral-500 dark:text-neutral-400">
                        Informe uma distância para visualizar taxa, pedido
                        mínimo e tempo estimado.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {simulationDistance.trim() && simulatedDistance === null && (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-500/20 dark:bg-red-500/10">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />

                    <div>
                      <p className="text-sm font-semibold text-red-700 dark:text-red-400">
                        Distância inválida
                      </p>

                      <p className="mt-1 text-sm text-red-600 dark:text-red-300">
                        Informe um número válido. Exemplo: 3,5.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {simulatedRule && simulatedDistance !== null && (
                <div className="rounded-2xl border border-green-200 bg-green-50 p-4 dark:border-green-500/20 dark:bg-green-500/10">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-neutral-950">
                      <PackageCheck className="h-5 w-5 text-green-600 dark:text-green-400" />
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-green-700 dark:text-green-400">
                        Entrega disponível
                      </p>

                      <p className="mt-1 text-sm text-green-700 dark:text-green-300">
                        {simulatedDistance.toLocaleString("pt-BR")} km entra na
                        faixa <strong>{simulatedRule.name}</strong>.
                      </p>

                      <div className="mt-4 grid gap-2">
                        <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-sm dark:bg-neutral-950">
                          <span className="text-neutral-500 dark:text-neutral-400">
                            Taxa
                          </span>

                          <span className="font-semibold text-green-700 dark:text-green-400">
                            {formatMoney(simulatedRule.delivery_fee)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-sm dark:bg-neutral-950">
                          <span className="text-neutral-500 dark:text-neutral-400">
                            Pedido mínimo
                          </span>

                          <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                            {formatMoney(simulatedRule.minimum_order)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-sm dark:bg-neutral-950">
                          <span className="text-neutral-500 dark:text-neutral-400">
                            Tempo estimado
                          </span>

                          <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                            {simulatedRule.estimated_time || "Não informado"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {isSimulationOutsideArea && simulatedDistance !== null && (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-500/20 dark:bg-red-500/10">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-neutral-950">
                      <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-red-700 dark:text-red-400">
                        Fora da área de entrega
                      </p>

                      <p className="mt-1 text-sm text-red-600 dark:text-red-300">
                        Nenhuma faixa cadastrada atende{" "}
                        {simulatedDistance.toLocaleString("pt-BR")} km.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {rules.length === 0 && (
                <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
                  <p className="text-sm font-semibold text-orange-700 dark:text-orange-400">
                    Nenhuma faixa cadastrada
                  </p>

                  <p className="mt-1 text-sm text-orange-700 dark:text-orange-300">
                    Cadastre ao menos uma faixa para conseguir simular o frete.
                  </p>
                </div>
              )}
            </div>
          </ContentCard>

          <ContentCard
            title="Endereço de origem"
            description="Local usado como base para cálculo da distância."
          >
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                  <MapPin className="h-5 w-5 text-orange-500" />
                </div>

                <div className="min-w-0">
                  <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    Estabelecimento
                  </p>

                  <p className="mt-1 break-words text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                    {getFullAddress()}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    Coordenadas da loja
                  </p>

                  <p className="mt-1 break-words text-sm text-neutral-500 dark:text-neutral-400">
                    {hasCoordinatesConfigured
                      ? `Latitude: ${company?.latitude} • Longitude: ${company?.longitude}`
                      : "Ainda não configuradas."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleUpdateCompanyCoordinates}
                  disabled={updatingCoordinates || !hasAddressConfigured}
                  className="inline-flex h-10 w-full shrink-0 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {updatingCoordinates
                    ? "Atualizando..."
                    : hasCoordinatesConfigured
                      ? "Atualizar coordenadas"
                      : "Gerar coordenadas"}
                </button>
              </div>
            </div>
          </ContentCard>

          <ContentCard
            title="Como funcionará"
            description="Fluxo planejado para o cálculo automático do delivery."
          >
            <div className="space-y-3">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <div className="flex items-center gap-3">
                  <MapPin className="h-5 w-5 text-orange-500" />

                  <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    1. Coordenadas do restaurante
                  </p>
                </div>

                <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                  O endereço da loja é convertido em latitude e longitude para
                  evitar consultas repetidas no cálculo do frete.
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <div className="flex items-center gap-3">
                  <Route className="h-5 w-5 text-orange-500" />

                  <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    2. Distância do cliente
                  </p>
                </div>

                <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                  O cliente informa o endereço e o sistema calcula a distância
                  até o restaurante usando rota de carro.
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <div className="flex items-center gap-3">
                  <PackageCheck className="h-5 w-5 text-orange-500" />

                  <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    3. Taxa aplicada
                  </p>
                </div>

                <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                  A taxa é definida automaticamente conforme a faixa de raio
                  cadastrada.
                </p>
              </div>
            </div>
          </ContentCard>

          <ContentCard
            title="Exemplo de faixas"
            description="Sugestão simples para começar."
          >
            <div className="space-y-2">
              {[
                "0 até 2 km → R$ 5,00",
                "2 até 5 km → R$ 8,00",
                "5 até 8 km → R$ 12,00",
                "Acima do maior raio → fora da área",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 rounded-xl bg-neutral-50 px-3 py-2 text-sm text-neutral-600 dark:bg-neutral-950 dark:text-neutral-300"
                >
                  <Clock className="h-4 w-4 text-orange-500" />
                  {item}
                </div>
              ))}
            </div>
          </ContentCard>
        </div>
      </div>

      <Dialog
        open={!!ruleToDelete}
        onOpenChange={(open) => {
          if (!open) setRuleToDelete(null);
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Remover faixa de entrega</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Tem certeza que deseja remover esta faixa? Ela não será mais usada
              no cálculo do frete.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="font-semibold text-neutral-950 dark:text-neutral-50">
              {ruleToDelete?.name}
            </p>

            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              {ruleToDelete
                ? `${Number(ruleToDelete.min_distance_km).toLocaleString(
                    "pt-BR"
                  )} até ${Number(ruleToDelete.max_distance_km).toLocaleString(
                    "pt-BR"
                  )} km • ${formatMoney(ruleToDelete.delivery_fee)}`
                : ""}
            </p>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setRuleToDelete(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            <button
              type="button"
              onClick={handleDeleteRule}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Remover faixa
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}