"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, Star } from "lucide-react";
import { toast } from "sonner";

import { MenuziLogo } from "@/components/brand/menuzi-logo";

type ReviewData = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
};

type ValidateReviewTokenResponse = {
  success: boolean;
  error?: string;
  alreadyReviewed?: boolean;
  review?: ReviewData;
  company?: {
    id: string;
    name: string | null;
  };
  order?: {
    id: string;
    orderNumber: number | null;
  };
  customer?: {
    name: string;
  };
};

type SubmitReviewResponse = {
  success: boolean;
  error?: string;
  message?: string;
};

function getTokenFromParams(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value[0] || "";
  }

  return value || "";
}

function getRatingLabel(rating: number) {
  if (rating <= 1) return "Ruim";
  if (rating === 2) return "Regular";
  if (rating === 3) return "Boa";
  if (rating === 4) return "Muito boa";

  return "Excelente";
}

function getOrderLabel(orderNumber: number | null | undefined) {
  if (!orderNumber) {
    return "pedido";
  }

  return `pedido #${orderNumber}`;
}

export default function ReviewOrderPage() {
  const params = useParams();
  const token = useMemo(() => {
    return getTokenFromParams(params?.token as string | string[] | undefined);
  }, [params?.token]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [companyName, setCompanyName] = useState("Restaurante");
  const [orderNumber, setOrderNumber] = useState<number | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");

  const validateToken = useCallback(async () => {
    if (!token) {
      setErrorMessage("Link de avaliação inválido.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage("");

    try {
      const response = await fetch(`/api/reviews/token/${token}`, {
        method: "GET",
        cache: "no-store",
      });

      const result = (await response.json()) as ValidateReviewTokenResponse;

      if (!response.ok || !result.success) {
        setErrorMessage(
          result.error || "Não foi possível carregar essa avaliação.",
        );
        return;
      }

      setAlreadyReviewed(Boolean(result.alreadyReviewed));
      setCompanyName(result.company?.name || "Restaurante");
      setOrderNumber(result.order?.orderNumber || null);

      if (result.review) {
        setRating(Number(result.review.rating || 0));
        setComment(result.review.comment || "");
      }
    } catch {
      setErrorMessage("Não foi possível carregar essa avaliação.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void validateToken();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [validateToken]);

  async function handleSubmitReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (rating < 1 || rating > 5) {
      toast.warning("Selecione uma nota de 1 a 5 estrelas.");
      return;
    }

    setSubmitting(true);
    setErrorMessage("");

    try {
      const response = await fetch("/api/reviews/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          token,
          rating,
          comment,
        }),
      });

      const result = (await response.json()) as SubmitReviewResponse;

      if (!response.ok || !result.success) {
        toast.error(result.error || "Não foi possível enviar sua avaliação.");
        return;
      }

      setSubmitted(true);
      toast.success(result.message || "Avaliação enviada com sucesso.");
    } catch {
      toast.error("Não foi possível enviar sua avaliação.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-8 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <div className="w-full max-w-xl">
        <div className="mb-6 flex justify-center">
          <MenuziLogo size="md" />
        </div>

        <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
          {loading ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
                <Loader2 className="h-5 w-5 animate-spin text-orange-500" />
              </div>

              <p className="mt-4 text-sm font-medium text-neutral-500 dark:text-neutral-400">
                Carregando avaliação...
              </p>
            </div>
          ) : errorMessage ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600 ring-1 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/20">
                <AlertTriangle className="h-7 w-7" />
              </div>

              <h1 className="mt-5 text-2xl font-semibold tracking-tight">
                Link indisponível
              </h1>

              <p className="mt-2 max-w-sm text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                {errorMessage}
              </p>
            </div>
          ) : submitted || alreadyReviewed ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-green-50 text-green-600 ring-1 ring-green-200 dark:bg-green-500/10 dark:text-green-300 dark:ring-green-500/20">
                <CheckCircle2 className="h-8 w-8" />
              </div>

              <h1 className="mt-5 text-2xl font-semibold tracking-tight">
                Obrigado pela avaliação!
              </h1>

              <p className="mt-2 max-w-sm text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                Sua opinião ajuda o restaurante a melhorar e também ajuda novos
                clientes a comprarem com mais confiança.
              </p>

              {rating > 0 && (
                <div className="mt-5 flex items-center justify-center gap-1">
                  {Array.from({ length: 5 }).map((_, index) => {
                    const starValue = index + 1;

                    return (
                      <Star
                        key={starValue}
                        className={`h-5 w-5 ${
                          starValue <= rating
                            ? "fill-orange-400 text-orange-400"
                            : "text-neutral-300 dark:text-neutral-700"
                        }`}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmitReview}>
              <div className="border-b border-neutral-200 p-6 dark:border-neutral-800 sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-500">
                  Avaliação verificada
                </p>

                <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
                  Como foi sua experiência?
                </h1>

                <p className="mt-3 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                  Avalie o {getOrderLabel(orderNumber)} em{" "}
                  <span className="font-semibold text-neutral-700 dark:text-neutral-200">
                    {companyName}
                  </span>
                  . Leva menos de 10 segundos.
                </p>
              </div>

              <div className="space-y-6 p-6 sm:p-8">
                <div>
                  <div className="flex items-center justify-center gap-2">
                    {Array.from({ length: 5 }).map((_, index) => {
                      const starValue = index + 1;
                      const isSelected = starValue <= rating;

                      return (
                        <button
                          key={starValue}
                          type="button"
                          onClick={() => setRating(starValue)}
                          className="rounded-xl p-1 transition hover:-translate-y-0.5 focus:outline-none focus:ring-4 focus:ring-orange-500/10"
                          aria-label={`Avaliar com ${starValue} estrela${
                            starValue > 1 ? "s" : ""
                          }`}
                        >
                          <Star
                            className={`h-10 w-10 transition ${
                              isSelected
                                ? "fill-orange-400 text-orange-400"
                                : "text-neutral-300 hover:text-orange-300 dark:text-neutral-700"
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  <p className="mt-3 text-center text-sm font-semibold text-neutral-700 dark:text-neutral-200">
                    {rating > 0
                      ? getRatingLabel(rating)
                      : "Toque nas estrelas para avaliar"}
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Comentário opcional
                  </label>

                  <textarea
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    maxLength={500}
                    rows={4}
                    placeholder="Conte rapidamente como foi sua experiência..."
                    className="w-full resize-none rounded-2xl border border-neutral-300 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-neutral-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 dark:border-neutral-700 dark:bg-neutral-950 dark:placeholder:text-neutral-500"
                  />

                  <div className="mt-2 flex items-center justify-between gap-3 text-xs text-neutral-400">
                    <span>Seu nome será exibido de forma abreviada.</span>
                    <span>{comment.length}/500</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-bold text-white shadow-xl shadow-orange-500/20 transition hover:-translate-y-0.5 hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Enviando avaliação...
                    </>
                  ) : (
                    "Enviar avaliação"
                  )}
                </button>

                <p className="text-center text-xs leading-5 text-neutral-400">
                  Avaliação vinculada a um pedido real. Seus dados pessoais não
                  serão exibidos publicamente.
                </p>
              </div>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
