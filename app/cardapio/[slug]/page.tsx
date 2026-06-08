"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";

type Company = {
  id: string;
  name: string;
  slug: string;
  brand_color: string | null;
  whatsapp: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  opening_time: string | null;
  closing_time: string | null;
  logo_url: string | null;
  banner_url: string | null;
  is_store_open: boolean | null;
  average_preparation_time: number | null;
  pickup_minimum_order: number | null;
  public_message: string | null;
};

type Category = {
  id: string;
  name: string;
  active?: boolean | null;
};

type Product = {
  id: string;
  company_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price: number;
  old_price?: number | null;
  image_url?: string | null;
  active: boolean;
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

type ProductDailySpecial = {
  id: string;
  company_id: string;
  product_id: string;
  day_of_week: number;
  title: string;
  description: string | null;
  active: boolean;
  sort_order: number | null;
};

type PublicMenuBanner = {
  id: string;
  company_id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  badge_text: string | null;
  button_text: string | null;
  button_href: string | null;
  active: boolean;
  sort_order: number | null;
  starts_at: string | null;
  ends_at: string | null;
};

type OptionItem = {
  id: string;
  group_id: string;
  name: string;
  description: string | null;
  price_delta: number;
  active: boolean;
  sort_order: number | null;
};

type OptionGroup = {
  id: string;
  product_id: string;
  name: string;
  description: string | null;
  min_select: number;
  max_select: number;
  required: boolean;
  active: boolean;
  sort_order: number | null;
  product_option_items: OptionItem[] | null;
};

type SelectedOption = {
  groupId: string;
  groupName: string;
  optionItemId: string;
  optionName: string;
  priceDelta: number;
  quantity: number;
};

type CartItem = {
  cartId: string;
  product: Product;
  quantity: number;
  notes: string;
  selectedOptions: SelectedOption[];
};

type OrderType = "pickup" | "delivery";

const dayLabels = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

export default function PublicMenuPage() {
  const supabase = createClient();
  const params = useParams();
  const slug = params.slug as string;

  const [company, setCompany] = useState<Company | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [optionGroups, setOptionGroups] = useState<OptionGroup[]>([]);
  const [dailySpecials, setDailySpecials] = useState<ProductDailySpecial[]>([]);
  const [menuBanners, setMenuBanners] = useState<PublicMenuBanner[]>([]);

  const [selectedCategory, setSelectedCategory] = useState("all");
  const [search, setSearch] = useState("");

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<SelectedOption[]>([]);
  const [selectedProductQuantity, setSelectedProductQuantity] = useState(1);
  const [selectedProductNotes, setSelectedProductNotes] = useState("");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orderNotes, setOrderNotes] = useState("");

  const [orderType, setOrderType] = useState<OrderType>("pickup");
  const [deliveryZipCode, setDeliveryZipCode] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryNumber, setDeliveryNumber] = useState("");
  const [deliveryNeighborhood, setDeliveryNeighborhood] = useState("");
  const [deliveryComplement, setDeliveryComplement] = useState("");
  const [deliveryReference, setDeliveryReference] = useState("");

  const [calculatingDelivery, setCalculatingDelivery] = useState(false);
  const [deliveryCalculated, setDeliveryCalculated] = useState(false);
  const [deliveryDistanceKm, setDeliveryDistanceKm] = useState<number | null>(
    null
  );
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [deliveryEstimatedTime, setDeliveryEstimatedTime] = useState<
    string | null
  >(null);
  const [deliveryRuleName, setDeliveryRuleName] = useState<string | null>(null);

  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [createdOrderNumber, setCreatedOrderNumber] = useState<number | null>(
    null
  );

  const [loading, setLoading] = useState(true);

  const cartItemsCount = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.quantity, 0);
  }, [cart]);

  const cartTotal = useMemo(() => {
    return cart.reduce((acc, item) => {
      return acc + getCartItemTotal(item);
    }, 0);
  }, [cart]);

  const checkoutTotal = useMemo(() => {
    if (orderType === "delivery") {
      return cartTotal + deliveryFee;
    }

    return cartTotal;
  }, [cartTotal, deliveryFee, orderType]);

  const pickupMinimumOrder = Number(company?.pickup_minimum_order || 0);

  const pickupMinimumMissing =
    orderType === "pickup" && pickupMinimumOrder > 0 && cartTotal < pickupMinimumOrder;

  async function getCompany() {
    setLoading(true);

    const { data, error } = await supabase
      .from("companies")
      .select(
        `
        id,
        name,
        slug,
        brand_color,
        whatsapp,
        address,
        city,
        state,
        opening_time,
        closing_time,
        logo_url,
        banner_url,
        is_store_open,
        average_preparation_time,
        pickup_minimum_order,
        public_message
      `
      )
      .eq("slug", slug)
      .limit(1);

    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    const currentCompany = data?.[0] as Company | undefined;

    if (!currentCompany) {
      setCompany(null);
      setLoading(false);
      return;
    }

    setCompany(currentCompany);

    await Promise.all([
      getCategories(currentCompany.id),
      getProducts(currentCompany.id),
      getOptionGroups(currentCompany.id),
      getDailySpecials(currentCompany.id),
      getMenuBanners(currentCompany.id),
    ]);

    setLoading(false);
  }

  async function getCategories(companyId: string) {
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, active")
      .eq("company_id", companyId)
      .eq("active", true)
      .order("name", { ascending: true });

    if (error) {
      toast.error(error.message);
      return;
    }

    setCategories(data || []);
  }

  async function getProducts(companyId: string) {
    const { data, error } = await supabase
      .from("products")
      .select(
        `
        id,
        company_id,
        category_id,
        name,
        description,
        price,
        image_url,
        active,
        categories:category_id (
          id,
          name
        )
      `
      )
      .eq("company_id", companyId)
      .eq("active", true)
      .order("name", { ascending: true });

    if (error) {
      toast.error(error.message);
      return;
    }

    setProducts((data || []) as unknown as Product[]);
  }

  async function getOptionGroups(companyId: string) {
    const { data, error } = await supabase
      .from("product_option_groups")
      .select(
        `
        id,
        product_id,
        name,
        description,
        min_select,
        max_select,
        required,
        active,
        sort_order,
        product_option_items (
          id,
          group_id,
          name,
          description,
          price_delta,
          active,
          sort_order
        )
      `
      )
      .eq("company_id", companyId)
      .eq("active", true)
      .order("sort_order", { ascending: true });

    if (error) {
      toast.error(error.message);
      return;
    }

    setOptionGroups((data || []) as unknown as OptionGroup[]);
  }

  async function getDailySpecials(companyId: string) {
    const { data, error } = await supabase
      .from("product_daily_specials")
      .select(
        "id, company_id, product_id, day_of_week, title, description, active, sort_order"
      )
      .eq("company_id", companyId)
      .eq("active", true)
      .order("day_of_week", { ascending: true });

    if (error) {
      toast.error(error.message);
      return;
    }

    setDailySpecials((data || []) as ProductDailySpecial[]);
  }

  async function getMenuBanners(companyId: string) {
    const { data, error } = await supabase
      .from("public_menu_banners")
      .select(
        "id, company_id, title, description, image_url, badge_text, button_text, button_href, active, sort_order, starts_at, ends_at"
      )
      .eq("company_id", companyId)
      .eq("active", true)
      .order("sort_order", { ascending: true });

    if (error) {
      // Mantém o cardápio funcionando mesmo se a tabela de banners ainda não existir.
      setMenuBanners([]);
      return;
    }

    setMenuBanners((data || []) as PublicMenuBanner[]);
  }

  function isMenuBannerVisible(banner: PublicMenuBanner) {
    const now = new Date().getTime();

    if (banner.starts_at && new Date(banner.starts_at).getTime() > now) {
      return false;
    }

    if (banner.ends_at && new Date(banner.ends_at).getTime() < now) {
      return false;
    }

    return banner.active;
  }

  function getProductOptionGroups(productId: string) {
    return optionGroups
      .filter((group) => group.product_id === productId && group.active)
      .map((group) => ({
        ...group,
        product_option_items: (group.product_option_items || [])
          .filter((item) => item.active)
          .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0)),
      }))
      .filter((group) => (group.product_option_items || []).length > 0)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  }

  function getCategoryName(product: Product) {
    if (!product.categories) return "Sem categoria";

    if (Array.isArray(product.categories)) {
      return product.categories[0]?.name || "Sem categoria";
    }

    return product.categories.name || "Sem categoria";
  }

  function formatMoney(value: number | null | undefined) {
    return Number(value || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }

  function getOptionsTotal(options: SelectedOption[]) {
    return options.reduce((acc, option) => {
      return acc + Number(option.priceDelta || 0) * Number(option.quantity || 1);
    }, 0);
  }

  function getCartItemUnitTotal(item: CartItem) {
    return Number(item.product.price || 0) + getOptionsTotal(item.selectedOptions);
  }

  function getCartItemTotal(item: CartItem) {
    return getCartItemUnitTotal(item) * Number(item.quantity || 1);
  }

  function getSelectionKey(productId: string, options: SelectedOption[]) {
    const optionKey = [...options]
      .sort((a, b) => a.optionItemId.localeCompare(b.optionItemId))
      .map((option) => `${option.optionItemId}:${option.quantity}`)
      .join("|");

    return `${productId}__${optionKey || "sem-acrescimos"}`;
  }

  function getMinutesFromTime(time: string) {
    const [hours, minutes] = time.slice(0, 5).split(":").map(Number);

    return hours * 60 + minutes;
  }

  function isInsideConfiguredHours() {
    if (!company?.opening_time || !company?.closing_time) {
      return true;
    }

    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    const openingMinutes = getMinutesFromTime(company.opening_time);
    const closingMinutes = getMinutesFromTime(company.closing_time);

    if (openingMinutes === closingMinutes) {
      return false;
    }

    if (openingMinutes < closingMinutes) {
      return currentMinutes >= openingMinutes && currentMinutes <= closingMinutes;
    }

    return currentMinutes >= openingMinutes || currentMinutes <= closingMinutes;
  }

  function isCompanyOpen() {
    if (!company) return false;

    if (company.is_store_open === false) {
      return false;
    }

    return isInsideConfiguredHours();
  }

  function formatMenuTime(time: string | null) {
    if (!time) return "";

    return time.slice(0, 5);
  }

  function getOpeningStatusText() {
    if (!company) {
      return "Loja não encontrada";
    }

    if (company.is_store_open === false) {
      return "Loja fechada temporariamente";
    }

    if (!company.opening_time || !company.closing_time) {
      return "Loja aberta para pedidos";
    }

    if (isCompanyOpen()) {
      return `Aberto agora • até ${formatMenuTime(company.closing_time)}`;
    }

    return `Fechado agora • abre às ${formatMenuTime(company.opening_time)}`;
  }

  function getPreparationTimeLabel() {
    const preparationTime = Number(company?.average_preparation_time || 0);

    if (preparationTime <= 0) return null;

    return `${preparationTime} min`;
  }

  function resetDeliveryCalculation() {
    setDeliveryCalculated(false);
    setDeliveryDistanceKm(null);
    setDeliveryFee(0);
    setDeliveryEstimatedTime(null);
    setDeliveryRuleName(null);
  }

  function openProductModal(product: Product) {
    if (!isCompanyOpen()) {
      toast.warning("O estabelecimento está fechado no momento.");
      return;
    }

    setCreatedOrderNumber(null);
    setSelectedProduct(product);
    setSelectedOptions([]);
    setSelectedProductQuantity(1);
    setSelectedProductNotes("");
  }

  function closeProductModal() {
    setSelectedProduct(null);
    setSelectedOptions([]);
    setSelectedProductQuantity(1);
    setSelectedProductNotes("");
  }

  function addSimpleProductToCart(product: Product) {
    addConfiguredProductToCart(product, [], 1, "");
  }

  function handleProductClick(product: Product) {
    const groups = getProductOptionGroups(product.id);

    if (groups.length > 0) {
      openProductModal(product);
      return;
    }

    if (!isCompanyOpen()) {
      toast.warning("O estabelecimento está fechado no momento.");
      return;
    }

    addSimpleProductToCart(product);
    toast.success(`${product.name} adicionado ao carrinho.`);
  }

  function toggleOption(group: OptionGroup, option: OptionItem) {
    const groupOptions = selectedOptions.filter(
      (selectedOption) => selectedOption.groupId === group.id
    );

    const alreadySelected = groupOptions.some(
      (selectedOption) => selectedOption.optionItemId === option.id
    );

    if (alreadySelected) {
      setSelectedOptions((currentOptions) =>
        currentOptions.filter(
          (selectedOption) => selectedOption.optionItemId !== option.id
        )
      );
      return;
    }

    if (Number(group.max_select || 1) <= 1) {
      setSelectedOptions((currentOptions) => [
        ...currentOptions.filter(
          (selectedOption) => selectedOption.groupId !== group.id
        ),
        {
          groupId: group.id,
          groupName: group.name,
          optionItemId: option.id,
          optionName: option.name,
          priceDelta: Number(option.price_delta || 0),
          quantity: 1,
        },
      ]);
      return;
    }

    if (groupOptions.length >= Number(group.max_select || 1)) {
      toast.warning(`Você pode selecionar até ${group.max_select} opção(ões).`);
      return;
    }

    setSelectedOptions((currentOptions) => [
      ...currentOptions,
      {
        groupId: group.id,
        groupName: group.name,
        optionItemId: option.id,
        optionName: option.name,
        priceDelta: Number(option.price_delta || 0),
        quantity: 1,
      },
    ]);
  }

  function validateSelectedOptions(product: Product) {
    const groups = getProductOptionGroups(product.id);

    for (const group of groups) {
      const selectedCount = selectedOptions.filter(
        (option) => option.groupId === group.id
      ).length;

      const minSelect = Number(group.min_select || 0);
      const maxSelect = Number(group.max_select || 1);

      if ((group.required || minSelect > 0) && selectedCount < minSelect) {
        toast.warning(
          `Selecione pelo menos ${minSelect} opção(ões) em ${group.name}.`
        );
        return false;
      }

      if (selectedCount > maxSelect) {
        toast.warning(`Selecione no máximo ${maxSelect} opção(ões) em ${group.name}.`);
        return false;
      }
    }

    return true;
  }

  function handleAddConfiguredProduct() {
    if (!selectedProduct) return;

    if (!validateSelectedOptions(selectedProduct)) return;

    addConfiguredProductToCart(
      selectedProduct,
      selectedOptions,
      selectedProductQuantity,
      selectedProductNotes
    );

    toast.success(`${selectedProduct.name} adicionado ao carrinho.`);
    closeProductModal();
  }

  function addConfiguredProductToCart(
    product: Product,
    options: SelectedOption[],
    quantity: number,
    notes: string
  ) {
    if (!isCompanyOpen()) {
      toast.warning("O estabelecimento está fechado no momento.");
      return;
    }

    setCreatedOrderNumber(null);

    const cartId = getSelectionKey(product.id, options);

    setCart((currentCart) => {
      const itemExists = currentCart.find((item) => item.cartId === cartId);

      if (itemExists) {
        return currentCart.map((item) => {
          if (item.cartId !== cartId) return item;

          return {
            ...item,
            quantity: item.quantity + quantity,
            notes: notes || item.notes,
          };
        });
      }

      return [
        ...currentCart,
        {
          cartId,
          product,
          quantity,
          notes,
          selectedOptions: options,
        },
      ];
    });
  }

  function decreaseCartItem(cartId: string) {
    setCart((currentCart) => {
      return currentCart
        .map((item) => {
          if (item.cartId !== cartId) return item;

          return {
            ...item,
            quantity: item.quantity - 1,
          };
        })
        .filter((item) => item.quantity > 0);
    });
  }

  function increaseCartItem(cartId: string) {
    if (!isCompanyOpen()) {
      toast.warning("O estabelecimento está fechado no momento.");
      return;
    }

    setCart((currentCart) =>
      currentCart.map((item) => {
        if (item.cartId !== cartId) return item;

        return {
          ...item,
          quantity: item.quantity + 1,
        };
      })
    );
  }

  function removeCartItem(cartId: string) {
    setCart((currentCart) =>
      currentCart.filter((item) => item.cartId !== cartId)
    );
  }

  function updateCartItemNotes(cartId: string, notes: string) {
    setCart((currentCart) =>
      currentCart.map((item) => {
        if (item.cartId !== cartId) return item;

        return {
          ...item,
          notes,
        };
      })
    );
  }

  function clearCheckoutFields() {
    setCustomerName("");
    setCustomerPhone("");
    setOrderNotes("");
    setOrderType("pickup");
    setDeliveryZipCode("");
    setDeliveryAddress("");
    setDeliveryNumber("");
    setDeliveryNeighborhood("");
    setDeliveryComplement("");
    setDeliveryReference("");
    resetDeliveryCalculation();
  }

  async function handleSearchZipCode() {
    const zipCode = deliveryZipCode.replace(/\D/g, "");

    if (zipCode.length !== 8) {
      toast.warning("Informe um CEP válido com 8 dígitos.");
      return;
    }

    try {
      const response = await fetch(`https://viacep.com.br/ws/${zipCode}/json/`);
      const result = await response.json();

      if (!response.ok || result.erro) {
        toast.error("CEP não encontrado.");
        return;
      }

      setDeliveryAddress(result.logradouro || "");
      setDeliveryNeighborhood(result.bairro || "");

      resetDeliveryCalculation();

      toast.success("Endereço encontrado!");
    } catch {
      toast.error("Não foi possível buscar o CEP.");
    }
  }

  async function handleCalculateDelivery() {
    if (!company?.id) {
      toast.error("Empresa não encontrada.");
      return;
    }

    if (cart.length === 0) {
      toast.warning("Adicione produtos ao carrinho antes de calcular a entrega.");
      return;
    }

    if (
      !deliveryAddress.trim() ||
      !deliveryNumber.trim() ||
      !deliveryNeighborhood.trim()
    ) {
      toast.warning("Informe endereço, número e bairro para calcular a entrega.");
      return;
    }

    setCalculatingDelivery(true);
    resetDeliveryCalculation();

    const response = await fetch("/api/delivery/calculate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        companyId: company.id,
        subtotal: cartTotal,
        deliveryZipCode,
        deliveryAddress,
        deliveryNumber,
        deliveryNeighborhood,
        deliveryComplement,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      toast.error(result.error || "Não foi possível calcular a entrega.");
      setCalculatingDelivery(false);
      return;
    }

    setDeliveryCalculated(true);
    setDeliveryDistanceKm(result.distanceKm || null);
    setDeliveryFee(Number(result.deliveryFee || 0));
    setDeliveryEstimatedTime(result.estimatedTime || result.durationText || null);
    setDeliveryRuleName(result.ruleName || null);

    toast.success("Entrega calculada com sucesso!");

    setCalculatingDelivery(false);
  }

  async function handleCreatePanelOrder() {
    if (!isCompanyOpen()) {
      toast.warning("O estabelecimento está fechado no momento.");
      return;
    }

    if (!company?.id) {
      toast.error("Empresa não encontrada.");
      return;
    }

    if (cart.length === 0) {
      toast.warning("Adicione produtos ao carrinho.");
      return;
    }

    if (orderType === "pickup" && pickupMinimumMissing) {
      toast.warning(
        `O pedido mínimo para retirada é ${formatMoney(pickupMinimumOrder)}.`
      );
      return;
    }

    if (!customerName.trim()) {
      toast.warning("Informe seu nome.");
      return;
    }

    const normalizedPhone = customerPhone.replace(/\D/g, "");

    if (!normalizedPhone || normalizedPhone.length < 10) {
      toast.warning("Informe um telefone válido com DDD.");
      return;
    }

    if (orderType === "delivery") {
      if (
        !deliveryAddress.trim() ||
        !deliveryNumber.trim() ||
        !deliveryNeighborhood.trim()
      ) {
        toast.warning("Informe endereço, número e bairro para entrega.");
        return;
      }

      if (!deliveryCalculated || deliveryDistanceKm === null) {
        toast.warning("Calcule a entrega antes de confirmar o pedido.");
        return;
      }
    }

    setSubmittingOrder(true);

    const response = await fetch("/api/public-orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        companyId: company.id,
        customerName,
        customerPhone,
        orderNotes,
        orderType,
        deliveryZipCode,
        deliveryAddress,
        deliveryNumber,
        deliveryNeighborhood,
        deliveryComplement,
        deliveryReference,
        deliveryDistanceKm,
        items: cart.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
          notes: item.notes,
          unitPrice: getCartItemUnitTotal(item),
          options: item.selectedOptions.map((option) => ({
            optionGroupId: option.groupId,
            optionItemId: option.optionItemId,
            groupName: option.groupName,
            optionName: option.optionName,
            priceDelta: option.priceDelta,
            quantity: option.quantity,
          })),
        })),
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      toast.error(result.error || "Não foi possível enviar o pedido.");
      setSubmittingOrder(false);
      return;
    }

    setCreatedOrderNumber(result.order_number);
    setCart([]);
    setCartOpen(false);
    setCheckoutOpen(false);
    clearCheckoutFields();

    toast.success(`Pedido #${result.order_number} enviado com sucesso!`);

    setSubmittingOrder(false);
  }

  useEffect(() => {
    if (!slug) return;

    getCompany();
  }, [slug]);

  useEffect(() => {
    resetDeliveryCalculation();
  }, [
    orderType,
    deliveryZipCode,
    deliveryAddress,
    deliveryNumber,
    deliveryNeighborhood,
    deliveryComplement,
    cartTotal,
  ]);

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchCategory =
        selectedCategory === "all" || product.category_id === selectedCategory;

      const matchSearch =
        !normalizedSearch ||
        product.name.toLowerCase().includes(normalizedSearch) ||
        product.description?.toLowerCase().includes(normalizedSearch) ||
        getCategoryName(product).toLowerCase().includes(normalizedSearch);

      return matchCategory && matchSearch;
    });
  }, [products, selectedCategory, search]);

  const visibleMenuBanners = useMemo(() => {
    return menuBanners
      .filter(isMenuBannerVisible)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  }, [menuBanners]);

  const mainMenuBanner = visibleMenuBanners[0] || null;

  const currentDailySpecial = useMemo(() => {
    const currentDay = new Date().getDay();

    const special = dailySpecials
      .filter((item) => Number(item.day_of_week) === currentDay)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))[0];

    if (!special) return null;

    const product = products.find(
      (currentProduct) => currentProduct.id === special.product_id
    );

    if (!product) return null;

    return {
      ...special,
      product,
      dayLabel: dayLabels[currentDay],
    };
  }, [dailySpecials, products]);

  const featuredProducts = useMemo(() => {
    return products
      .filter((product) => product.id !== currentDailySpecial?.product.id)
      .slice(0, 6);
  }, [products, currentDailySpecial]);

  const groupedProducts = useMemo(() => {
    return categories
      .map((category) => ({
        category,
        products: filteredProducts.filter(
          (product) => product.category_id === category.id
        ),
      }))
      .filter((group) => group.products.length > 0);
  }, [categories, filteredProducts]);

  const preparationTimeLabel = getPreparationTimeLabel();
  const selectedProductGroups = selectedProduct
    ? getProductOptionGroups(selectedProduct.id)
    : [];
  const selectedProductOptionsTotal = getOptionsTotal(selectedOptions);
  const selectedProductUnitTotal = selectedProduct
    ? Number(selectedProduct.price || 0) + selectedProductOptionsTotal
    : 0;
  const selectedProductTotal = selectedProductUnitTotal * selectedProductQuantity;

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f3ef] text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
        <div className="mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center px-4">
          <div className="text-center">
            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-neutral-300 border-t-orange-500 dark:border-neutral-800 dark:border-t-orange-500" />

            <p className="mt-4 text-sm font-medium text-neutral-500 dark:text-neutral-400">
              Carregando cardápio...
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (!company) {
    return (
      <main className="min-h-screen bg-neutral-100 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
        <div className="mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center px-4">
          <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-center shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <Store className="mx-auto h-10 w-10 text-orange-500" />

            <h1 className="mt-4 text-2xl font-semibold">
              Cardápio não encontrado
            </h1>

            <p className="mt-2 max-w-sm text-sm leading-6 text-neutral-500 dark:text-neutral-400">
              Verifique se o link está correto ou entre em contato com o
              estabelecimento.
            </p>
          </div>
        </div>
      </main>
    );
  }

  const openNow = isCompanyOpen();

  return (
    <main className="min-h-screen bg-neutral-100 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <div className="fixed inset-x-0 top-0 z-40 border-b border-white/70 bg-white/85 shadow-sm shadow-neutral-950/5 backdrop-blur-2xl dark:border-neutral-800/70 dark:bg-neutral-950/80">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-2xl bg-orange-500 shadow-lg shadow-orange-500/20">
              {company.logo_url ? (
                <img
                  src={company.logo_url}
                  alt={company.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Store className="h-5 w-5 text-white" />
              )}
            </div>

            <div>
              <p className="font-semibold tracking-tight">{company.name}</p>

              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Cardápio digital
              </p>
            </div>
          </div>

          <button
            onClick={() => setCartOpen(true)}
            className="relative inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-600"
          >
            <ShoppingBag className="h-4 w-4" />
            Carrinho

            {cartItemsCount > 0 && (
              <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-500 px-1.5 text-xs font-semibold text-white ring-2 ring-white dark:bg-white dark:text-orange-600 dark:ring-neutral-950">
                {cartItemsCount}
              </span>
            )}
          </button>
        </div>
      </div>

      <section className="relative overflow-hidden pt-16">
        {company.banner_url ? (
          <div className="absolute inset-0">
            <img
              src={company.banner_url}
              alt={company.name}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-neutral-950/85 via-neutral-950/70 to-orange-950/60" />
          </div>
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_15%,rgba(249,115,22,0.34),transparent_30%),radial-gradient(circle_at_90%_0%,rgba(251,146,60,0.24),transparent_26%),linear-gradient(135deg,#171717,#0a0a0a)]" />
        )}

        <div className="absolute left-1/2 top-24 h-80 w-80 -translate-x-1/2 rounded-full bg-orange-500/20 blur-3xl" />

        <div className="relative mx-auto w-full max-w-6xl px-4 py-8 sm:py-12">
          <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <div>
              <div className="mt-6 flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[1.75rem] bg-white/10 ring-1 ring-white/15 backdrop-blur">
                  {company.logo_url ? (
                    <img
                      src={company.logo_url}
                      alt={company.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Store className="h-9 w-9 text-white" />
                  )}
                </div>

                <div className="min-w-0">
                  <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">
                    {company.name}
                  </h1>

                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-white/70 sm:text-base">
                    {company.public_message ||
                      "Escolha seus favoritos e envie o pedido diretamente para o restaurante."}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <div
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 ${
                    openNow
                      ? "bg-green-500/15 text-green-300 ring-green-400/20"
                      : "bg-red-500/15 text-red-300 ring-red-400/20"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      openNow ? "bg-green-400" : "bg-red-400"
                    }`}
                  />
                  {openNow ? "Aberto agora" : "Fechado agora"}
                </div>

                {company.opening_time && company.closing_time && (
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white/80 ring-1 ring-white/10">
                    <Clock className="h-4 w-4" />
                    {formatMenuTime(company.opening_time)} às {" "}
                    {formatMenuTime(company.closing_time)}
                  </div>
                )}

                {preparationTimeLabel && (
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white/80 ring-1 ring-white/10">
                    <ShoppingBag className="h-4 w-4" />
                    Preparo: {preparationTimeLabel}
                  </div>
                )}

                {(company.city || company.state) && (
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white/80 ring-1 ring-white/10">
                    <MapPin className="h-4 w-4" />
                    {[company.city, company.state].filter(Boolean).join(" - ")}
                  </div>
                )}
              </div>

              <div className="mt-6 grid max-w-xl grid-cols-2 gap-3 rounded-[1.5rem] border border-white/10 bg-white/10 p-2 backdrop-blur">
                <button
                  type="button"
                  onClick={() => setOrderType("pickup")}
                  className={`h-11 rounded-2xl text-sm font-semibold transition ${
                    orderType === "pickup"
                      ? "bg-white text-orange-600 shadow-lg shadow-black/10"
                      : "text-white/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  Retirada
                </button>

                <button
                  type="button"
                  onClick={() => setOrderType("delivery")}
                  className={`h-11 rounded-2xl text-sm font-semibold transition ${
                    orderType === "delivery"
                      ? "bg-white text-orange-600 shadow-lg shadow-black/10"
                      : "text-white/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  Delivery
                </button>
              </div>

              <p
                className={`mt-4 max-w-xl text-sm font-medium ${
                  openNow ? "text-green-300" : "text-red-300"
                }`}
              >
                {getOpeningStatusText()}
              </p>
            </div>

            <div className="relative hidden lg:block">
              <div className="absolute -inset-4 rounded-[2.5rem] bg-orange-500/20 blur-2xl" />

              <div className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-white/95 p-4 shadow-2xl shadow-black/20 dark:bg-neutral-950/95">
                {currentDailySpecial ? (
                  <div>
                    <div className="relative overflow-hidden rounded-[1.5rem] bg-neutral-100 dark:bg-neutral-900">
                      {currentDailySpecial.product.image_url ? (
                        <img
                          src={currentDailySpecial.product.image_url}
                          alt={currentDailySpecial.product.name}
                          className="h-72 w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-72 w-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(249,115,22,0.35),transparent_35%),linear-gradient(135deg,#171717,#404040)]">
                          <ShoppingBag className="h-14 w-14 text-white/70" />
                        </div>
                      )}

                      <div className="absolute left-4 top-4 rounded-full bg-orange-500 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow-lg shadow-orange-500/30">
                        Prato do dia
                      </div>
                    </div>

                    <div className="p-2 pt-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-orange-600 dark:text-orange-400">
                        Especial de {currentDailySpecial.dayLabel}
                      </p>

                      <div className="mt-2 flex items-start justify-between gap-4">
                        <div>
                          <h2 className="text-2xl font-bold tracking-tight">
                            {currentDailySpecial.product.name}
                          </h2>

                          <p className="mt-2 line-clamp-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                            {currentDailySpecial.description ||
                              currentDailySpecial.product.description ||
                              "Produto destacado automaticamente para hoje."}
                          </p>
                        </div>

                        <p className="shrink-0 text-xl font-bold text-orange-600 dark:text-orange-400">
                          {formatMoney(currentDailySpecial.product.price)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleProductClick(currentDailySpecial.product)}
                        disabled={!openNow}
                        className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Adicionar ao carrinho
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ) : mainMenuBanner ? (
                  <div>
                    <div className="relative overflow-hidden rounded-[1.5rem] bg-neutral-100 dark:bg-neutral-900">
                      {mainMenuBanner.image_url ? (
                        <img
                          src={mainMenuBanner.image_url}
                          alt={mainMenuBanner.title}
                          className="h-72 w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-72 w-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(249,115,22,0.35),transparent_35%),linear-gradient(135deg,#171717,#404040)]">
                          <Sparkles className="h-14 w-14 text-white/70" />
                        </div>
                      )}

                      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-neutral-950/80 to-transparent" />

                      <div className="absolute left-4 top-4 rounded-full bg-orange-500 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow-lg shadow-orange-500/30">
                        {mainMenuBanner.badge_text || "Promoção"}
                      </div>
                    </div>

                    <div className="p-2 pt-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-orange-600 dark:text-orange-400">
                        Destaque da loja
                      </p>

                      <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                        {mainMenuBanner.title}
                      </h2>

                      {mainMenuBanner.description && (
                        <p className="mt-2 line-clamp-3 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                          {mainMenuBanner.description}
                        </p>
                      )}

                      {mainMenuBanner.button_href && (
                        <a
                          href={mainMenuBanner.button_href}
                          className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
                        >
                          {mainMenuBanner.button_text || "Ver promoção"}
                          <Sparkles className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex min-h-96 flex-col items-center justify-center rounded-[1.5rem] bg-neutral-100 p-8 text-center dark:bg-neutral-900">
                    <ShoppingBag className="h-12 w-12 text-orange-500" />
                    <h2 className="mt-4 text-2xl font-bold tracking-tight">
                      Monte seu pedido
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                      Escolha produtos, personalize acréscimos e finalize pelo carrinho.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {createdOrderNumber && (
        <div className="mx-auto mt-6 max-w-6xl px-4">
          <div className="rounded-3xl border border-green-200 bg-green-50 p-4 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />

              <div>
                <p className="font-semibold">Pedido enviado com sucesso!</p>

                <p className="mt-1 text-sm">
                  Seu número de pedido é #{createdOrderNumber}. Aguarde a
                  confirmação do restaurante.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <section className="relative -mt-1 bg-neutral-100 pb-28 pt-6 dark:bg-neutral-950">
        <div className="mx-auto w-full max-w-6xl px-4">
          {company.public_message && (
            <div className="mb-5 rounded-3xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-orange-600 dark:text-orange-400" />

                <p className="text-sm leading-6 text-orange-700 dark:text-orange-300">
                  {company.public_message}
                </p>
              </div>
            </div>
          )}

          {visibleMenuBanners.length > 0 && selectedCategory === "all" && !search && (
            <div className="mb-5 -mx-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex gap-3 lg:grid lg:grid-cols-2">
                {visibleMenuBanners.slice(0, 4).map((banner) => (
                  <div
                    key={banner.id}
                    className="relative min-w-[86%] overflow-hidden rounded-[1.75rem] border border-orange-200 bg-white p-4 shadow-sm dark:border-orange-500/20 dark:bg-neutral-900 sm:min-w-[420px] lg:min-w-0"
                  >
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(249,115,22,0.16),transparent_34%)]" />

                    <div className="relative grid gap-4 sm:grid-cols-[1fr_132px] sm:items-center">
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-orange-700 ring-1 ring-orange-100 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20">
                          <Sparkles className="h-3.5 w-3.5" />
                          {banner.badge_text || "Promoção"}
                        </span>

                        <h3 className="mt-3 line-clamp-2 text-xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                          {banner.title}
                        </h3>

                        {banner.description && (
                          <p className="mt-2 line-clamp-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                            {banner.description}
                          </p>
                        )}

                        {banner.button_href && (
                          <a
                            href={banner.button_href}
                            className="mt-4 inline-flex h-10 items-center justify-center rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
                          >
                            {banner.button_text || "Ver agora"}
                          </a>
                        )}
                      </div>

                      <div className="hidden h-32 overflow-hidden rounded-[1.25rem] bg-neutral-100 dark:bg-neutral-800 sm:block">
                        {banner.image_url ? (
                          <img
                            src={banner.image_url}
                            alt={banner.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(249,115,22,0.35),transparent_35%),linear-gradient(135deg,#171717,#404040)]">
                            <Sparkles className="h-8 w-8 text-white/70" />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        <div className="sticky top-16 z-30 -mx-4 border-b border-neutral-200/70 bg-neutral-100/90 px-4 py-3 backdrop-blur-2xl dark:border-neutral-800/70 dark:bg-neutral-950/90">
          <div className="mx-auto w-full max-w-6xl">
            <div className="flex items-center gap-2">
              <div className="flex h-11 flex-1 items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
                <Search className="h-4 w-4 shrink-0 text-neutral-400" />

                <input
                  type="text"
                  placeholder="Buscar produto..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-transparent text-sm outline-none placeholder:text-neutral-400"
                />
              </div>

              <button
                onClick={() => setInfoOpen(true)}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-neutral-200 bg-white text-neutral-600 shadow-sm transition hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 sm:w-auto sm:px-4"
                aria-label="Informações"
              >
                <Info className="h-4 w-4" />

                <span className="ml-2 hidden text-sm font-semibold sm:inline">
                  Informações
                </span>
              </button>
            </div>

            <div className="-mx-4 mt-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex w-max gap-2">
                <button
                  onClick={() => setSelectedCategory("all")}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                    selectedCategory === "all"
                      ? "bg-orange-500 text-white shadow-lg shadow-orange-500/20"
                      : "bg-white text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-50 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-neutral-800 dark:hover:bg-neutral-800"
                  }`}
                >
                  Todos
                </button>

                {categories.map((category) => (
                  <button
                    key={category.id}
                    onClick={() => setSelectedCategory(category.id)}
                    className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                      selectedCategory === category.id
                        ? "bg-orange-500 text-white shadow-lg shadow-orange-500/20"
                        : "bg-white text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-50 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-neutral-800 dark:hover:bg-neutral-800"
                    }`}
                  >
                    {category.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

          {currentDailySpecial && selectedCategory === "all" && !search && (
            <div className="mt-7 overflow-hidden rounded-[2rem] border border-orange-200 bg-gradient-to-br from-orange-500 to-orange-600 p-1 shadow-xl shadow-orange-500/20 dark:border-orange-500/20">
              <div className="rounded-[1.75rem] bg-white/95 p-5 dark:bg-neutral-950/95">
                <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
                  <div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-orange-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-orange-700 ring-1 ring-orange-100 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-500/20">
                      <Sparkles className="h-4 w-4" />
                      {currentDailySpecial.title || "Prato do Dia"}
                    </div>

                    <h2 className="mt-4 text-3xl font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
                      {currentDailySpecial.product.name}
                    </h2>

                    <p className="mt-2 text-sm font-medium text-orange-600 dark:text-orange-400">
                      Especial de {currentDailySpecial.dayLabel}
                    </p>

                    <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                      {currentDailySpecial.description ||
                        currentDailySpecial.product.description ||
                        "Produto destacado automaticamente no cardápio de hoje."}
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      <span className="text-2xl font-semibold text-orange-600 dark:text-orange-400">
                        {formatMoney(currentDailySpecial.product.price)}
                      </span>

                      {getProductOptionGroups(currentDailySpecial.product.id).length > 0 && (
                        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                          Personalizável
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-[1.5rem] bg-neutral-100 dark:bg-neutral-900">
                    {currentDailySpecial.product.image_url ? (
                      <img
                        src={currentDailySpecial.product.image_url}
                        alt={currentDailySpecial.product.name}
                        className="h-64 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-64 w-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(249,115,22,0.35),transparent_35%),linear-gradient(135deg,#171717,#404040)]">
                        <ShoppingBag className="h-14 w-14 text-white/70" />
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleProductClick(currentDailySpecial.product)}
                  disabled={!openNow}
                  className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {openNow ? "Adicionar prato do dia" : "Loja fechada"}
                  <ShoppingBag className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {featuredProducts.length > 0 &&
            selectedCategory === "all" &&
            !search && (
              <div className="mt-7">
                <div className="mb-4 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-orange-600 dark:text-orange-400">
                      Recomendados
                    </p>

                    <h2 className="mt-1 text-2xl font-semibold tracking-tight">
                      Destaques do cardápio
                    </h2>
                  </div>

                  <span className="hidden rounded-full bg-white px-4 py-2 text-xs font-semibold text-neutral-500 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800 sm:inline-flex">
                    {featuredProducts.length} opções
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {featuredProducts.map((product, index) => (
                    <FeaturedProductCard
                      key={product.id}
                      product={product}
                      index={index}
                      onAdd={() => handleProductClick(product)}
                      formatMoney={formatMoney}
                      disabled={!openNow}
                      hasOptions={getProductOptionGroups(product.id).length > 0}
                    />
                  ))}
                </div>
              </div>
            )}

          <div className="mt-10">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-orange-600 dark:text-orange-400">
                  Produtos
                </p>

                <h2 className="mt-1 text-2xl font-semibold tracking-tight">
                  Faça seu pedido
                </h2>
              </div>

              <span className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-neutral-500 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                {filteredProducts.length} produto(s)
              </span>
            </div>

            {!openNow && (
              <div className="mb-5 overflow-hidden rounded-[1.75rem] border border-red-200 bg-red-50 dark:border-red-500/20 dark:bg-red-500/10">
                <div className="flex items-start gap-3 p-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400">
                    <Clock className="h-5 w-5" />
                  </div>

                  <div>
                    <p className="text-sm font-bold text-red-700 dark:text-red-400">
                      Loja fechada para pedidos agora
                    </p>

                    <p className="mt-1 text-sm leading-6 text-red-700/80 dark:text-red-300">
                      Você ainda pode consultar o cardápio. Os botões de compra serão liberados quando a loja abrir.
                    </p>

                    {company.opening_time && company.closing_time && (
                      <p className="mt-2 text-xs font-semibold text-red-700 dark:text-red-300">
                        Horário: {formatMenuTime(company.opening_time)} às {formatMenuTime(company.closing_time)}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {filteredProducts.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-neutral-300 bg-white p-8 text-center dark:border-neutral-800 dark:bg-neutral-900">
                <Search className="mx-auto h-8 w-8 text-neutral-400" />

                <h3 className="mt-3 font-semibold">
                  Nenhum produto encontrado
                </h3>

                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  Tente buscar por outro nome ou selecione outra categoria.
                </p>
              </div>
            ) : selectedCategory === "all" && !search ? (
              <div className="space-y-8">
                {groupedProducts.map((group) => (
                  <div key={group.category.id}>
                    <div className="mb-3 flex items-center gap-2">
                      <h3 className="text-lg font-semibold">
                        {group.category.name}
                      </h3>

                      <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700 dark:bg-orange-500/10 dark:text-orange-400">
                        {group.products.length}
                      </span>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      {group.products.map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          onAdd={() => handleProductClick(product)}
                          formatMoney={formatMoney}
                          getCategoryName={getCategoryName}
                          disabled={!openNow}
                          hasOptions={getProductOptionGroups(product.id).length > 0}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAdd={() => handleProductClick(product)}
                    formatMoney={formatMoney}
                    getCategoryName={getCategoryName}
                    disabled={!openNow}
                    hasOptions={getProductOptionGroups(product.id).length > 0}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {cartItemsCount > 0 && (
        <button
          onClick={() => setCartOpen(true)}
          className="fixed inset-x-4 bottom-4 z-40 mx-auto flex h-14 max-w-xl items-center justify-between rounded-[1.25rem] bg-orange-500 px-5 text-white shadow-2xl shadow-orange-500/30 ring-1 ring-orange-300/30 transition hover:-translate-y-0.5 hover:bg-orange-600 sm:bottom-6"
        >
          <span className="flex items-center gap-2 text-sm font-semibold">
            <ShoppingBag className="h-4 w-4" />
            {cartItemsCount} item(ns)
          </span>

          <span className="text-sm font-semibold">{formatMoney(cartTotal)}</span>
        </button>
      )}

      {selectedProduct && (
        <div className="fixed inset-0 z-50">
          <div
            onClick={closeProductModal}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />

          <div className="absolute inset-x-0 bottom-0 mx-auto max-h-[92vh] w-full max-w-2xl overflow-hidden rounded-t-[2rem] bg-white shadow-2xl dark:bg-neutral-950 sm:bottom-6 sm:rounded-[2rem]">
            <div className="max-h-[92vh] overflow-y-auto">
              <div className="relative h-48 bg-neutral-200 dark:bg-neutral-900">
                {selectedProduct.image_url ? (
                  <img
                    src={selectedProduct.image_url}
                    alt={selectedProduct.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(249,115,22,0.35),transparent_35%),linear-gradient(135deg,#171717,#404040)]">
                    <ShoppingBag className="h-12 w-12 text-white/70" />
                  </div>
                )}

                <button
                  onClick={closeProductModal}
                  className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/90 text-neutral-700 shadow-lg backdrop-blur transition hover:bg-white dark:bg-neutral-950/90 dark:text-neutral-300"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                      {getCategoryName(selectedProduct)}
                    </p>

                    <h3 className="mt-1 text-2xl font-semibold tracking-tight">
                      {selectedProduct.name}
                    </h3>

                    {selectedProduct.description && (
                      <p className="mt-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                        {selectedProduct.description}
                      </p>
                    )}
                  </div>

                  <p className="shrink-0 text-lg font-semibold text-orange-600 dark:text-orange-400">
                    {formatMoney(selectedProduct.price)}
                  </p>
                </div>

                <div className="mt-5 space-y-4">
                  {selectedProductGroups.map((group) => {
                    const currentGroupOptions = selectedOptions.filter(
                      (option) => option.groupId === group.id
                    );
                    const minSelect = Number(group.min_select || 0);
                    const maxSelect = Number(group.max_select || 1);

                    return (
                      <div
                        key={group.id}
                        className="rounded-3xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900"
                      >
                        <div className="mb-3 flex items-start justify-between gap-3">
                          <div>
                            <h4 className="font-semibold">{group.name}</h4>

                            {group.description && (
                              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                                {group.description}
                              </p>
                            )}
                          </div>

                          <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-semibold text-neutral-500 ring-1 ring-neutral-200 dark:bg-neutral-950 dark:ring-neutral-800">
                            {minSelect > 0 ? `mín. ${minSelect}` : "opcional"} • máx. {maxSelect}
                          </span>
                        </div>

                        <div className="space-y-2">
                          {(group.product_option_items || []).map((option) => {
                            const isSelected = currentGroupOptions.some(
                              (selectedOption) =>
                                selectedOption.optionItemId === option.id
                            );

                            return (
                              <button
                                key={option.id}
                                type="button"
                                onClick={() => toggleOption(group, option)}
                                className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition ${
                                  isSelected
                                    ? "border-orange-300 bg-orange-50 dark:border-orange-500/30 dark:bg-orange-500/10"
                                    : "border-neutral-200 bg-white hover:border-orange-200 hover:bg-orange-50 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-orange-500/20"
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <span
                                    className={`flex h-6 w-6 items-center justify-center rounded-lg border ${
                                      isSelected
                                        ? "border-orange-500 bg-orange-500 text-white"
                                        : "border-neutral-300 bg-white text-transparent dark:border-neutral-700 dark:bg-neutral-900"
                                    }`}
                                  >
                                    <Check className="h-4 w-4" />
                                  </span>

                                  <div>
                                    <p className="text-sm font-semibold">
                                      {option.name}
                                    </p>

                                    {option.description && (
                                      <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                                        {option.description}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <span className="text-sm font-semibold text-orange-600 dark:text-orange-400">
                                  {Number(option.price_delta || 0) > 0
                                    ? `+ ${formatMoney(option.price_delta)}`
                                    : "Grátis"}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-5 rounded-3xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Observação
                  </label>

                  <textarea
                    placeholder="Ex: sem açúcar, sem cebola, ponto da carne..."
                    value={selectedProductNotes}
                    onChange={(e) => setSelectedProductNotes(e.target.value)}
                    rows={2}
                    className="w-full resize-none rounded-2xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                  />
                </div>

                <div className="mt-5 flex items-center justify-between gap-4 rounded-3xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedProductQuantity((currentValue) =>
                          Math.max(currentValue - 1, 1)
                        )
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-2xl border border-neutral-300 transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
                    >
                      <Minus className="h-4 w-4" />
                    </button>

                    <span className="min-w-8 text-center font-semibold">
                      {selectedProductQuantity}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setSelectedProductQuantity((currentValue) =>
                          currentValue + 1
                        )
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-2xl border border-neutral-300 transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Total do item
                    </p>

                    <p className="text-xl font-semibold text-orange-600 dark:text-orange-400">
                      {formatMoney(selectedProductTotal)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddConfiguredProduct}
                  className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
                >
                  Adicionar ao carrinho
                  <ShoppingBag className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {cartOpen && (
        <div className="fixed inset-0 z-50">
          <div
            onClick={() => setCartOpen(false)}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />

          <div className="absolute inset-x-0 bottom-0 mx-auto max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-t-[2rem] bg-white shadow-2xl dark:bg-neutral-950 sm:bottom-6 sm:rounded-[2rem]">
            <div className="flex items-center justify-between border-b border-neutral-200 p-5 dark:border-neutral-800">
              <div>
                <h3 className="text-lg font-semibold">Seu pedido</h3>

                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  Revise os produtos antes de enviar.
                </p>
              </div>

              <button
                onClick={() => setCartOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 transition hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[55vh] space-y-3 overflow-y-auto p-5">
              {cart.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-neutral-300 p-8 text-center dark:border-neutral-800">
                  <ShoppingBag className="mx-auto h-8 w-8 text-neutral-400" />

                  <h4 className="mt-3 font-semibold">Carrinho vazio</h4>

                  <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                    Adicione produtos para montar seu pedido.
                  </p>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.cartId}
                    className="rounded-3xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h4 className="font-semibold">{item.product.name}</h4>

                        <p className="mt-1 text-sm text-orange-600 dark:text-orange-400">
                          {formatMoney(getCartItemUnitTotal(item))}
                        </p>

                        {item.selectedOptions.length > 0 && (
                          <div className="mt-2 space-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                            {item.selectedOptions.map((option) => (
                              <p key={option.optionItemId}>
                                + {option.optionName}
                                {option.priceDelta > 0
                                  ? ` (${formatMoney(option.priceDelta)})`
                                  : ""}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        onClick={() => removeCartItem(item.cartId)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-red-500 transition hover:bg-red-50 dark:hover:bg-red-500/10"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => decreaseCartItem(item.cartId)}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-300 bg-white transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:hover:bg-neutral-800"
                        >
                          <Minus className="h-4 w-4" />
                        </button>

                        <span className="min-w-6 text-center text-sm font-semibold">
                          {item.quantity}
                        </span>

                        <button
                          onClick={() => increaseCartItem(item.cartId)}
                          disabled={!openNow}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-300 bg-white transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-neutral-700 dark:bg-neutral-950 dark:hover:bg-neutral-800"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>

                      <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                        {formatMoney(getCartItemTotal(item))}
                      </p>
                    </div>

                    <textarea
                      placeholder="Observação. Ex: sem cebola, sem molho..."
                      value={item.notes}
                      onChange={(e) =>
                        updateCartItemNotes(item.cartId, e.target.value)
                      }
                      rows={2}
                      className="mt-4 w-full resize-none rounded-2xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                    />
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-neutral-200 p-5 dark:border-neutral-800">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                  Total
                </span>

                <span className="text-2xl font-semibold text-orange-600 dark:text-orange-400">
                  {formatMoney(cartTotal)}
                </span>
              </div>

              <button
                onClick={() => setCheckoutOpen(true)}
                disabled={cart.length === 0 || !openNow}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {openNow ? "Finalizar pedido" : "Loja fechada"}
              </button>

              <p className="mt-3 text-center text-xs text-neutral-500 dark:text-neutral-400">
                O pedido será enviado diretamente para o painel do restaurante.
              </p>
            </div>
          </div>
        </div>
      )}

      {checkoutOpen && (
        <div className="fixed inset-0 z-50">
          <div
            onClick={() => setCheckoutOpen(false)}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />

          <div className="absolute inset-x-4 top-16 mx-auto max-h-[90vh] max-w-lg overflow-y-auto rounded-[2rem] bg-white p-5 shadow-2xl dark:bg-neutral-950">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold">Finalizar pedido</h3>

                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  Informe seus dados para enviar o pedido ao restaurante.
                </p>
              </div>

              <button
                onClick={() => setCheckoutOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 transition hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Nome
                </label>

                <input
                  type="text"
                  placeholder="Digite seu nome"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Telefone / WhatsApp
                </label>

                <input
                  type="text"
                  placeholder="Ex: 31999999999"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Tipo de pedido
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOrderType("pickup")}
                    className={`h-11 rounded-xl border px-3 text-sm font-semibold transition ${
                      orderType === "pickup"
                        ? "border-orange-500 bg-orange-500 text-white"
                        : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    }`}
                  >
                    Retirada
                  </button>

                  <button
                    type="button"
                    onClick={() => setOrderType("delivery")}
                    className={`h-11 rounded-xl border px-3 text-sm font-semibold transition ${
                      orderType === "delivery"
                        ? "border-orange-500 bg-orange-500 text-white"
                        : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    }`}
                  >
                    Delivery
                  </button>
                </div>
              </div>

              {orderType === "pickup" && pickupMinimumOrder > 0 && (
                <div
                  className={`rounded-2xl border p-4 ${
                    pickupMinimumMissing
                      ? "border-yellow-200 bg-yellow-50 dark:border-yellow-500/20 dark:bg-yellow-500/10"
                      : "border-green-200 bg-green-50 dark:border-green-500/20 dark:bg-green-500/10"
                  }`}
                >
                  <p
                    className={`text-sm font-semibold ${
                      pickupMinimumMissing
                        ? "text-yellow-700 dark:text-yellow-400"
                        : "text-green-700 dark:text-green-400"
                    }`}
                  >
                    Pedido mínimo para retirada: {formatMoney(pickupMinimumOrder)}
                  </p>

                  {pickupMinimumMissing ? (
                    <p className="mt-1 text-sm text-yellow-700/80 dark:text-yellow-300">
                      Faltam {formatMoney(pickupMinimumOrder - cartTotal)} para
                      finalizar como retirada.
                    </p>
                  ) : (
                    <p className="mt-1 text-sm text-green-700/80 dark:text-green-300">
                      Pedido mínimo atingido.
                    </p>
                  )}
                </div>
              )}

              {orderType === "delivery" && (
                <div className="space-y-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      CEP
                    </label>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Ex: 31130000"
                        value={deliveryZipCode}
                        onChange={(e) => {
                          setDeliveryZipCode(e.target.value);
                          resetDeliveryCalculation();
                        }}
                        className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />

                      <button
                        type="button"
                        onClick={handleSearchZipCode}
                        className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-neutral-950 px-4 text-sm font-semibold text-white transition hover:bg-neutral-800 dark:bg-orange-500 dark:hover:bg-orange-600"
                      >
                        Buscar
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Rua / Endereço
                    </label>

                    <input
                      type="text"
                      placeholder="Rua / Endereço"
                      value={deliveryAddress}
                      onChange={(e) => {
                        setDeliveryAddress(e.target.value);
                        resetDeliveryCalculation();
                      }}
                      className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                        Número
                      </label>

                      <input
                        type="text"
                        placeholder="Ex: 724"
                        value={deliveryNumber}
                        onChange={(e) => {
                          setDeliveryNumber(e.target.value);
                          resetDeliveryCalculation();
                        }}
                        className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                        Bairro
                      </label>

                      <input
                        type="text"
                        placeholder="Ex: Cachoeirinha"
                        value={deliveryNeighborhood}
                        onChange={(e) => {
                          setDeliveryNeighborhood(e.target.value);
                          resetDeliveryCalculation();
                        }}
                        className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Complemento
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: Apto 202, bloco B"
                      value={deliveryComplement}
                      onChange={(e) => {
                        setDeliveryComplement(e.target.value);
                        resetDeliveryCalculation();
                      }}
                      className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Ponto de referência
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: Próximo ao mercado"
                      value={deliveryReference}
                      onChange={(e) => {
                        setDeliveryReference(e.target.value);
                        resetDeliveryCalculation();
                      }}
                      className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleCalculateDelivery}
                    disabled={calculatingDelivery}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-orange-500 dark:hover:bg-orange-600"
                  >
                    <Truck className="h-4 w-4" />
                    {calculatingDelivery
                      ? "Calculando entrega..."
                      : "Calcular entrega"}
                  </button>

                  {deliveryCalculated && (
                    <div className="rounded-2xl border border-green-200 bg-green-50 p-4 dark:border-green-500/20 dark:bg-green-500/10">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600 dark:text-green-400" />

                        <div>
                          <p className="text-sm font-semibold text-green-700 dark:text-green-400">
                            Entrega disponível
                          </p>

                          <div className="mt-2 space-y-1 text-sm text-green-700/90 dark:text-green-300">
                            {deliveryDistanceKm !== null && (
                              <p>
                                Distância aproximada:{" "}
                                <strong>
                                  {deliveryDistanceKm.toLocaleString("pt-BR")} km
                                </strong>
                              </p>
                            )}

                            {deliveryRuleName && (
                              <p>
                                Faixa: <strong>{deliveryRuleName}</strong>
                              </p>
                            )}

                            <p>
                              Taxa de entrega:{" "}
                              <strong>{formatMoney(deliveryFee)}</strong>
                            </p>

                            {deliveryEstimatedTime && (
                              <p>
                                Tempo estimado:{" "}
                                <strong>{deliveryEstimatedTime}</strong>
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Observação do pedido
                </label>

                <textarea
                  placeholder={
                    orderType === "delivery"
                      ? "Ex: tocar interfone, entregar na portaria..."
                      : "Ex: retirar no balcão, troco para R$100..."
                  }
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  rows={3}
                  className="w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-neutral-500 dark:text-neutral-400">
                      Subtotal
                    </span>

                    <span className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                      {formatMoney(cartTotal)}
                    </span>
                  </div>

                  {orderType === "delivery" && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-neutral-500 dark:text-neutral-400">
                        Taxa de entrega
                      </span>

                      <span className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        {deliveryCalculated
                          ? formatMoney(deliveryFee)
                          : "Calcule a entrega"}
                      </span>
                    </div>
                  )}

                  <div className="border-t border-neutral-200 pt-2 dark:border-neutral-800">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-neutral-500 dark:text-neutral-400">
                        Total
                      </span>

                      <span className="text-xl font-semibold text-orange-600 dark:text-orange-400">
                        {formatMoney(checkoutTotal)}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400">
                  {orderType === "delivery"
                    ? "Seu pedido será enviado ao restaurante como entrega."
                    : "Seu pedido será enviado ao restaurante para retirada."}
                </p>
              </div>

              <button
                onClick={handleCreatePanelOrder}
                disabled={
                  submittingOrder ||
                  pickupMinimumMissing ||
                  (orderType === "delivery" && !deliveryCalculated)
                }
                className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submittingOrder ? "Enviando pedido..." : "Confirmar pedido"}
              </button>
            </div>
          </div>
        </div>
      )}

      {infoOpen && (
        <div className="fixed inset-0 z-50">
          <div
            onClick={() => setInfoOpen(false)}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />

          <div className="absolute inset-x-4 top-24 mx-auto max-w-md rounded-[2rem] bg-white p-5 shadow-2xl dark:bg-neutral-950">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-orange-500">
                  {company.logo_url ? (
                    <img
                      src={company.logo_url}
                      alt={company.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Store className="h-6 w-6 text-white" />
                  )}
                </div>

                <div>
                  <h3 className="text-lg font-semibold">{company.name}</h3>

                  <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                    Informações do estabelecimento.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setInfoOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 transition hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {company.public_message && (
                <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
                  <p className="text-xs text-orange-700 dark:text-orange-400">
                    Mensagem
                  </p>

                  <p className="mt-1 text-sm font-medium text-orange-700 dark:text-orange-300">
                    {company.public_message}
                  </p>
                </div>
              )}

              {company.address && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Endereço
                  </p>

                  <p className="mt-1 text-sm font-medium">{company.address}</p>
                </div>
              )}

              {(company.city || company.state) && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Localização
                  </p>

                  <p className="mt-1 text-sm font-medium">
                    {[company.city, company.state].filter(Boolean).join(" - ")}
                  </p>
                </div>
              )}

              {company.opening_time && company.closing_time && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Horário de funcionamento
                  </p>

                  <p className="mt-1 text-sm font-medium">
                    {formatMenuTime(company.opening_time)} às{" "}
                    {formatMenuTime(company.closing_time)}
                  </p>

                  <p
                    className={`mt-2 text-xs font-semibold ${
                      openNow
                        ? "text-green-600 dark:text-green-400"
                        : "text-red-600 dark:text-red-400"
                    }`}
                  >
                    {getOpeningStatusText()}
                  </p>
                </div>
              )}

              {preparationTimeLabel && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Tempo médio de preparo
                  </p>

                  <p className="mt-1 text-sm font-medium">
                    {preparationTimeLabel}
                  </p>
                </div>
              )}

              {pickupMinimumOrder > 0 && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Pedido mínimo para retirada
                  </p>

                  <p className="mt-1 text-sm font-medium">
                    {formatMoney(pickupMinimumOrder)}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function FeaturedProductCard({
  product,
  index,
  onAdd,
  formatMoney,
  disabled,
  hasOptions,
}: {
  product: Product;
  index: number;
  onAdd: () => void;
  formatMoney: (value: number | null | undefined) => string;
  disabled?: boolean;
  hasOptions?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onAdd}
      disabled={disabled}
      className="group overflow-hidden rounded-[1.75rem] border border-neutral-200 bg-white text-left shadow-sm transition hover:-translate-y-1 hover:border-orange-200 hover:shadow-xl hover:shadow-orange-500/10 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-orange-500/20"
    >
      <div className="relative h-44 overflow-hidden bg-neutral-200 dark:bg-neutral-800">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(249,115,22,0.35),transparent_35%),linear-gradient(135deg,#171717,#404040)]">
            <ShoppingBag className="h-10 w-10 text-white/70" />
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-neutral-950/75 to-transparent" />

        <div className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-orange-600 shadow-sm backdrop-blur">
          {index === 0 ? "Mais pedido" : "Destaque"}
        </div>

        {hasOptions && (
          <div className="absolute bottom-3 left-3 rounded-full bg-orange-500 px-3 py-1 text-xs font-semibold text-white shadow-lg shadow-orange-500/20">
            Personalizável
          </div>
        )}
      </div>

      <div className="p-4">
        <h3 className="line-clamp-1 font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
          {product.name}
        </h3>

        {product.description && (
          <p className="mt-1 line-clamp-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
            {product.description}
          </p>
        )}

        <div className="mt-4 flex items-center justify-between gap-3">
          <div>
            {product.old_price && product.old_price > product.price && (
              <p className="text-xs text-neutral-400 line-through">
                {formatMoney(product.old_price)}
              </p>
            )}

            <p className="text-xl font-semibold text-orange-600 dark:text-orange-400">
              {formatMoney(product.price)}
            </p>
          </div>

          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/20 transition group-hover:bg-orange-600">
            <Plus className="h-5 w-5" />
          </span>
        </div>
      </div>
    </button>
  );
}

function ProductCard({
  product,
  onAdd,
  formatMoney,
  getCategoryName,
  disabled,
  hasOptions,
}: {
  product: Product;
  onAdd: () => void;
  formatMoney: (value: number | null | undefined) => string;
  getCategoryName: (product: Product) => string;
  disabled?: boolean;
  hasOptions?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onAdd}
      disabled={disabled}
      className="group grid grid-cols-[104px_1fr] gap-4 rounded-[1.75rem] border border-neutral-200 bg-white p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-lg hover:shadow-orange-500/10 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-orange-500/20 sm:grid-cols-[132px_1fr]"
    >
      <div className="relative h-28 overflow-hidden rounded-[1.35rem] bg-neutral-200 dark:bg-neutral-800 sm:h-32">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(249,115,22,0.35),transparent_35%),linear-gradient(135deg,#171717,#404040)]">
            <ShoppingBag className="h-8 w-8 text-white/70" />
          </div>
        )}

        {hasOptions && (
          <span className="absolute bottom-2 left-2 rounded-full bg-neutral-950/80 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">
            Acréscimos
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-col">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                {getCategoryName(product)}
              </p>

              <h3 className="mt-1 line-clamp-1 font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                {product.name}
              </h3>
            </div>

            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-neutral-950 text-white transition group-hover:bg-orange-500 dark:bg-orange-500 dark:group-hover:bg-orange-600">
              <Plus className="h-4 w-4" />
            </span>
          </div>

          {product.description && (
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
              {product.description}
            </p>
          )}
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 pt-3">
          <div>
            {product.old_price && product.old_price > product.price && (
              <p className="text-xs text-neutral-400 line-through">
                {formatMoney(product.old_price)}
              </p>
            )}

            <p className="text-lg font-bold text-orange-600 dark:text-orange-400">
              {formatMoney(product.price)}
            </p>
          </div>

          {hasOptions && (
            <span className="hidden rounded-full bg-orange-50 px-3 py-1 text-[11px] font-semibold text-orange-700 ring-1 ring-orange-100 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20 sm:inline-flex">
              Personalizar
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
