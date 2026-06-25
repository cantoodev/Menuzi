"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  Building2,
  Clock,
  Copy,
  ExternalLink,
  FileImage,
  Globe2,
  Image as ImageIcon,
  LinkIcon,
  MapPin,
  MessageSquareText,
  Palette,
  ReceiptText,
  Save,
  Store,
  Timer,
  Upload,
  X,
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

type ConfigSection = "store" | "visual" | "operation" | "address" | "receipt";
type AssetTarget = "logo" | "banner";
type PreviewInfoIcon = "timer" | "clock" | "map";

const COMPANY_ASSETS_BUCKET = "company-assets";
const MAX_IMAGE_SIZE_MB = 5;
const MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;


const DEFAULT_VISUAL_BRAND_COLOR = "#e11d48";

function getPreviewBrandColor(value: string) {
  const color = String(value || "").trim();

  if (/^#[0-9a-fA-F]{6}$/.test(color)) {
    return color;
  }

  return DEFAULT_VISUAL_BRAND_COLOR;
}



const configSections: {
  id: ConfigSection;
  title: string;
  description: string;
}[] = [
  {
    id: "store",
    title: "Loja",
    description: "Dados principais e link público.",
  },
  {
    id: "visual",
    title: "Visual",
    description: "Logo, banner e cor da marca.",
  },
  {
    id: "operation",
    title: "Operação",
    description: "Status, horários e pedido mínimo.",
  },
  {
    id: "address",
    title: "Endereço",
    description: "Dados usados no delivery e recibo.",
  },
  {
    id: "receipt",
    title: "Recibo",
    description: "Informações comerciais do comprovante.",
  },
];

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

function getSafeFileExtension(file: File) {
  const fileExtension = file.name.split(".").pop()?.toLowerCase();

  if (
    fileExtension &&
    ["jpg", "jpeg", "png", "webp", "gif"].includes(fileExtension)
  ) {
    return fileExtension;
  }

  if (file.type === "image/jpeg") return "jpg";
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  if (file.type === "image/gif") return "gif";

  return "png";
}

function isValidImageFile(file: File) {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];

  return allowedTypes.includes(file.type);
}

function getFileInputKey(target: AssetTarget, value: string) {
  return `${target}-${value || "empty"}`;
}

export default function ConfiguracoesPage() {
  const supabase = useMemo(() => createClient(), []);

  const [company, setCompany] = useState<Company | null>(null);
  const [baseUrl, setBaseUrl] = useState("");
  const [activeSection, setActiveSection] = useState<ConfigSection>("store");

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
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);

  const publicMenuUrl = useMemo(() => {
    if (!slug || !baseUrl) return "";

    return `${baseUrl}/cardapio/${slug}`;
  }, [slug, baseUrl]);

  const fullAddressPreview = useMemo(() => {
    const mainAddress = [address, number].filter(Boolean).join(", ");
    const location = [neighborhood, city, stateUf].filter(Boolean).join(" - ");

    return [mainAddress, location].filter(Boolean).join(" · ");
  }, [address, number, neighborhood, city, stateUf]);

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
      `,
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
          : "30",
      );
      setPickupMinimumOrder(
        currentCompany.pickup_minimum_order
          ? String(currentCompany.pickup_minimum_order).replace(".", ",")
          : "",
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
        currentCompany.receipt_footer_message || "Obrigado pela preferência!",
      );
    }

    setLoading(false);
  }, [supabase]);

  async function uploadCompanyAsset(file: File, target: AssetTarget) {
    if (!company) {
      toast.error("Empresa não encontrada.");
      return;
    }

    if (!isValidImageFile(file)) {
      toast.warning("Envie uma imagem em PNG, JPG, WEBP ou GIF.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      toast.warning(`A imagem deve ter no máximo ${MAX_IMAGE_SIZE_MB}MB.`);
      return;
    }

    if (target === "logo") {
      setUploadingLogo(true);
    } else {
      setUploadingBanner(true);
    }

    const extension = getSafeFileExtension(file);
    const folder = target === "logo" ? "logos" : "banners";
    const filePath = `companies/${company.id}/${folder}/${target}-${Date.now()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(COMPANY_ASSETS_BUCKET)
      .upload(filePath, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: true,
      });

    if (uploadError) {
      toast.error(
        uploadError.message ||
          `Não foi possível enviar a ${target === "logo" ? "logo" : "banner"}.`,
      );

      if (target === "logo") {
        setUploadingLogo(false);
      } else {
        setUploadingBanner(false);
      }

      return;
    }

    const { data } = supabase.storage
      .from(COMPANY_ASSETS_BUCKET)
      .getPublicUrl(filePath);

    if (target === "logo") {
      setLogoUrl(data.publicUrl);
      setUploadingLogo(false);
      toast.success("Logo enviada. Clique em salvar para aplicar.");
      return;
    }

    setBannerUrl(data.publicUrl);
    setUploadingBanner(false);
    toast.success("Banner enviado. Clique em salvar para aplicar.");
  }

  function handleLogoFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    void uploadCompanyAsset(file, "logo");
  }

  function handleBannerFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    void uploadCompanyAsset(file, "banner");
  }

  async function handleSaveSettings(e: FormEvent<HTMLFormElement>) {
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

    if (pickupMinimumOrder.trim() && formattedPickupMinimumOrder === null) {
      toast.warning("Informe um pedido mínimo válido.");
      return;
    }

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
      `,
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
        : "30",
    );
    setPickupMinimumOrder(
      updatedCompany.pickup_minimum_order
        ? String(updatedCompany.pickup_minimum_order).replace(".", ",")
        : "",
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
    const timeoutId = window.setTimeout(() => {
      setBaseUrl(window.location.origin);
      void getCompanyData();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [getCompanyData]);

  return (
    <div>
      <PageHeader
        title="Configurações"
        description="Gerencie dados da loja, visual do cardápio, operação, endereço e recibos."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <form onSubmit={handleSaveSettings} className="space-y-6">
          <ContentCard
            title="Editar configurações"
            description="Escolha uma seção para alterar apenas o necessário."
          >
            {loading ? (
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Carregando configurações...
              </p>
            ) : (
              <div className="space-y-6">
                <div className="grid gap-2 md:grid-cols-5">
                  {configSections.map((section) => (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => setActiveSection(section.id)}
                      className={`rounded-2xl border p-3 text-left transition ${
                        activeSection === section.id
                          ? "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400"
                          : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-50"
                      }`}
                    >
                      <span className="block text-sm font-bold">
                        {section.title}
                      </span>

                      <span className="mt-1 hidden text-xs leading-4 opacity-80 md:block">
                        {section.description}
                      </span>
                    </button>
                  ))}
                </div>

                {activeSection === "store" && (
                  <StoreSection
                    name={name}
                    setName={setName}
                    whatsapp={whatsapp}
                    setWhatsapp={setWhatsapp}
                    description={description}
                    setDescription={setDescription}
                    slug={slug}
                    setSlug={(value) => setSlug(normalizeSlug(value))}
                    publicMenuUrl={publicMenuUrl}
                  />
                )}

                {activeSection === "visual" && (
                  <VisualSection
                    brandColor={brandColor}
                    setBrandColor={setBrandColor}
                    logoUrl={logoUrl}
                    setLogoUrl={setLogoUrl}
                    bannerUrl={bannerUrl}
                    setBannerUrl={setBannerUrl}
                    uploadingLogo={uploadingLogo}
                    uploadingBanner={uploadingBanner}
                    handleLogoFileChange={handleLogoFileChange}
                    handleBannerFileChange={handleBannerFileChange}
                  />
                )}

                {activeSection === "operation" && (
                  <OperationSection
                    isStoreOpen={isStoreOpen}
                    setIsStoreOpen={setIsStoreOpen}
                    openingTime={openingTime}
                    setOpeningTime={setOpeningTime}
                    closingTime={closingTime}
                    setClosingTime={setClosingTime}
                    averagePreparationTime={averagePreparationTime}
                    setAveragePreparationTime={setAveragePreparationTime}
                    pickupMinimumOrder={pickupMinimumOrder}
                    setPickupMinimumOrder={setPickupMinimumOrder}
                    publicMessage={publicMessage}
                    setPublicMessage={setPublicMessage}
                  />
                )}

                {activeSection === "address" && (
                  <AddressSection
                    address={address}
                    setAddress={setAddress}
                    number={number}
                    setNumber={setNumber}
                    neighborhood={neighborhood}
                    setNeighborhood={setNeighborhood}
                    city={city}
                    setCity={setCity}
                    stateUf={stateUf}
                    setStateUf={setStateUf}
                    zipCode={zipCode}
                    setZipCode={setZipCode}
                  />
                )}

                {activeSection === "receipt" && (
                  <ReceiptSection
                    receiptTradeName={receiptTradeName}
                    setReceiptTradeName={setReceiptTradeName}
                    receiptDocument={receiptDocument}
                    setReceiptDocument={setReceiptDocument}
                    receiptAddress={receiptAddress}
                    setReceiptAddress={setReceiptAddress}
                    receiptPhone={receiptPhone}
                    setReceiptPhone={setReceiptPhone}
                    receiptFooterMessage={receiptFooterMessage}
                    setReceiptFooterMessage={setReceiptFooterMessage}
                  />
                )}

                <div className="flex flex-col gap-3 border-t border-neutral-200 pt-6 dark:border-neutral-800 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                    Alterações de upload só entram no cardápio depois de salvar.
                  </p>

                  <button
                    type="submit"
                    disabled={saving || uploadingLogo || uploadingBanner}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {saving ? "Salvando..." : "Salvar configurações"}
                  </button>
                </div>
              </div>
            )}
          </ContentCard>
        </form>

        <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <PublicMenuCard
            publicMenuUrl={publicMenuUrl}
            slug={slug}
            handleCopyPublicLink={handleCopyPublicLink}
          />

          <MenuPreviewCard
            bannerUrl={bannerUrl}
            brandColor={brandColor}
            logoUrl={logoUrl}
            name={name}
            isStoreOpen={isStoreOpen}
            description={description}
            averagePreparationTime={averagePreparationTime}
            openingTime={openingTime}
            closingTime={closingTime}
            fullAddressPreview={fullAddressPreview}
            publicMessage={publicMessage}
          />
        </div>
      </div>
    </div>
  );
}

function StoreSection({
  name,
  setName,
  whatsapp,
  setWhatsapp,
  description,
  setDescription,
  slug,
  setSlug,
  publicMenuUrl,
}: {
  name: string;
  setName: (value: string) => void;
  whatsapp: string;
  setWhatsapp: (value: string) => void;
  description: string;
  setDescription: (value: string) => void;
  slug: string;
  setSlug: (value: string) => void;
  publicMenuUrl: string;
}) {
  return (
    <section className="space-y-6">
      <SectionTitle
        icon="store"
        title="Dados da loja"
        description="Informações principais exibidas no painel e no cardápio público."
      />

      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label="Nome da loja"
          placeholder="Ex: Restaurante Sabor Mineiro"
          value={name}
          onChange={setName}
        />

        <TextField
          label="WhatsApp"
          placeholder="Ex: 5531975433150"
          value={whatsapp}
          onChange={setWhatsapp}
          hint="Use apenas números. Ex: 55 + DDD + número."
        />
      </div>

      <TextareaField
        label="Descrição pública"
        placeholder="Ex: Comida caseira feita com carinho todos os dias."
        value={description}
        onChange={setDescription}
        rows={4}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label="Slug do cardápio"
          placeholder="Ex: restaurante-sabor-mineiro"
          value={slug}
          onChange={setSlug}
          hint="Será usado no link público do cardápio."
        />

        <div>
          <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
            Link público
          </label>

          <div className="flex min-h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-600 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300">
            <LinkIcon className="h-4 w-4 shrink-0 text-neutral-400" />
            <span className="break-all">
              {publicMenuUrl || "Configure o slug para gerar o link."}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function VisualSection({
  brandColor,
  setBrandColor,
  logoUrl,
  setLogoUrl,
  bannerUrl,
  setBannerUrl,
  uploadingLogo,
  uploadingBanner,
  handleLogoFileChange,
  handleBannerFileChange,
}: {
  brandColor: string;
  setBrandColor: (value: string) => void;
  logoUrl: string;
  setLogoUrl: (value: string) => void;
  bannerUrl: string;
  setBannerUrl: (value: string) => void;
  uploadingLogo: boolean;
  uploadingBanner: boolean;
  handleLogoFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  handleBannerFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  const previewColor = getPreviewBrandColor(brandColor);

  return (
    <section className="space-y-6">
      <SectionTitle
        icon="visual"
        title="Identidade visual"
        description="Envie imagens, ajuste a cor da marca e veja onde isso aparece no cardápio digital."
      />

      <div className="grid gap-4 md:grid-cols-[180px_1fr]">
        <div>
          <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
            Cor da marca
          </label>

          <div className="flex items-center gap-3 rounded-xl border border-neutral-300 bg-white p-2 dark:border-neutral-700 dark:bg-neutral-950">
            <input
              type="color"
              value={previewColor}
              onChange={(e) => setBrandColor(e.target.value)}
              className="h-9 w-12 cursor-pointer rounded-lg border-0 bg-transparent p-0"
            />

            <input
              type="text"
              value={brandColor}
              onChange={(e) => setBrandColor(e.target.value)}
              className="min-w-0 flex-1 bg-transparent text-sm text-neutral-950 outline-none dark:text-neutral-50"
            />
          </div>

          <p className="mt-2 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
            Usada em botões, categorias ativas, preço, carrinho e checkout do
            cardápio digital.
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
            Aplicação no cardápio digital
          </p>

          <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
            A cor escolhida será usada apenas em botões principais, categorias ativas,
            preços, carrinho e etapas do checkout, mantendo o layout atual limpo.
          </p>
        </div>
      </div>

      <ImageUploadField
        label="Logo da loja"
        description="Ideal para imagem quadrada ou horizontal curta. PNG, JPG, WEBP ou GIF."
        value={logoUrl}
        onChangeUrl={setLogoUrl}
        onRemove={() => setLogoUrl("")}
        onFileChange={handleLogoFileChange}
        uploading={uploadingLogo}
        inputKey={getFileInputKey("logo", logoUrl)}
        previewAlt="Logo da loja"
        compact
      />

      <ImageUploadField
        label="Banner do cardápio"
        description="Ideal para imagem horizontal. Ex: 1200x400px."
        value={bannerUrl}
        onChangeUrl={setBannerUrl}
        onRemove={() => setBannerUrl("")}
        onFileChange={handleBannerFileChange}
        uploading={uploadingBanner}
        inputKey={getFileInputKey("banner", bannerUrl)}
        previewAlt="Banner do cardápio"
      />
    </section>
  );
}

function OperationSection({
  isStoreOpen,
  setIsStoreOpen,
  openingTime,
  setOpeningTime,
  closingTime,
  setClosingTime,
  averagePreparationTime,
  setAveragePreparationTime,
  pickupMinimumOrder,
  setPickupMinimumOrder,
  publicMessage,
  setPublicMessage,
}: {
  isStoreOpen: boolean;
  setIsStoreOpen: (value: boolean) => void;
  openingTime: string;
  setOpeningTime: (value: string) => void;
  closingTime: string;
  setClosingTime: (value: string) => void;
  averagePreparationTime: string;
  setAveragePreparationTime: (value: string) => void;
  pickupMinimumOrder: string;
  setPickupMinimumOrder: (value: string) => void;
  publicMessage: string;
  setPublicMessage: (value: string) => void;
}) {
  return (
    <section className="space-y-6">
      <SectionTitle
        icon="operation"
        title="Operação do cardápio"
        description="Controle status, horários, preparo e pedido mínimo."
      />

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
          className="h-5 w-5 accent-orange-600"
        />
      </label>

      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label="Abre às"
          type="time"
          value={openingTime}
          onChange={setOpeningTime}
        />

        <TextField
          label="Fecha às"
          type="time"
          value={closingTime}
          onChange={setClosingTime}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label="Tempo médio de preparo em minutos"
          type="number"
          min={0}
          placeholder="Ex: 30"
          value={averagePreparationTime}
          onChange={setAveragePreparationTime}
        />

        <TextField
          label="Pedido mínimo para retirada"
          placeholder="Ex: 20,00"
          value={pickupMinimumOrder}
          onChange={setPickupMinimumOrder}
        />
      </div>

      <TextareaField
        label="Mensagem pública no cardápio"
        placeholder="Ex: Entregamos até às 23h. Promoção válida somente hoje."
        value={publicMessage}
        onChange={setPublicMessage}
        rows={3}
      />
    </section>
  );
}

function AddressSection({
  address,
  setAddress,
  number,
  setNumber,
  neighborhood,
  setNeighborhood,
  city,
  setCity,
  stateUf,
  setStateUf,
  zipCode,
  setZipCode,
}: {
  address: string;
  setAddress: (value: string) => void;
  number: string;
  setNumber: (value: string) => void;
  neighborhood: string;
  setNeighborhood: (value: string) => void;
  city: string;
  setCity: (value: string) => void;
  stateUf: string;
  setStateUf: (value: string) => void;
  zipCode: string;
  setZipCode: (value: string) => void;
}) {
  return (
    <section className="space-y-6">
      <SectionTitle
        icon="address"
        title="Endereço do estabelecimento"
        description="Usado no delivery, recibo e dados públicos da loja."
      />

      <div className="grid gap-4 md:grid-cols-[1fr_140px]">
        <TextField
          label="Endereço"
          placeholder="Ex: Rua Cônego Santana"
          value={address}
          onChange={setAddress}
        />

        <TextField
          label="Número"
          placeholder="Ex: 724"
          value={number}
          onChange={setNumber}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <TextField
          label="Bairro"
          placeholder="Ex: Cachoeirinha"
          value={neighborhood}
          onChange={setNeighborhood}
        />

        <TextField
          label="Cidade"
          placeholder="Ex: Belo Horizonte"
          value={city}
          onChange={setCity}
        />

        <TextField
          label="Estado"
          placeholder="Ex: MG"
          value={stateUf}
          onChange={(value) => setStateUf(value.toUpperCase())}
          maxLength={2}
          uppercase
        />

        <TextField
          label="CEP"
          placeholder="Ex: 31130000"
          value={zipCode}
          onChange={setZipCode}
        />
      </div>
    </section>
  );
}

function ReceiptSection({
  receiptTradeName,
  setReceiptTradeName,
  receiptDocument,
  setReceiptDocument,
  receiptAddress,
  setReceiptAddress,
  receiptPhone,
  setReceiptPhone,
  receiptFooterMessage,
  setReceiptFooterMessage,
}: {
  receiptTradeName: string;
  setReceiptTradeName: (value: string) => void;
  receiptDocument: string;
  setReceiptDocument: (value: string) => void;
  receiptAddress: string;
  setReceiptAddress: (value: string) => void;
  receiptPhone: string;
  setReceiptPhone: (value: string) => void;
  receiptFooterMessage: string;
  setReceiptFooterMessage: (value: string) => void;
}) {
  return (
    <section className="space-y-6">
      <SectionTitle
        icon="receipt"
        title="Dados do recibo"
        description="Informações que aparecem em recibos e comprovantes."
      />

      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label="Nome comercial no recibo"
          placeholder="Ex: Sabor Mineiro"
          value={receiptTradeName}
          onChange={setReceiptTradeName}
        />

        <TextField
          label="CNPJ/CPF opcional"
          placeholder="Ex: 00.000.000/0001-00"
          value={receiptDocument}
          onChange={setReceiptDocument}
        />
      </div>

      <TextField
        label="Endereço no recibo"
        placeholder="Ex: Rua Exemplo, 100 - Centro"
        value={receiptAddress}
        onChange={setReceiptAddress}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label="Telefone no recibo"
          placeholder="Ex: 31999999999"
          value={receiptPhone}
          onChange={setReceiptPhone}
        />

        <TextField
          label="Mensagem final"
          placeholder="Obrigado pela preferência!"
          value={receiptFooterMessage}
          onChange={setReceiptFooterMessage}
        />
      </div>
    </section>
  );
}

function PublicMenuCard({
  publicMenuUrl,
  slug,
  handleCopyPublicLink,
}: {
  publicMenuUrl: string;
  slug: string;
  handleCopyPublicLink: () => Promise<void>;
}) {
  return (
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
            type="button"
            onClick={() => void handleCopyPublicLink()}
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
              type="button"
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
  );
}

function MenuPreviewCard({
  bannerUrl,
  brandColor,
  logoUrl,
  name,
  isStoreOpen,
  description,
  averagePreparationTime,
  openingTime,
  closingTime,
  fullAddressPreview,
  publicMessage,
}: {
  bannerUrl: string;
  brandColor: string;
  logoUrl: string;
  name: string;
  isStoreOpen: boolean;
  description: string;
  averagePreparationTime: string;
  openingTime: string;
  closingTime: string;
  fullAddressPreview: string;
  publicMessage: string;
}) {
  return (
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
            <ImageIcon className="h-8 w-8 text-white" />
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
            <PreviewInfo
              icon="timer"
              label="Tempo médio de preparo"
              value={
                averagePreparationTime
                  ? `${averagePreparationTime} min`
                  : "Não configurado"
              }
            />

            <PreviewInfo
              icon="clock"
              label="Horário de funcionamento"
              value={
                openingTime && closingTime
                  ? `${openingTime} às ${closingTime}`
                  : "Não configurado"
              }
            />

            <PreviewInfo
              icon="map"
              label="Endereço"
              value={fullAddressPreview || "Não configurado"}
            />

            {publicMessage && (
              <div className="rounded-2xl bg-orange-50 p-4 ring-1 ring-orange-200 dark:bg-orange-500/10 dark:ring-orange-500/20">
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
  );
}

function SectionTitle({
  icon,
  title,
  description,
}: {
  icon: ConfigSection;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3 border-t border-neutral-200 pt-6 first:border-t-0 first:pt-0 dark:border-neutral-800">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-500/10">
        {icon === "store" && (
          <Building2 className="h-5 w-5 text-orange-600 dark:text-orange-400" />
        )}

        {icon === "visual" && (
          <Palette className="h-5 w-5 text-orange-600 dark:text-orange-400" />
        )}

        {icon === "operation" && (
          <Clock className="h-5 w-5 text-orange-600 dark:text-orange-400" />
        )}

        {icon === "address" && (
          <MapPin className="h-5 w-5 text-orange-600 dark:text-orange-400" />
        )}

        {icon === "receipt" && (
          <ReceiptText className="h-5 w-5 text-orange-600 dark:text-orange-400" />
        )}
      </div>

      <div>
        <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">
          {title}
        </h3>

        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          {description}
        </p>
      </div>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  type = "text",
  min,
  maxLength,
  uppercase = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  type?: string;
  min?: number;
  maxLength?: number;
  uppercase?: boolean;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
        {label}
      </label>

      <input
        type={type}
        min={min}
        maxLength={maxLength}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500 ${
          uppercase ? "uppercase" : ""
        }`}
      />

      {hint && (
        <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
          {hint}
        </p>
      )}
    </div>
  );
}

function TextareaField({
  label,
  value,
  onChange,
  placeholder,
  rows,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows: number;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
        {label}
      </label>

      <textarea
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        className="w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
      />
    </div>
  );
}

function ImageUploadField({
  label,
  description,
  value,
  onChangeUrl,
  onRemove,
  onFileChange,
  uploading,
  inputKey,
  previewAlt,
  compact = false,
}: {
  label: string;
  description: string;
  value: string;
  onChangeUrl: (value: string) => void;
  onRemove: () => void;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  uploading: boolean;
  inputKey: string;
  previewAlt: string;
  compact?: boolean;
}) {
  return (
    <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <div
          className={`flex overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 ${
            compact ? "h-36 items-center justify-center" : "h-40"
          }`}
        >
          {value ? (
            <img
              src={value}
              alt={previewAlt}
              className={`h-full w-full ${
                compact ? "object-contain p-3" : "object-cover"
              }`}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-neutral-400">
              <FileImage className="h-8 w-8" />
              <span className="text-xs font-medium">Sem imagem</span>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
              {label}
            </p>

            <p className="mt-1 text-sm leading-5 text-neutral-500 dark:text-neutral-400">
              {description}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-700">
              <Upload className="h-4 w-4" />
              {uploading ? "Enviando..." : "Selecionar arquivo"}

              <input
                key={inputKey}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={onFileChange}
                disabled={uploading}
                className="hidden"
              />
            </label>

            {value && (
              <button
                type="button"
                onClick={onRemove}
                disabled={uploading}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <X className="h-4 w-4" />
                Remover
              </button>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
              URL da imagem
            </label>

            <input
              type="url"
              placeholder="https://.../imagem.png"
              value={value}
              onChange={(e) => onChangeUrl(e.target.value)}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function PreviewInfo({
  icon,
  label,
  value,
}: {
  icon: PreviewInfoIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
      <p className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
        {icon === "timer" && <Timer className="h-3.5 w-3.5" />}
        {icon === "clock" && <Clock className="h-3.5 w-3.5" />}
        {icon === "map" && <MapPin className="h-3.5 w-3.5" />}
        {label}
      </p>

      <p className="mt-1 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
        {value}
      </p>
    </div>
  );
}
