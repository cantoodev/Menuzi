"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  Search,
  Star,
} from "lucide-react";
import { toast } from "sonner";

import { ContentCard } from "@/components/layout/content-card";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";

type ReviewStatus = "published" | "hidden";
type StatusFilter = "all" | ReviewStatus;
type RatingFilter = "all" | "1" | "2" | "3" | "4" | "5";

type ReviewOrder = {
  number: number | null;
  total: number;
  type: string | null;
  createdAt: string | null;
};

type StoreReview = {
  id: string;
  orderId: string;
  customerDisplayName: string;
  customerPhoneMasked: string;
  rating: number;
  comment: string | null;
  status: ReviewStatus;
  hiddenReason: string | null;
  createdAt: string;
  updatedAt: string;
  order: ReviewOrder;
};

type ReviewsSummary = {
  average: number;
  total: number;
  published: number;
  hidden: number;
};

type ReviewsResponse = {
  success?: boolean;
  error?: string;
  summary?: ReviewsSummary;
  reviews?: StoreReview[];
};

type PatchReviewResponse = {
  success?: boolean;
  error?: string;
  review?: StoreReview;
};

const emptySummary: ReviewsSummary = {
  average: 0,
  total: 0,
  published: 0,
  hidden: 0,
};

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";

  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function getOrderTypeLabel(value: string | null | undefined) {
  if (value === "delivery") return "Delivery";
  if (value === "pickup") return "Retirada";

  return "Pedido";
}

function getStatusLabel(status: ReviewStatus) {
  if (status === "published") return "Publicado";

  return "Oculto";
}

function getStatusClasses(status: ReviewStatus) {
  if (status === "published") {
    return "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400";
  }

  return "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300";
}

function getAverageLabel(value: number) {
  if (value <= 0) return "-";

  return value.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function normalizeSearchText(value: string | null | undefined) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function RatingStars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, index) => {
        const starValue = index + 1;

        return (
          <Star
            key={starValue}
            className={`h-4 w-4 ${
              starValue <= rating
                ? "fill-orange-400 text-orange-400"
                : "text-neutral-300 dark:text-neutral-700"
            }`}
          />
        );
      })}
    </div>
  );
}

export default function StoreReviewsPage() {
  const [summary, setSummary] = useState<ReviewsSummary>(emptySummary);
  const [reviews, setReviews] = useState<StoreReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>("all");
  const [search, setSearch] = useState("");
  const [updatingReviewId, setUpdatingReviewId] = useState<string | null>(null);

  const loadReviews = useCallback(async (options?: { silent?: boolean }) => {
    if (options?.silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const response = await fetch("/api/reviews/manage", {
        cache: "no-store",
      });

      const result = (await response.json()) as ReviewsResponse;

      if (!response.ok || !result.success) {
        toast.error(result.error || "Erro ao carregar avaliações.");
        return;
      }

      setSummary(result.summary || emptySummary);
      setReviews(result.reviews || []);
    } catch {
      toast.error("Erro ao carregar avaliações.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadReviews();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadReviews]);

  const filteredReviews = useMemo(() => {
    const normalizedSearch = normalizeSearchText(search.trim());

    return reviews.filter((review) => {
      const matchesStatus =
        statusFilter === "all" || review.status === statusFilter;
      const matchesRating =
        ratingFilter === "all" || review.rating === Number(ratingFilter);
      const matchesSearch =
        !normalizedSearch ||
        normalizeSearchText(review.customerDisplayName).includes(
          normalizedSearch,
        ) ||
        normalizeSearchText(review.comment).includes(normalizedSearch) ||
        String(review.order.number || "").includes(normalizedSearch);

      return matchesStatus && matchesRating && matchesSearch;
    });
  }, [ratingFilter, reviews, search, statusFilter]);

  async function updateReviewStatus(review: StoreReview, status: ReviewStatus) {
    const hiddenReason =
      status === "hidden"
        ? window.prompt(
            "Motivo para ocultar esta avaliação (opcional):",
            review.hiddenReason || "",
          )
        : null;

    setUpdatingReviewId(review.id);

    try {
      const response = await fetch("/api/reviews/manage", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reviewId: review.id,
          status,
          hiddenReason,
        }),
      });

      const result = (await response.json()) as PatchReviewResponse;

      if (!response.ok || !result.success || !result.review) {
        toast.error(result.error || "Erro ao atualizar avaliação.");
        return;
      }

      setReviews((currentReviews) => {
        return currentReviews.map((currentReview) => {
          if (currentReview.id !== result.review?.id) return currentReview;

          return result.review;
        });
      });

      setSummary((currentSummary) => {
        const wasPublished = review.status === "published";
        const willBePublished = result.review?.status === "published";

        if (wasPublished === willBePublished) {
          return currentSummary;
        }

        return {
          ...currentSummary,
          published: currentSummary.published + (willBePublished ? 1 : -1),
          hidden: currentSummary.hidden + (willBePublished ? -1 : 1),
        };
      });

      toast.success(
        status === "published"
          ? "Avaliação publicada novamente."
          : "Avaliação ocultada.",
      );

      void loadReviews({ silent: true });
    } catch {
      toast.error("Erro ao atualizar avaliação.");
    } finally {
      setUpdatingReviewId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Avaliações"
        description="Acompanhe as avaliações verificadas feitas por clientes após pedidos finalizados."
      />

      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard
          label="Média pública"
          value={getAverageLabel(summary.average)}
          description="Somente publicadas"
          icon={Star}
        />

        <MetricCard
          label="Total"
          value={summary.total}
          description="Avaliações recebidas"
          icon={CheckCircle2}
        />

        <MetricCard
          label="Publicadas"
          value={summary.published}
          description="Aparecem no cardápio"
          icon={Eye}
        />

        <MetricCard
          label="Ocultas"
          value={summary.hidden}
          description="Não aparecem ao cliente"
          icon={EyeOff}
        />
      </div>

      <ContentCard
        title="Avaliações verificadas"
        description="Cada avaliação vem de um pedido real. Você pode ocultar comentários inadequados, mas não editar o conteúdo do cliente."
      >
        <div className="mb-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_170px_170px_auto]">
          <div className="flex h-11 items-center gap-3 rounded-xl border border-neutral-300 bg-white px-3 dark:border-neutral-700 dark:bg-neutral-950">
            <Search className="h-4 w-4 text-neutral-400" />

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por cliente, pedido ou comentário"
              className="w-full bg-transparent text-sm outline-none placeholder:text-neutral-400"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as StatusFilter)
            }
            className="h-11 rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none dark:border-neutral-700 dark:bg-neutral-950"
          >
            <option value="all">Todos os status</option>
            <option value="published">Publicadas</option>
            <option value="hidden">Ocultas</option>
          </select>

          <select
            value={ratingFilter}
            onChange={(event) =>
              setRatingFilter(event.target.value as RatingFilter)
            }
            className="h-11 rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none dark:border-neutral-700 dark:bg-neutral-950"
          >
            <option value="all">Todas as notas</option>
            <option value="5">5 estrelas</option>
            <option value="4">4 estrelas</option>
            <option value="3">3 estrelas</option>
            <option value="2">2 estrelas</option>
            <option value="1">1 estrela</option>
          </select>

          <button
            type="button"
            onClick={() => loadReviews({ silent: true })}
            disabled={refreshing || loading}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            Atualizar
          </button>
        </div>

        {loading ? (
          <div className="flex min-h-72 items-center justify-center rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-800">
            <div className="text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-orange-500" />

              <p className="mt-3 text-sm text-neutral-500 dark:text-neutral-400">
                Carregando avaliações...
              </p>
            </div>
          </div>
        ) : filteredReviews.length === 0 ? (
          <EmptyState
            icon={AlertTriangle}
            title="Nenhuma avaliação encontrada"
            description="Quando clientes avaliarem pedidos finalizados, os comentários aparecerão aqui."
          />
        ) : (
          <div className="space-y-3">
            {filteredReviews.map((review) => {
              const updating = updatingReviewId === review.id;
              const orderLabel = review.order.number
                ? `#${review.order.number}`
                : "Sem número";

              return (
                <div
                  key={review.id}
                  className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                          {review.customerDisplayName}
                        </p>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusClasses(
                            review.status,
                          )}`}
                        >
                          {getStatusLabel(review.status)}
                        </span>

                        <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700 dark:bg-orange-500/10 dark:text-orange-400">
                          Pedido verificado
                        </span>

                        {review.customerPhoneMasked && (
                          <span className="text-xs text-neutral-400">
                            {review.customerPhoneMasked}
                          </span>
                        )}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <RatingStars rating={review.rating} />

                        <span className="text-xs text-neutral-400">
                          {formatDateTime(review.createdAt)}
                        </span>
                      </div>

                      <p className="mt-3 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                        {review.comment ||
                          "Cliente avaliou a experiência sem comentário."}
                      </p>

                      {review.status === "hidden" && review.hiddenReason && (
                        <p className="mt-3 rounded-xl bg-neutral-100 px-3 py-2 text-xs leading-5 text-neutral-500 dark:bg-neutral-900 dark:text-neutral-400">
                          Motivo: {review.hiddenReason}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-neutral-500 dark:text-neutral-400">
                        <span>Pedido {orderLabel}</span>
                        <span>• {getOrderTypeLabel(review.order.type)}</span>
                        <span>• {formatMoney(review.order.total)}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Link
                        href={`/pedidos/${review.orderId}`}
                        className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                      >
                        Ver pedido
                      </Link>

                      {review.status === "published" ? (
                        <button
                          type="button"
                          onClick={() => updateReviewStatus(review, "hidden")}
                          disabled={updating}
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20"
                        >
                          {updating ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <EyeOff className="h-4 w-4" />
                          )}
                          Ocultar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            updateReviewStatus(review, "published")
                          }
                          disabled={updating}
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {updating ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                          Publicar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ContentCard>
    </div>
  );
}

function MetricCard({
  label,
  value,
  description,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  description: string;
  icon: typeof Star;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
            {label}
          </p>

          <p className="mt-2 text-2xl font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
            {value}
          </p>

          <p className="mt-1 text-xs text-neutral-400 dark:text-neutral-500">
            {description}
          </p>
        </div>

        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}
