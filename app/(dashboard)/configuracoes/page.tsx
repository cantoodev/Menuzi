"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Globe2,
  Image,
  Info,
  MapPin,
  MessageSquareText,
  Palette,
  ReceiptText,
  Save,
  Settings,
  Store,
  Timer,
} from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/layout/page-header";
import { ContentCard } from "@/components/layout/content-card";

type Company = {
  id: string;
  name: string;
  description: string | null;
  whatsapp: string | null;
  slug: string | null;
  brand_color: string | null;
  menu_theme: string | null;
  menu_layout: string | null;
  address: string | null;
  number: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  opening_time: string | null;
  closing_time: string | null;
  latitude: number | null;
  longitude: number | null;
  logo_url: string | null;
  banner_url: string | null;
  is_store_open: boolean | null;
  average_preparation_time: number | null;
  pickup_minimum_order: number | null;
  public_message: string | null;
  receipt_trade_name: string | null;
  receipt_document: string | null;
  receipt_address: string | null;
  receipt_phone: string | null;
  receipt_footer_message: string | null;
};

export default function ConfiguracoesPage() {
  const supabase = createClient();

  const [company, setCompany] = useState<Company | null>(null);
  const [baseUrl, setBaseUrl] = useState("");

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [slug, setSlug] = useState("");
  const [brandColor, setBrandColor] = useState("#e11d48");

  const [logoUrl, setLogoUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [isStoreOpen, setIsStoreOpen] = useState(true);
  const [averagePreparationTime, setAveragePreparationTime] = useState("30");
  const [pickupMinimumOrder, setPickupMinimumOrder] = useState("");
  const [publicMessage, setPublicMessage] = useState("");

  const [openingTime, setOpeningTime] = useState("");
  const [closingTime, setClosingTime] = useState("");

  const [address, setAddress] = useState("");
  const [number, setNumber] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [stateUf, setStateUf] = useState("");
  const [zipCode, setZipCode] = useState("");

  const [receiptTradeName, setReceiptTradeName] = useState("");
  const [receiptDocument, setReceiptDocument] = useState("");
  const [receiptAddress, setReceiptAddress] = useState("");
  const [receiptPhone, setReceiptPhone] = useState("");
  const [receiptFooterMessage, setReceiptFooterMessage] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const publicMenuUrl = useMemo(() => {
    if (!slug || !baseUrl) return "";

    return `${baseUrl}/cardapio/${slug}`;
  }, [slug, baseUrl]);

  const fullAddressPreview = useMemo(() => {
    const mainAddress = [address, number].filter(Boolean).join(", ");
    const location = [neighborhood, city, stateUf].filter(Boolean).join(" - ");

    return [mainAddress, location].filter(Boolean).join(" · ");
  }, [address, number, neighborhood, city, stateUf]);

  async function getCompanyData() {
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
        `
        id,
        name,
        description,
        whatsapp,
        slug,
        brand_color,
        menu_theme,
        menu_layout,
        address,
        number,
        neighborhood,
        city,
        state,
        zip_code,
        opening_time,
        closing_time,
        latitude,
        longitude,
        logo_url,
        banner_url,
        is_store_open,
        average_preparation_time,
        pickup_minimum_order,
        public_message,
        receipt_trade_name,
        receipt_document,
        receipt_address,
        receipt_phone,
        receipt_footer_message
      `
      )
      .eq("id", companyId)
      .limit(1);

    if (companyError) {
      toast.error(companyError.message);
      setLoading(false);
      return;
    }

    const currentCompany = (companyData?.[0] || null) as Company | null;

    setCompany(currentCompany);

    if (currentCompany) {
      setName(currentCompany.name || "");
      setDescription(currentCompany.description || "");
      setWhatsapp(currentCompany.whatsapp || "");
      setSlug(currentCompany.slug || "");
      setBrandColor(currentCompany.brand_color || "#e11d48");

      setLogoUrl(currentCompany.logo_url || "");
      setBannerUrl(currentCompany.banner_url || "");
      setIsStoreOpen(currentCompany.is_store_open ?? true);
      setAveragePreparationTime(
        currentCompany.average_preparation_time
          ? String(currentCompany.average_preparation_time)
          : "30"
      );
      setPickupMinimumOrder(
        currentCompany.pickup_minimum_order
          ? String(currentCompany.pickup_minimum_order).replace(".", ",")
          : ""
      );
      setPublicMessage(currentCompany.public_message || "");

      setOpeningTime(currentCompany.opening_time?.slice(0, 5) || "");
      setClosingTime(currentCompany.closing_time?.slice(0, 5) || "");

      setAddress(currentCompany.address || "");
      setNumber(currentCompany.number || "");
      setNeighborhood(currentCompany.neighborhood || "");
      setCity(currentCompany.city || "");
      setStateUf(currentCompany.state || "");
      setZipCode(currentCompany.zip_code || "");

      setReceiptTradeName(currentCompany.receipt_trade_name || "");
      setReceiptDocument(currentCompany.receipt_document || "");
      setReceiptAddress(currentCompany.receipt_address || "");
      setReceiptPhone(currentCompany.receipt_phone || "");
      setReceiptFooterMessage(
        currentCompany.receipt_footer_message || "Obrigado pela preferência!"
      );
    }

    setLoading(false);
  }

  function normalizeSlug(value: string) {
    return value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function normalizeWhatsapp(value: string) {
    return value.replace(/\D/g, "");
  }

  function normalizeZipCode(value: string) {
    return value.replace(/\D/g, "");
  }

  function parseMoneyInput(value: string) {
    if (!value.trim()) return null;

    const parsedValue = Number(value.replace(",", "."));

    if (Number.isNaN(parsedValue) || parsedValue < 0) return null;

    return parsedValue;
  }

  function formatMoney(value: number | null | undefined) {
    return Number(value || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();

    if (!company) {
      toast.error("Empresa não encontrada.");
      return;
    }

    if (!name.trim()) {
      toast.warning("Informe o nome da loja.");
      return;
    }

    const formattedSlug = normalizeSlug(slug);

    if (!formattedSlug) {
      toast.warning("Informe um slug válido para o cardápio.");
      return;
    }

    const formattedWhatsapp = normalizeWhatsapp(whatsapp);

    if (formattedWhatsapp && formattedWhatsapp.length < 10) {
      toast.warning("Informe um WhatsApp válido com DDD.");
      return;
    }

    const formattedZipCode = normalizeZipCode(zipCode);
    const formattedReceiptPhone = normalizeWhatsapp(receiptPhone);
    const formattedPickupMinimumOrder = parseMoneyInput(pickupMinimumOrder);
    const formattedAveragePreparationTime = Number(averagePreparationTime || 0);

    if (
      averagePreparationTime &&
      (Number.isNaN(formattedAveragePreparationTime) ||
        formattedAveragePreparationTime < 0)
    ) {
      toast.warning("Informe um tempo médio de preparo válido.");
      return;
    }

    setSaving(true);

    const { data: duplicatedSlug, error: duplicatedSlugError } = await supabase
      .from("companies")
      .select("id")
      .eq("slug", formattedSlug)
      .neq("id", company.id)
      .limit(1);

    if (duplicatedSlugError) {
      toast.error(duplicatedSlugError.message);
      setSaving(false);
      return;
    }

    if (duplicatedSlug && duplicatedSlug.length > 0) {
      toast.warning("Este slug já está sendo usado por outra empresa.");
      setSaving(false);
      return;
    }

    const { data, error } = await supabase
      .from("companies")
      .update({
        name: name.trim(),
        description: description.trim() || null,
        whatsapp: formattedWhatsapp || null,
        slug: formattedSlug,
        brand_color: brandColor || "#e11d48",

        logo_url: logoUrl.trim() || null,
        banner_url: bannerUrl.trim() || null,
        is_store_open: isStoreOpen,
        average_preparation_time: formattedAveragePreparationTime || null,
        pickup_minimum_order: formattedPickupMinimumOrder,
        public_message: publicMessage.trim() || null,

        opening_time: openingTime || null,
        closing_time: closingTime || null,

        address: address.trim() || null,
        number: number.trim() || null,
        neighborhood: neighborhood.trim() || null,
        city: city.trim() || null,
        state: stateUf.trim().toUpperCase() || null,
        zip_code: formattedZipCode || null,

        receipt_trade_name: receiptTradeName.trim() || null,
        receipt_document: receiptDocument.trim() || null,
        receipt_address: receiptAddress.trim() || null,
        receipt_phone: formattedReceiptPhone || null,
        receipt_footer_message: receiptFooterMessage.trim() || null,
      })
      .eq("id", company.id)
      .select(
        `
        id,
        name,
        description,
        whatsapp,
        slug,
        brand_color,
        menu_theme,
        menu_layout,
        address,
        number,
        neighborhood,
        city,
        state,
        zip_code,
        opening_time,
        closing_time,
        latitude,
        longitude,
        logo_url,
        banner_url,
        is_store_open,
        average_preparation_time,
        pickup_minimum_order,
        public_message,
        receipt_trade_name,
        receipt_document,
        receipt_address,
        receipt_phone,
        receipt_footer_message
      `
      )
      .single();

    if (error) {
      toast.error(error.message);
      setSaving(false);
      return;
    }

    const updatedCompany = data as Company;

    setCompany(updatedCompany);

    setName(updatedCompany.name || "");
    setDescription(updatedCompany.description || "");
    setWhatsapp(updatedCompany.whatsapp || "");
    setSlug(updatedCompany.slug || "");
    setBrandColor(updatedCompany.brand_color || "#e11d48");

    setLogoUrl(updatedCompany.logo_url || "");
    setBannerUrl(updatedCompany.banner_url || "");
    setIsStoreOpen(updatedCompany.is_store_open ?? true);
    setAveragePreparationTime(
      updatedCompany.average_preparation_time
        ? String(updatedCompany.average_preparation_time)
        : "30"
    );
    setPickupMinimumOrder(
      updatedCompany.pickup_minimum_order
        ? String(updatedCompany.pickup_minimum_order).replace(".", ",")
        : ""
    );
    setPublicMessage(updatedCompany.public_message || "");

    setOpeningTime(updatedCompany.opening_time?.slice(0, 5) || "");
    setClosingTime(updatedCompany.closing_time?.slice(0, 5) || "");

    setAddress(updatedCompany.address || "");
    setNumber(updatedCompany.number || "");
    setNeighborhood(updatedCompany.neighborhood || "");
    setCity(updatedCompany.city || "");
    setStateUf(updatedCompany.state || "");
    setZipCode(updatedCompany.zip_code || "");

    setReceiptTradeName(updatedCompany.receipt_trade_name || "");
    setReceiptDocument(updatedCompany.receipt_document || "");
    setReceiptAddress(updatedCompany.receipt_address || "");
    setReceiptPhone(updatedCompany.receipt_phone || "");
    setReceiptFooterMessage(updatedCompany.receipt_footer_message || "");

    setSaving(false);

    toast.success("Configurações salvas com sucesso!");
  }

  async function handleCopyPublicLink() {
    if (!publicMenuUrl) {
      toast.warning("Link público ainda não disponível.");
      return;
    }

    await navigator.clipboard.writeText(publicMenuUrl);

    toast.success("Link do cardápio copiado!");
  }

  useEffect(() => {
    setBaseUrl(window.location.origin);
    getCompanyData();
  }, []);

  return (
    <div>
      <PageHeader
        title="Configurações"
        description="Gerencie identidade, cardápio digital, operação, recibo e dados públicos da loja."
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <ContentCard
            title="Dados da loja"
            description="Essas informações aparecem no painel, no cardápio público e em alguns documentos do sistema."
          >
            {loading ? (
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Carregando configurações...
              </p>
            ) : (
              <form onSubmit={handleSaveSettings} className="space-y-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Nome da loja
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: Restaurante Sabor Mineiro"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      WhatsApp
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: 5531975433150"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />

                    <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                      Use apenas números. Ex: 55 + DDD + número.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Descrição pública
                  </label>

                  <textarea
                    placeholder="Ex: Comida caseira feita com carinho todos os dias."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={4}
                    className="w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Slug do cardápio
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: restaurante-sabor-mineiro"
                      value={slug}
                      onChange={(e) => setSlug(normalizeSlug(e.target.value))}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />

                    <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                      Será usado no link público do cardápio.
                    </p>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Cor principal da marca
                    </label>

                    <div className="flex items-center gap-3">
                      <input
                        type="color"
                        value={brandColor}
                        onChange={(e) => setBrandColor(e.target.value)}
                        className="h-10 w-14 cursor-pointer rounded-xl border border-neutral-300 bg-white p-1 dark:border-neutral-700 dark:bg-neutral-950"
                      />

                      <input
                        type="text"
                        value={brandColor}
                        onChange={(e) => setBrandColor(e.target.value)}
                        className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-neutral-200 pt-6 dark:border-neutral-800">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-500/10">
                      <Image className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                    </div>

                    <div>
                      <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">
                        Identidade visual do cardápio
                      </h3>

                      <p className="text-sm text-neutral-500 dark:text-neutral-400">
                        Configure imagens por URL. Upload direto pode ser adicionado depois com Storage.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                        URL da logo
                      </label>

                      <input
                        type="url"
                        placeholder="https://.../logo.png"
                        value={logoUrl}
                        onChange={(e) => setLogoUrl(e.target.value)}
                        className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                        URL do banner do cardápio
                      </label>

                      <input
                        type="url"
                        placeholder="https://.../banner.jpg"
                        value={bannerUrl}
                        onChange={(e) => setBannerUrl(e.target.value)}
                        className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-neutral-200 pt-6 dark:border-neutral-800">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-500/10">
                      <Clock className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                    </div>

                    <div>
                      <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">
                        Operação do cardápio
                      </h3>

                      <p className="text-sm text-neutral-500 dark:text-neutral-400">
                        Controle status da loja, horários, preparo e pedido mínimo.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                      <div>
                        <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                          Loja aberta para pedidos
                        </p>

                        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                          Use este controle para pausar manualmente novos pedidos no cardápio.
                        </p>
                      </div>

                      <input
                        type="checkbox"
                        checked={isStoreOpen}
                        onChange={(e) => setIsStoreOpen(e.target.checked)}
                        className="h-5 w-5 accent-rose-600"
                      />
                    </label>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          Abre às
                        </label>

                        <input
                          type="time"
                          value={openingTime}
                          onChange={(e) => setOpeningTime(e.target.value)}
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          Fecha às
                        </label>

                        <input
                          type="time"
                          value={closingTime}
                          onChange={(e) => setClosingTime(e.target.value)}
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          Tempo médio de preparo em minutos
                        </label>

                        <input
                          type="number"
                          min={0}
                          placeholder="Ex: 30"
                          value={averagePreparationTime}
                          onChange={(e) => setAveragePreparationTime(e.target.value)}
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          Pedido mínimo para retirada
                        </label>

                        <input
                          type="text"
                          placeholder="Ex: 20,00"
                          value={pickupMinimumOrder}
                          onChange={(e) => setPickupMinimumOrder(e.target.value)}
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                        Mensagem pública no cardápio
                      </label>

                      <textarea
                        placeholder="Ex: Entregamos até às 23h. Promoção válida somente hoje."
                        value={publicMessage}
                        onChange={(e) => setPublicMessage(e.target.value)}
                        rows={3}
                        className="w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-neutral-200 pt-6 dark:border-neutral-800">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-500/10">
                      <MapPin className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                    </div>

                    <div>
                      <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">
                        Endereço do estabelecimento
                      </h3>

                      <p className="text-sm text-neutral-500 dark:text-neutral-400">
                        Usado no delivery, recibo e dados públicos da loja.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-[1fr_140px]">
                      <div>
                        <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          Endereço
                        </label>

                        <input
                          type="text"
                          placeholder="Ex: Rua Cônego Santana"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          Número
                        </label>

                        <input
                          type="text"
                          placeholder="Ex: 724"
                          value={number}
                          onChange={(e) => setNumber(e.target.value)}
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-4">
                      <div>
                        <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          Bairro
                        </label>

                        <input
                          type="text"
                          placeholder="Ex: Cachoeirinha"
                          value={neighborhood}
                          onChange={(e) => setNeighborhood(e.target.value)}
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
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
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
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
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm uppercase text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          CEP
                        </label>

                        <input
                          type="text"
                          placeholder="Ex: 31130000"
                          value={zipCode}
                          onChange={(e) => setZipCode(e.target.value)}
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-neutral-200 pt-6 dark:border-neutral-800">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-500/10">
                      <ReceiptText className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                    </div>

                    <div>
                      <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">
                        Dados do recibo
                      </h3>

                      <p className="text-sm text-neutral-500 dark:text-neutral-400">
                        Informações que poderão aparecer em recibos e comprovantes.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          Nome comercial no recibo
                        </label>

                        <input
                          type="text"
                          placeholder="Ex: Sabor Mineiro"
                          value={receiptTradeName}
                          onChange={(e) => setReceiptTradeName(e.target.value)}
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          CNPJ/CPF opcional
                        </label>

                        <input
                          type="text"
                          placeholder="Ex: 00.000.000/0001-00"
                          value={receiptDocument}
                          onChange={(e) => setReceiptDocument(e.target.value)}
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                        Endereço no recibo
                      </label>

                      <input
                        type="text"
                        placeholder="Ex: Rua Exemplo, 100 - Centro"
                        value={receiptAddress}
                        onChange={(e) => setReceiptAddress(e.target.value)}
                        className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          Telefone no recibo
                        </label>

                        <input
                          type="text"
                          placeholder="Ex: 31999999999"
                          value={receiptPhone}
                          onChange={(e) => setReceiptPhone(e.target.value)}
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          Mensagem final
                        </label>

                        <input
                          type="text"
                          placeholder="Obrigado pela preferência!"
                          value={receiptFooterMessage}
                          onChange={(e) => setReceiptFooterMessage(e.target.value)}
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {saving ? "Salvando..." : "Salvar configurações"}
                </button>
              </form>
            )}
          </ContentCard>
        </div>

        <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <ContentCard
            title="Cardápio público"
            description="Link usado no QR Code e compartilhamento com clientes."
          >
            <div className="space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500">
                <Globe2 className="h-6 w-6 text-white" />
              </div>

              <div>
                <p className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
                  Link público
                </p>

                <div className="mt-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-950">
                  <p className="break-all text-sm text-neutral-600 dark:text-neutral-300">
                    {publicMenuUrl || "Configure o slug para gerar o link."}
                  </p>
                </div>
              </div>

              <div className="grid gap-2">
                <button
                  onClick={handleCopyPublicLink}
                  disabled={!publicMenuUrl}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  <Copy className="h-4 w-4" />
                  Copiar link
                </button>

                {slug ? (
                  <Link
                    href={`/cardapio/${slug}`}
                    target="_blank"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-700"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Abrir cardápio
                  </Link>
                ) : (
                  <button
                    disabled
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white opacity-50"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Abrir cardápio
                  </button>
                )}
              </div>
            </div>
          </ContentCard>

          <ContentCard
            title="Prévia do cardápio"
            description="Resumo visual das configurações atuais."
          >
            <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950">
              {bannerUrl ? (
                <img
                  src={bannerUrl}
                  alt="Banner da loja"
                  className="h-32 w-full object-cover"
                />
              ) : (
                <div
                  className="flex h-32 w-full items-center justify-center"
                  style={{ backgroundColor: brandColor || "#e11d48" }}
                >
                  <Image className="h-8 w-8 text-white" />
                </div>
              )}

              <div className="p-5">
                <div className="flex items-start gap-4">
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-white ring-4 ring-white dark:ring-neutral-950"
                    style={{ backgroundColor: brandColor || "#e11d48" }}
                  >
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt="Logo da loja"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Store className="h-7 w-7" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-bold text-neutral-950 dark:text-neutral-50">
                        {name || "Nome da loja"}
                      </p>

                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          isStoreOpen
                            ? "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400"
                            : "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400"
                        }`}
                      >
                        {isStoreOpen ? "Aberto" : "Fechado"}
                      </span>
                    </div>

                    <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                      {description || "Descrição pública da loja"}
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-3">
                  <div className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                    <p className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                      <Timer className="h-3.5 w-3.5" />
                      Tempo médio de preparo
                    </p>

                    <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
                      {averagePreparationTime
                        ? `${averagePreparationTime} min`
                        : "Não configurado"}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                    <p className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                      <Clock className="h-3.5 w-3.5" />
                      Horário de funcionamento
                    </p>

                    <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
                      {openingTime && closingTime
                        ? `${openingTime} às ${closingTime}`
                        : "Não configurado"}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                    <p className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                      <MapPin className="h-3.5 w-3.5" />
                      Endereço
                    </p>

                    <p className="mt-1 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                      {fullAddressPreview || "Não configurado"}
                    </p>
                  </div>

                  {publicMessage && (
                    <div className="rounded-2xl bg-orange-50 p-4 ring-1 ring-rose-200 dark:bg-orange-500/10 dark:ring-rose-500/20">
                      <p className="flex items-center gap-2 text-xs text-orange-700 dark:text-orange-400">
                        <MessageSquareText className="h-3.5 w-3.5" />
                        Mensagem pública
                      </p>

                      <p className="mt-1 text-sm font-semibold text-orange-700 dark:text-orange-400">
                        {publicMessage}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </ContentCard>

          <ContentCard
            title="Prévia do recibo"
            description="Simulação das informações comerciais do comprovante."
          >
            <div className="rounded-3xl border border-neutral-200 bg-white p-5 text-center dark:border-neutral-800 dark:bg-neutral-950">
              <ReceiptText className="mx-auto h-8 w-8 text-orange-600 dark:text-orange-400" />

              <p className="mt-3 text-sm font-bold uppercase tracking-wide text-neutral-950 dark:text-neutral-50">
                {receiptTradeName || name || "Nome da loja"}
              </p>

              {receiptDocument && (
                <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  {receiptDocument}
                </p>
              )}

              <div className="my-4 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

              <div className="space-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                <p>
                  {receiptAddress || fullAddressPreview || "Endereço não configurado"}
                </p>
                <p>{receiptPhone || whatsapp || "Telefone não configurado"}</p>
              </div>

              <div className="my-4 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {receiptFooterMessage || "Obrigado pela preferência!"}
              </p>
            </div>
          </ContentCard>

          <ContentCard
            title="Próximas integrações"
            description="Esses dados serão usados nos próximos ajustes."
          >
            <div className="space-y-3">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="flex items-center gap-2 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  <Globe2 className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                  Cardápio público
                </p>
                <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  Logo, banner, status, mensagem e preparo serão exibidos no cardápio.
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="flex items-center gap-2 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  <FileText className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                  Recibos
                </p>
                <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  Dados comerciais e mensagem final serão usados em /pedidos/[id]/recibo.
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="flex items-center gap-2 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  <Info className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                  Pedidos
                </p>
                <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  Loja fechada e pedido mínimo serão aplicados no checkout do cardápio.
                </p>
              </div>
            </div>
          </ContentCard>
        </div>
      </div>
    </div>
  );
}
