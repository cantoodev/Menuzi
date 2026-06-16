"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  Eye,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  UserRound,
  Users,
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

type Customer = {
  id: string;
  company_id: string;
  name: string;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  number: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  reference: string | null;
  notes: string | null;
  active: boolean;
  created_at: string;
};

function normalizePhone(value: string) {
  return value.replace(/\D/g, "");
}

function normalizeZipCode(value: string) {
  return value.replace(/\D/g, "");
}

function getFullAddress(customer: Customer) {
  if (!customer.address) return "Endereço não informado";

  const firstLine = `${customer.address}${
    customer.number ? `, ${customer.number}` : ""
  }`;

  const secondLine = [
    customer.neighborhood,
    customer.city,
    customer.state,
  ]
    .filter(Boolean)
    .join(" - ");

  const zipLine = customer.zip_code ? `CEP: ${customer.zip_code}` : "";

  return [firstLine, secondLine, zipLine].filter(Boolean).join(" • ");
}

function getWhatsappLink(customer: Customer) {
  if (!customer.whatsapp) return null;

  return `https://wa.me/${customer.whatsapp}`;
}

export default function ClientesPage() {
  const supabase = useMemo(() => createClient(), []);

  const [companyId, setCompanyId] = useState<string | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);

  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");

  const [address, setAddress] = useState("");
  const [number, setNumber] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [stateUf, setStateUf] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  const [search, setSearch] = useState("");
  const [createCustomerModalOpen, setCreateCustomerModalOpen] = useState(false);

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null
  );
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(
    null
  );

  const [loading, setLoading] = useState(true);

  const getCustomers = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("customers")
        .select("*")
        .eq("company_id", currentCompanyId)
        .eq("active", true)
        .order("created_at", { ascending: false });

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as Customer[];
    },
    [supabase]
  );

  const loadPageData = useCallback(async () => {
    setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    const currentCompanyId = data?.[0]?.company_id;

    if (!currentCompanyId) {
      toast.error("Empresa não encontrada.");
      setLoading(false);
      return;
    }

    const customersData = await getCustomers(currentCompanyId);

    setCompanyId(currentCompanyId);
    setCustomers(customersData);
    setLoading(false);
  }, [getCustomers, supabase]);

  function clearForm() {
    setName("");
    setWhatsapp("");
    setEmail("");
    setAddress("");
    setNumber("");
    setNeighborhood("");
    setCity("");
    setStateUf("");
    setZipCode("");
    setReference("");
    setNotes("");
  }

  async function handleCreateCustomer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    if (!name.trim()) {
      toast.warning("Informe o nome do cliente.");
      return;
    }

    const formattedWhatsapp = normalizePhone(whatsapp);
    const formattedZipCode = normalizeZipCode(zipCode);

    if (formattedWhatsapp && formattedWhatsapp.length < 10) {
      toast.warning("Informe um WhatsApp válido com DDD.");
      return;
    }

    const { error } = await supabase.from("customers").insert({
      company_id: companyId,
      name: name.trim(),
      whatsapp: formattedWhatsapp || null,
      email: email.trim() || null,
      address: address.trim() || null,
      number: number.trim() || null,
      neighborhood: neighborhood.trim() || null,
      city: city.trim() || null,
      state: stateUf.trim().toUpperCase() || null,
      zip_code: formattedZipCode || null,
      reference: reference.trim() || null,
      notes: notes.trim() || null,
      active: true,
    });

    if (error) {
      toast.error(error.message);
      return;
    }

    const customersData = await getCustomers(companyId);

    clearForm();
    setCreateCustomerModalOpen(false);
    setCustomers(customersData);

    toast.success("Cliente cadastrado com sucesso!");
  }

  async function handleDeleteCustomer() {
    if (!companyId || !customerToDelete) return;

    const { error } = await supabase
      .from("customers")
      .update({ active: false })
      .eq("id", customerToDelete.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    const customersData = await getCustomers(companyId);

    setCustomerToDelete(null);
    setCustomers(customersData);

    toast.success("Cliente removido com sucesso!");
  }

  function handleOpenCreateCustomerModal() {
    clearForm();
    setCreateCustomerModalOpen(true);
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadPageData();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadPageData]);

  const filteredCustomers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const normalizedPhoneSearch = normalizePhone(search);

    if (!normalizedSearch) return customers;

    return customers.filter((customer) => {
      const fullAddress = getFullAddress(customer).toLowerCase();

      return (
        customer.name.toLowerCase().includes(normalizedSearch) ||
        customer.email?.toLowerCase().includes(normalizedSearch) ||
        customer.whatsapp?.includes(normalizedPhoneSearch) ||
        fullAddress.includes(normalizedSearch)
      );
    });
  }, [customers, search]);

  const customersWithWhatsapp = customers.filter(
    (customer) => customer.whatsapp
  ).length;

  const customersWithAddress = customers.filter(
    (customer) => customer.address
  ).length;

  const stats = [
    {
      title: "Clientes ativos",
      value: String(customers.length),
      icon: Users,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      title: "Com WhatsApp",
      value: String(customersWithWhatsapp),
      icon: MessageCircle,
      color: "text-green-600 dark:text-green-400",
      bg: "bg-green-50 dark:bg-green-500/10",
    },
    {
      title: "Com endereço",
      value: String(customersWithAddress),
      icon: MapPin,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-500/10",
    },
    {
      title: "Resultados",
      value: String(filteredCustomers.length),
      icon: Search,
      color: "text-purple-600 dark:text-purple-400",
      bg: "bg-purple-50 dark:bg-purple-500/10",
    },
  ];

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <PageHeader
          title="Clientes"
          description="Cadastre clientes, endereços, contatos e observações para delivery, fidelidade e pedidos futuros."
        />

        <button
          type="button"
          onClick={handleOpenCreateCustomerModal}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
        >
          <Plus className="h-4 w-4" />
          Novo cliente
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900"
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

      <div className="mt-6">
        <ContentCard
          title="Clientes cadastrados"
          description="Busque por nome, WhatsApp, e-mail ou endereço."
        >
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-neutral-300 bg-white px-3 py-2 dark:border-neutral-700 dark:bg-neutral-950">
            <Search className="h-4 w-4 text-neutral-400" />

            <input
              type="text"
              placeholder="Buscar cliente..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50 dark:placeholder:text-neutral-500"
            />
          </div>

          {filteredCustomers.length === 0 ? (
            <EmptyState
              icon={UserRound}
              title="Nenhum cliente encontrado"
              description="Cadastre clientes ou ajuste sua busca para encontrar resultados."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
              <div className="hidden grid-cols-[1.2fr_90px_1.5fr_120px_90px] gap-4 border-b border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 md:grid">
                <span>Cliente</span>
                <span className="text-center">WhatsApp</span>
                <span>Endereço</span>
                <span>Cadastrado</span>
                <span className="text-right">Ações</span>
              </div>

              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {filteredCustomers.map((customer) => {
                  const whatsappLink = getWhatsappLink(customer);

                  return (
                    <div
                      key={customer.id}
                      className="grid gap-4 p-4 md:grid-cols-[1.2fr_90px_1.5fr_120px_90px] md:items-center"
                    >
                      <div>
                        <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                          {customer.name}
                        </p>

                        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                          {customer.email || "Sem e-mail"}
                        </p>
                      </div>

                      <div className="md:text-center">
                        <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                          WhatsApp
                        </p>

                        {whatsappLink ? (
                          <a
                            href={whatsappLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-green-50 text-green-600 transition hover:bg-green-100 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
                            title="Abrir WhatsApp"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </a>
                        ) : (
                          <span
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-100 text-neutral-400 dark:bg-neutral-900 dark:text-neutral-600"
                            title="WhatsApp não informado"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </span>
                        )}
                      </div>

                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                          Endereço
                        </p>

                        <p className="line-clamp-2 text-sm text-neutral-600 dark:text-neutral-300">
                          {getFullAddress(customer)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                          Cadastrado
                        </p>

                        <p className="text-sm text-neutral-600 dark:text-neutral-300">
                          {new Date(customer.created_at).toLocaleDateString(
                            "pt-BR"
                          )}
                        </p>
                      </div>

                      <div className="flex gap-2 md:justify-end">
                        <button
                          type="button"
                          onClick={() => setSelectedCustomer(customer)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-blue-600 transition hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/10"
                          title="Ver detalhes"
                          aria-label={`Ver detalhes de ${customer.name}`}
                        >
                          <Eye className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setCustomerToDelete(customer)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                          title="Remover cliente"
                          aria-label={`Remover cliente ${customer.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </ContentCard>
      </div>

      <Dialog
        open={createCustomerModalOpen}
        onOpenChange={(open) => {
          setCreateCustomerModalOpen(open);

          if (!open) {
            clearForm();
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50 sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Novo cliente</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Cadastre os dados principais do cliente para agilizar atendimentos
              e entregas.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateCustomer} className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Nome do cliente
              </label>

              <input
                type="text"
                placeholder="Ex: João Silva"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  WhatsApp
                </label>

                <input
                  type="text"
                  placeholder="Ex: 5531975433150"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  E-mail
                </label>

                <input
                  type="email"
                  placeholder="Ex: cliente@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>
            </div>

            <div className="border-t border-neutral-200 pt-4 dark:border-neutral-800">
              <div className="mb-3 flex items-center gap-2">
                <MapPin className="h-4 w-4 text-orange-500" />

                <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  Endereço do cliente
                </p>
              </div>

              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Endereço
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: Rua das Flores"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Número
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: 100"
                      value={number}
                      onChange={(e) => setNumber(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Bairro
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: Centro"
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Cidade
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: Belo Horizonte"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Estado
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: MG"
                      maxLength={2}
                      value={stateUf}
                      onChange={(e) =>
                        setStateUf(e.target.value.toUpperCase())
                      }
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm uppercase text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      CEP
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: 30140071"
                      value={zipCode}
                      onChange={(e) => setZipCode(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Referência
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: Próximo à padaria"
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Observações
              </label>

              <textarea
                placeholder="Ex: Cliente prefere entrega sem contato, costuma pedir à noite..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
            </div>

            <DialogFooter>
              <button
                type="button"
                onClick={() => {
                  setCreateCustomerModalOpen(false);
                  clearForm();
                }}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                <Plus className="h-4 w-4" />
                Cadastrar cliente
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!selectedCustomer}
        onOpenChange={(open) => {
          if (!open) setSelectedCustomer(null);
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Detalhes do cliente</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Dados cadastrados para atendimento, delivery e histórico futuro.
            </DialogDescription>
          </DialogHeader>

          {selectedCustomer && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Cliente
                </p>

                <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
                  {selectedCustomer.name}
                </p>

                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  {selectedCustomer.email || "Sem e-mail"}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    WhatsApp
                  </p>

                  <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
                    {selectedCustomer.whatsapp || "Não informado"}
                  </p>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Cadastrado em
                  </p>

                  <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
                    {new Date(selectedCustomer.created_at).toLocaleDateString(
                      "pt-BR"
                    )}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Endereço
                </p>

                <p className="mt-1 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  {getFullAddress(selectedCustomer)}
                </p>

                {selectedCustomer.reference && (
                  <p className="mt-2 text-sm text-orange-600 dark:text-orange-400">
                    Referência: {selectedCustomer.reference}
                  </p>
                )}
              </div>

              {selectedCustomer.notes && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Observações
                  </p>

                  <p className="mt-1 text-sm leading-6 text-neutral-700 dark:text-neutral-300">
                    {selectedCustomer.notes}
                  </p>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <button
              type="button"
              onClick={() => setSelectedCustomer(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              Fechar
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!customerToDelete}
        onOpenChange={(open) => {
          if (!open) setCustomerToDelete(null);
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Remover cliente</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Tem certeza que deseja remover este cliente? O registro ficará
              oculto da lista, mas poderá ser preservado para histórico futuro.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="font-semibold text-neutral-950 dark:text-neutral-50">
              {customerToDelete?.name}
            </p>

            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              {customerToDelete?.whatsapp || "Sem WhatsApp cadastrado"}
            </p>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setCustomerToDelete(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            <button
              type="button"
              onClick={handleDeleteCustomer}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Remover cliente
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}