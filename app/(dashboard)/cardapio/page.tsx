"use client";

import Link from "next/link";

import { QRCodeCanvas } from "qrcode.react";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChefHat,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  ImageIcon,
  PackagePlus,
  QrCode,
  Tags,
  Trash2,
  Upload,
  X,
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
  name: string;
  slug: string | null;
};

type Category = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
};

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  active: boolean;
  category_id: string | null;
  categories:
    | {
        id: string;
        name: string;
      }
    | {
        id: string;
        name: string;
      }[]
    | null;
};

export default function CardapioPage() {
  const supabase = createClient();

  const qrCodeRef = useRef<HTMLCanvasElement | null>(null);

  const [companyId, setCompanyId] = useState<string | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [baseUrl, setBaseUrl] = useState("");

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [categoryName, setCategoryName] = useState("");
  const [categoryDescription, setCategoryDescription] = useState("");

  const [productName, setProductName] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [productPrice, setProductPrice] = useState("");
  const [productCategoryId, setProductCategoryId] = useState("");
  const [productImageFile, setProductImageFile] = useState<File | null>(null);
  const [productImagePreview, setProductImagePreview] = useState("");

  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(
    null
  );
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  const [productToEditImage, setProductToEditImage] = useState<Product | null>(
    null
  );
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editImagePreview, setEditImagePreview] = useState("");

  const [uploadingProduct, setUploadingProduct] = useState(false);
  const [savingImage, setSavingImage] = useState(false);
  const [removingImage, setRemovingImage] = useState(false);

  const publicMenuUrl = useMemo(() => {
    if (!company?.slug || !baseUrl) return "";

    return `${baseUrl}/cardapio/${company.slug}`;
  }, [company?.slug, baseUrl]);

  async function getCompanyId() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    const { data, error } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (error) {
      toast.error(error.message);
      return;
    }

    const currentCompanyId = data?.[0]?.company_id;

    if (currentCompanyId) {
      setCompanyId(currentCompanyId);

      await getCompany(currentCompanyId);
      await getCategories(currentCompanyId);
      await getProducts(currentCompanyId);
    }
  }

  async function getCompany(currentCompanyId: string) {
    const { data, error } = await supabase
      .from("companies")
      .select("id, name, slug")
      .eq("id", currentCompanyId)
      .limit(1);

    if (error) {
      toast.error(error.message);
      return;
    }

    setCompany(data?.[0] || null);
  }

  async function getCategories(currentCompanyId: string) {
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, description, active")
      .eq("company_id", currentCompanyId)
      .eq("active", true)
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(error.message);
      return;
    }

    setCategories(data || []);
  }

  async function getProducts(currentCompanyId: string) {
    const { data, error } = await supabase
      .from("products")
      .select(`
        id,
        name,
        description,
        price,
        image_url,
        active,
        category_id,
        categories (
          id,
          name
        )
      `)
      .eq("company_id", currentCompanyId)
      .eq("active", true)
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(error.message);
      return;
    }

    setProducts((data || []) as unknown as Product[]);
  }

  function normalizeFileName(fileName: string) {
    return fileName
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9.]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function validateImageFile(file: File) {
    const validTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!validTypes.includes(file.type)) {
      toast.warning("Envie uma imagem JPG, PNG ou WEBP.");
      return false;
    }

    const maxSizeInMB = 3;
    const maxSizeInBytes = maxSizeInMB * 1024 * 1024;

    if (file.size > maxSizeInBytes) {
      toast.warning(`A imagem deve ter no máximo ${maxSizeInMB}MB.`);
      return false;
    }

    return true;
  }

  async function uploadProductImage(file: File) {
    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return null;
    }

    const fileExtension = file.name.split(".").pop() || "jpg";
    const normalizedName = normalizeFileName(file.name);
    const filePath = `${companyId}/${crypto.randomUUID()}-${normalizedName || `produto.${fileExtension}`}`;

    const { error } = await supabase.storage
      .from("product-images")
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (error) {
      toast.error(error.message);
      return null;
    }

    const { data } = supabase.storage
      .from("product-images")
      .getPublicUrl(filePath);

    return data.publicUrl;
  }

  function getStoragePathFromPublicUrl(publicUrl: string | null) {
    if (!publicUrl) return null;

    const marker = "/product-images/";

    if (!publicUrl.includes(marker)) return null;

    return decodeURIComponent(publicUrl.split(marker)[1]);
  }

  async function deleteProductImageFromStorage(imageUrl: string | null) {
    const imagePath = getStoragePathFromPublicUrl(imageUrl);

    if (!imagePath) return;

    await supabase.storage.from("product-images").remove([imagePath]);
  }

  function handleProductImageChange(file: File | null) {
    if (!file) return;

    if (!validateImageFile(file)) return;

    setProductImageFile(file);
    setProductImagePreview(URL.createObjectURL(file));
  }

  function handleEditImageChange(file: File | null) {
    if (!file) return;

    if (!validateImageFile(file)) return;

    setEditImageFile(file);
    setEditImagePreview(URL.createObjectURL(file));
  }

  function clearProductForm() {
    setProductName("");
    setProductDescription("");
    setProductPrice("");
    setProductCategoryId("");
    setProductImageFile(null);
    setProductImagePreview("");
  }

  function openEditImageModal(product: Product) {
    setProductToEditImage(product);
    setEditImageFile(null);
    setEditImagePreview(product.image_url || "");
  }

  function closeEditImageModal() {
    setProductToEditImage(null);
    setEditImageFile(null);
    setEditImagePreview("");
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    const { error } = await supabase.from("categories").insert({
      company_id: companyId,
      name: categoryName,
      description: categoryDescription || null,
      active: true,
    });

    if (error) {
      toast.error(error.message);
      return;
    }

    setCategoryName("");
    setCategoryDescription("");

    toast.success("Categoria cadastrada com sucesso!");

    await getCategories(companyId);
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    if (!productCategoryId) {
      toast.warning("Selecione uma categoria.");
      return;
    }

    const formattedPrice = Number(productPrice.replace(",", "."));

    if (Number.isNaN(formattedPrice) || formattedPrice <= 0) {
      toast.warning("Informe um preço válido.");
      return;
    }

    setUploadingProduct(true);

    let imageUrl: string | null = null;

    if (productImageFile) {
      imageUrl = await uploadProductImage(productImageFile);

      if (!imageUrl) {
        setUploadingProduct(false);
        return;
      }
    }

    const { error } = await supabase.from("products").insert({
      company_id: companyId,
      category_id: productCategoryId,
      name: productName,
      description: productDescription || null,
      price: formattedPrice,
      image_url: imageUrl,
      active: true,
    });

    if (error) {
      toast.error(error.message);
      setUploadingProduct(false);
      return;
    }

    clearProductForm();

    toast.success("Produto cadastrado com sucesso!");

    await getProducts(companyId);

    setUploadingProduct(false);
  }

  async function handleUpdateProductImage() {
    if (!companyId || !productToEditImage || !editImageFile) {
      toast.warning("Selecione uma nova imagem.");
      return;
    }

    setSavingImage(true);

    const newImageUrl = await uploadProductImage(editImageFile);

    if (!newImageUrl) {
      setSavingImage(false);
      return;
    }

    const oldImageUrl = productToEditImage.image_url;

    const { error } = await supabase
      .from("products")
      .update({
        image_url: newImageUrl,
      })
      .eq("id", productToEditImage.id)
      .eq("company_id", companyId);

    if (error) {
      toast.error(error.message);
      setSavingImage(false);
      return;
    }

    await deleteProductImageFromStorage(oldImageUrl);

    toast.success("Imagem do produto atualizada!");

    closeEditImageModal();
    await getProducts(companyId);

    setSavingImage(false);
  }

  async function handleRemoveProductImage() {
    if (!companyId || !productToEditImage) return;

    setRemovingImage(true);

    const oldImageUrl = productToEditImage.image_url;

    const { error } = await supabase
      .from("products")
      .update({
        image_url: null,
      })
      .eq("id", productToEditImage.id)
      .eq("company_id", companyId);

    if (error) {
      toast.error(error.message);
      setRemovingImage(false);
      return;
    }

    await deleteProductImageFromStorage(oldImageUrl);

    toast.success("Imagem removida do produto.");

    closeEditImageModal();
    await getProducts(companyId);

    setRemovingImage(false);
  }

  async function handleDeleteProduct() {
    if (!companyId || !productToDelete) return;

    const { error } = await supabase
      .from("products")
      .update({ active: false })
      .eq("id", productToDelete.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    setProductToDelete(null);

    toast.success("Produto removido do cardápio!");

    await getProducts(companyId);
  }

  async function handleDeleteCategory() {
    if (!companyId || !categoryToDelete) return;

    const { error: categoryError } = await supabase
      .from("categories")
      .update({ active: false })
      .eq("id", categoryToDelete.id);

    if (categoryError) {
      toast.error(categoryError.message);
      return;
    }

    const { error: productsError } = await supabase
      .from("products")
      .update({ active: false })
      .eq("company_id", companyId)
      .eq("category_id", categoryToDelete.id);

    if (productsError) {
      toast.error(productsError.message);
      return;
    }

    setCategoryToDelete(null);

    toast.success("Categoria removida do cardápio!");

    await getCategories(companyId);
    await getProducts(companyId);
  }

  async function handleCopyPublicLink() {
    if (!publicMenuUrl) {
      toast.warning("Link público ainda não disponível.");
      return;
    }

    await navigator.clipboard.writeText(publicMenuUrl);

    toast.success("Link do cardápio copiado!");
  }

  function handleDownloadQrCode() {
    if (!qrCodeRef.current || !company?.slug) {
      toast.warning("QR Code ainda não disponível.");
      return;
    }

    const canvas = qrCodeRef.current;
    const image = canvas.toDataURL("image/png");

    const link = document.createElement("a");
    link.href = image;
    link.download = `qrcode-cardapio-${company.slug}.png`;
    link.click();

    toast.success("QR Code baixado com sucesso!");
  }

  function getCategoryName(product: Product) {
    if (!product.categories) {
      return "Sem categoria";
    }

    if (Array.isArray(product.categories)) {
      return product.categories[0]?.name || "Sem categoria";
    }

    return product.categories.name || "Sem categoria";
  }

  function getProductsCountByCategory(categoryId: string) {
    return products.filter((product) => product.category_id === categoryId)
      .length;
  }

  useEffect(() => {
    setBaseUrl(window.location.origin);
    getCompanyId();
  }, []);

  return (
    <div>
      <PageHeader
        title="Cardápio"
        description="Cadastre categorias, produtos, imagens e organize o cardápio digital do seu estabelecimento."
      />

      <div className="mb-6 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-500">
              <Globe2 className="h-6 w-6 text-white" />
            </div>

            <div className="min-w-0">
              <h2 className="text-lg font-bold text-neutral-950 dark:text-neutral-50">
                Cardápio público
              </h2>

              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                Compartilhe este link ou imprima o QR Code para seus clientes
                acessarem o cardápio pelo celular.
              </p>

              <div className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="break-all text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  {publicMenuUrl ||
                    "Configure um slug para gerar o link público."}
                </p>
              </div>

              {!company?.slug && (
                <p className="mt-2 text-xs text-orange-600 dark:text-orange-400">
                  O slug da empresa ainda não foi configurado na tabela
                  companies.
                </p>
              )}

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  onClick={handleCopyPublicLink}
                  disabled={!publicMenuUrl}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  <Copy className="h-4 w-4" />
                  Copiar link
                </button>

                {company?.slug ? (
                  <Link
                    href={`/cardapio/${company.slug}`}
                    target="_blank"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Ver cardápio
                  </Link>
                ) : (
                  <button
                    disabled
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white opacity-50"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Ver cardápio
                  </button>
                )}

                <button
                  onClick={handleDownloadQrCode}
                  disabled={!publicMenuUrl}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  <Download className="h-4 w-4" />
                  Baixar QR Code
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
            {publicMenuUrl ? (
              <div className="flex flex-col items-center text-center">
                <div className="rounded-2xl bg-white p-3">
                  <QRCodeCanvas
                    ref={qrCodeRef}
                    value={publicMenuUrl}
                    size={160}
                    bgColor="#ffffff"
                    fgColor="#171717"
                    level="H"
                    includeMargin
                  />
                </div>

                <p className="mt-3 text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  QR Code do cardápio
                </p>

                <p className="mt-1 max-w-44 text-xs text-neutral-500 dark:text-neutral-500">
                  Imprima e coloque nas mesas para seus clientes acessarem.
                </p>
              </div>
            ) : (
              <div className="flex min-h-55 flex-col items-center justify-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                  <QrCode className="h-6 w-6 text-neutral-400" />
                </div>

                <p className="mt-3 text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  QR Code indisponível
                </p>

                <p className="mt-1 max-w-44 text-xs text-neutral-500 dark:text-neutral-500">
                  Configure o slug da empresa para gerar o QR Code.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <ContentCard
          title="Nova categoria"
          description="Organize seus produtos por grupos como pizzas, bebidas, lanches e sobremesas."
        >
          <form onSubmit={handleCreateCategory} className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Nome da categoria
              </label>

              <input
                type="text"
                placeholder="Ex: Pizzas"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Descrição
              </label>

              <input
                type="text"
                placeholder="Ex: Sabores tradicionais e especiais"
                value={categoryDescription}
                onChange={(e) => setCategoryDescription(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
            </div>

            <button
              type="submit"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              <Tags className="h-4 w-4" />
              Cadastrar categoria
            </button>
          </form>
        </ContentCard>

        <ContentCard
          title="Novo produto"
          description="Cadastre produtos com imagem, preço, descrição e categoria vinculada."
        >
          <form onSubmit={handleCreateProduct} className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Imagem do produto
              </label>

              <div className="grid gap-4 sm:grid-cols-[140px_1fr] sm:items-center">
                <div className="flex h-32 w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-950 sm:w-32">
                  {productImagePreview ? (
                    <img
                      src={productImagePreview}
                      alt="Prévia do produto"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="h-8 w-8 text-neutral-400" />
                  )}
                </div>

                <div>
                  <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800">
                    <Upload className="h-4 w-4" />
                    Escolher imagem

                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        handleProductImageChange(e.target.files?.[0] || null)
                      }
                    />
                  </label>

                  {productImagePreview && (
                    <button
                      type="button"
                      onClick={() => {
                        setProductImageFile(null);
                        setProductImagePreview("");
                      }}
                      className="ml-2 inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                    >
                      <X className="h-4 w-4" />
                      Remover
                    </button>
                  )}

                  <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                    Use imagens JPG, PNG ou WEBP com até 3MB.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Nome do produto
              </label>

              <input
                type="text"
                placeholder="Ex: Pizza Calabresa"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Descrição
              </label>

              <input
                type="text"
                placeholder="Ex: Mussarela, calabresa e cebola"
                value={productDescription}
                onChange={(e) => setProductDescription(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Preço
                </label>

                <input
                  type="text"
                  placeholder="Ex: 49,90"
                  value={productPrice}
                  onChange={(e) => setProductPrice(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Categoria
                </label>

                <select
                  value={productCategoryId}
                  onChange={(e) => setProductCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                  required
                >
                  <option value="">Selecione uma categoria</option>

                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={uploadingProduct}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <PackagePlus className="h-4 w-4" />
              {uploadingProduct ? "Cadastrando..." : "Cadastrar produto"}
            </button>
          </form>
        </ContentCard>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[360px_1fr]">
        <ContentCard
          title="Categorias cadastradas"
          description="Categorias ativas disponíveis para organizar o cardápio."
        >
          {categories.length === 0 ? (
            <EmptyState
              icon={Tags}
              title="Nenhuma categoria cadastrada"
              description="Cadastre uma categoria para começar a organizar seus produtos."
            />
          ) : (
            <div className="space-y-3">
              {categories.map((category) => (
                <div
                  key={category.id}
                  className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">
                        {category.name}
                      </h3>

                      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                        {category.description || "Sem descrição"}
                      </p>

                      <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                        {getProductsCountByCategory(category.id)} produto(s)
                        ativo(s)
                      </p>
                    </div>

                    <button
                      onClick={() => setCategoryToDelete(category)}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                      title="Remover categoria"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ContentCard>

        <ContentCard
          title="Produtos cadastrados"
          description="Produtos ativos disponíveis no cardápio e no PDV."
        >
          {products.length === 0 ? (
            <EmptyState
              icon={ChefHat}
              title="Nenhum produto cadastrado"
              description="Cadastre seus primeiros produtos para começar a montar o cardápio."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
              <div className="hidden grid-cols-[1.4fr_1fr_120px_100px_120px] gap-4 border-b border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 md:grid">
                <span>Produto</span>
                <span>Categoria</span>
                <span className="text-right">Preço</span>
                <span className="text-right">Status</span>
                <span className="text-right">Ações</span>
              </div>

              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {products.map((product) => (
                  <div
                    key={product.id}
                    className="grid gap-4 p-4 md:grid-cols-[1.4fr_1fr_120px_100px_120px] md:items-center"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-neutral-100 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="h-6 w-6 text-neutral-400" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <h3 className="font-medium text-neutral-950 dark:text-neutral-50">
                          {product.name}
                        </h3>

                        <p className="mt-1 line-clamp-2 text-sm text-neutral-500 dark:text-neutral-400">
                          {product.description || "Sem descrição"}
                        </p>

                        {!product.image_url && (
                          <p className="mt-1 text-xs text-orange-600 dark:text-orange-400">
                            Sem imagem cadastrada
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                        Categoria
                      </p>

                      <p className="text-sm text-neutral-600 dark:text-neutral-300">
                        {getCategoryName(product)}
                      </p>
                    </div>

                    <div className="md:text-right">
                      <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                        Preço
                      </p>

                      <p className="font-semibold text-orange-600 dark:text-orange-400">
                        {Number(product.price).toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </p>
                    </div>

                    <div className="md:text-right">
                      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                        Status
                      </p>

                      <span className="inline-flex rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700 dark:bg-green-500/10 dark:text-green-400">
                        Ativo
                      </span>
                    </div>

                    <div className="flex items-center gap-2 md:justify-end">
                      <button
                        onClick={() => openEditImageModal(product)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-neutral-100 hover:text-orange-600 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-orange-400"
                        title="Editar imagem"
                      >
                        <ImageIcon className="h-4 w-4" />
                      </button>

                      <button
                        onClick={() => setProductToDelete(product)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                        title="Remover produto"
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

      <Dialog
        open={!!productToEditImage}
        onOpenChange={(open) => {
          if (!open) closeEditImageModal();
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Imagem do produto</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Adicione, altere ou remova a imagem exibida no cardápio digital.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                {productToEditImage?.name}
              </p>

              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                {productToEditImage?.description || "Sem descrição"}
              </p>
            </div>

            <div className="flex h-56 items-center justify-center overflow-hidden rounded-3xl border border-dashed border-neutral-300 bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900">
              {editImagePreview ? (
                <img
                  src={editImagePreview}
                  alt="Prévia do produto"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-center">
                  <ImageIcon className="mx-auto h-10 w-10 text-neutral-400" />

                  <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                    Nenhuma imagem cadastrada
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800">
                <Upload className="h-4 w-4" />
                Escolher nova imagem

                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) =>
                    handleEditImageChange(e.target.files?.[0] || null)
                  }
                />
              </label>

              <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                Use imagens JPG, PNG ou WEBP com até 3MB.
              </p>
            </div>
          </div>

          <DialogFooter>
            <button
              onClick={closeEditImageModal}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            {productToEditImage?.image_url && (
              <button
                onClick={handleRemoveProductImage}
                disabled={removingImage}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
              >
                {removingImage ? "Removendo..." : "Remover imagem"}
              </button>
            )}

            <button
              onClick={handleUpdateProductImage}
              disabled={!editImageFile || savingImage}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {savingImage ? "Salvando..." : "Salvar imagem"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!productToDelete}
        onOpenChange={(open) => {
          if (!open) setProductToDelete(null);
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Remover produto</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Tem certeza que deseja remover este produto do cardápio? Ele não
              aparecerá mais no PDV, mas continuará preservado nos históricos de
              vendas.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="font-semibold text-neutral-950 dark:text-neutral-50">
              {productToDelete?.name}
            </p>

            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              {productToDelete?.description || "Sem descrição"}
            </p>
          </div>

          <DialogFooter>
            <button
              onClick={() => setProductToDelete(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            <button
              onClick={handleDeleteProduct}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Remover produto
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!categoryToDelete}
        onOpenChange={(open) => {
          if (!open) setCategoryToDelete(null);
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Remover categoria</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Tem certeza que deseja remover esta categoria? Os produtos ativos
              vinculados a ela também serão ocultados do cardápio e do PDV.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="font-semibold text-neutral-950 dark:text-neutral-50">
              {categoryToDelete?.name}
            </p>

            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              {categoryToDelete?.description || "Sem descrição"}
            </p>

            {categoryToDelete && (
              <p className="mt-2 text-xs text-orange-600 dark:text-orange-400">
                {getProductsCountByCategory(categoryToDelete.id)} produto(s)
                ativo(s) serão ocultados.
              </p>
            )}
          </div>

          <DialogFooter>
            <button
              onClick={() => setCategoryToDelete(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            <button
              onClick={handleDeleteCategory}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Remover categoria
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}