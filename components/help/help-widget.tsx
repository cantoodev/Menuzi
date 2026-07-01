"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  ArrowUp,
  ExternalLink,
  MessageCircle,
  Phone,
  X,
} from "lucide-react";

import { helpTutorials, type HelpTutorial } from "@/lib/help-tutorials";

const defaultThemeIds = [
  "first-settings",
  "cardapio-products",
  "accept-order",
  "use-pdv",
  "use-kds",
];

const contextualThemesByRoute: {
  startsWith: string;
  tutorialIds: string[];
}[] = [
  {
    startsWith: "/configuracoes",
    tutorialIds: ["first-settings", "visual-settings", "configure-delivery"],
  },
  {
    startsWith: "/cardapio",
    tutorialIds: [
      "cardapio-products",
      "cardapio-categories",
      "cardapio-options",
    ],
  },
  {
    startsWith: "/pedidos",
    tutorialIds: ["accept-order", "order-status", "print-vias"],
  },
  {
    startsWith: "/cozinha",
    tutorialIds: ["use-kds", "print-vias", "cardapio-products"],
  },
  {
    startsWith: "/financeiro",
    tutorialIds: ["open-cash", "use-pdv", "reports"],
  },
  {
    startsWith: "/vendas",
    tutorialIds: ["use-pdv", "open-cash", "cardapio-options"],
  },
  {
    startsWith: "/garcom",
    tutorialIds: ["waiter-mobile", "tables", "cardapio-options"],
  },
  {
    startsWith: "/mesas",
    tutorialIds: ["tables", "waiter-mobile", "print-vias"],
  },
  {
    startsWith: "/delivery",
    tutorialIds: ["configure-delivery", "accept-order", "order-status"],
  },
  {
    startsWith: "/estoque",
    tutorialIds: ["stock", "cardapio-products", "reports"],
  },
  {
    startsWith: "/relatorios",
    tutorialIds: ["reports", "open-cash", "use-pdv"],
  },
];

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function getTutorialById(id: string) {
  return helpTutorials.find((tutorial) => tutorial.id === id) || null;
}

function getContextualThemeIds(pathname: string) {
  const matchedRoute = contextualThemesByRoute.find((item) =>
    pathname.startsWith(item.startsWith),
  );

  return matchedRoute?.tutorialIds || defaultThemeIds;
}

function getThemeSuggestions(pathname: string) {
  const ids = getContextualThemeIds(pathname);
  const contextualTutorials = ids
    .map((id) => getTutorialById(id))
    .filter(Boolean) as HelpTutorial[];

  const remainingTutorials = helpTutorials.filter((tutorial) => {
    return !ids.includes(tutorial.id);
  });

  return [...contextualTutorials, ...remainingTutorials];
}

function findTutorialByText(value: string) {
  const normalizedValue = normalizeText(value.trim());

  if (!normalizedValue) return null;

  const exactMatch = helpTutorials.find((tutorial) => {
    return normalizeText(tutorial.title) === normalizedValue;
  });

  if (exactMatch) return exactMatch;

  return (
    helpTutorials.find((tutorial) => {
      const searchableContent = normalizeText(
        [
          tutorial.title,
          tutorial.category,
          tutorial.summary,
          tutorial.steps.join(" "),
          tutorial.tips?.join(" ") || "",
        ].join(" "),
      );

      return searchableContent.includes(normalizedValue);
    }) || null
  );
}

function getInitialMessage(pathname: string) {
  if (pathname.startsWith("/cardapio")) {
    return "Você está em Cardápio. Aqui você gerencia categorias, produtos, imagens, acréscimos, observações rápidas e envio ao KDS.";
  }

  if (pathname.startsWith("/pedidos")) {
    return "Você está em Pedidos. Escolha um tema para aceitar pedidos, mudar status, imprimir vias ou acompanhar pagamentos.";
  }

  if (pathname.startsWith("/cozinha")) {
    return "Você está no KDS. Posso te ajudar com preparo, via da cozinha e avanço dos pedidos.";
  }

  if (pathname.startsWith("/vendas")) {
    return "Você está no PDV. Posso te ajudar com venda rápida, opções do produto, pagamento e caixa.";
  }

  if (pathname.startsWith("/garcom")) {
    return "Você está no Garçom Mobile. Posso te ajudar a abrir comanda, lançar itens e enviar para a cozinha.";
  }

  if (pathname.startsWith("/mesas")) {
    return "Você está em Mesas. Posso te ajudar com comandas, itens, divisão e fechamento.";
  }

  if (pathname.startsWith("/estoque")) {
    return "Você está em Estoque. Posso te ajudar com insumos, ficha técnica e baixa automática.";
  }

  if (pathname.startsWith("/financeiro")) {
    return "Você está no Financeiro. Posso te ajudar a abrir caixa, registrar sangria/reforço e fechar o expediente.";
  }

  if (pathname.startsWith("/configuracoes")) {
    return "Você está em Configurações. Posso te ajudar com dados da loja, visual, recibo, delivery e operação.";
  }

  return "Escolha um tema abaixo ou digite sua dúvida.";
}

function TutorialMessage({
  tutorial,
  onBack,
}: {
  tutorial: HelpTutorial;
  onBack: () => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        <div className="mb-4 flex justify-end">
          <div className="max-w-[82%] rounded-[1.25rem] rounded-br-sm bg-orange-500 px-4 py-3 text-sm font-medium leading-6 text-white shadow-sm">
            {tutorial.title}
          </div>
        </div>

        <div className="mb-4 flex justify-start">
          <div className="max-w-[88%] rounded-[1.25rem] rounded-bl-sm border border-neutral-200 bg-white px-4 py-3 text-sm leading-6 text-neutral-700 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300">
            <p className="font-semibold text-neutral-950 dark:text-neutral-50">
              {tutorial.summary}
            </p>

            <ol className="mt-3 space-y-2">
              {tutorial.steps.map((step, index) => (
                <li key={`${tutorial.id}-${index}`} className="flex gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-500 text-[10px] font-bold text-white">
                    {index + 1}
                  </span>

                  <span>{step}</span>
                </li>
              ))}
            </ol>

            {tutorial.tips && tutorial.tips.length > 0 && (
              <div className="mt-3 rounded-2xl bg-orange-50 p-3 text-orange-800 dark:bg-orange-500/10 dark:text-orange-300">
                <p className="font-semibold">Dicas rápidas</p>

                <ul className="mt-1 space-y-1">
                  {tutorial.tips.map((tip, index) => (
                    <li key={`${tutorial.id}-tip-${index}`}>• {tip}</li>
                  ))}
                </ul>
              </div>
            )}

            {tutorial.actionHref && tutorial.actionLabel && (
              <Link
                href={tutorial.actionHref}
                className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-2xl bg-neutral-950 px-4 text-sm font-semibold text-white transition hover:bg-neutral-800 dark:bg-neutral-50 dark:text-neutral-950 dark:hover:bg-neutral-200"
              >
                {tutorial.actionLabel}
                <ExternalLink className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="mx-auto mt-2 flex h-10 items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white px-4 text-sm font-medium text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Ver outros temas
        </button>
      </div>
    </div>
  );
}

export function HelpWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [selectedTutorial, setSelectedTutorial] = useState<HelpTutorial | null>(
    null,
  );
  const [message, setMessage] = useState("");
  const [notFoundMessage, setNotFoundMessage] = useState("");

  const themeSuggestions = useMemo(() => {
    return getThemeSuggestions(pathname).slice(0, 8);
  }, [pathname]);

  const initialMessage = useMemo(() => {
    return getInitialMessage(pathname);
  }, [pathname]);

  function closeWidget() {
    setOpen(false);
    setSelectedTutorial(null);
    setMessage("");
    setNotFoundMessage("");
  }

  function handleSelectTutorial(tutorial: HelpTutorial) {
    setSelectedTutorial(tutorial);
    setMessage("");
    setNotFoundMessage("");
  }

  function handleSubmitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const tutorial = findTutorialByText(message);

    if (tutorial) {
      handleSelectTutorial(tutorial);
      return;
    }

    if (message.trim()) {
      setNotFoundMessage(
        "Não encontrei esse tutorial ainda. Escolha um dos temas abaixo ou tente buscar por cardápio, produto, categoria, pedido, caixa, KDS, delivery, garçom, mesa, estoque ou WhatsApp.",
      );
      setMessage("");
    }
  }

  return (
    <>
      {open && (
        <div className="fixed inset-x-3 bottom-20 z-50 flex h-[min(640px,calc(100vh-6rem))] flex-col overflow-hidden rounded-[1.6rem] border border-neutral-200 bg-white shadow-2xl shadow-neutral-950/15 dark:border-neutral-800 dark:bg-neutral-950 dark:shadow-black/40 sm:inset-x-auto sm:right-5 sm:w-[360px]">
          <div className="relative overflow-hidden bg-neutral-950 px-4 py-4 text-white">
            <div className="pointer-events-none absolute inset-0 opacity-20">
              <div className="absolute -right-12 -top-12 h-32 w-32 rounded-full bg-orange-500 blur-2xl" />
              <div className="absolute -bottom-16 left-8 h-28 w-28 rounded-full bg-green-500 blur-2xl" />
            </div>

            <div className="relative flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">
                  Por favor, escolha um tutorial!
                </p>

                <p className="mt-1 text-xs text-white/65">
                  Ajuda automática do Menuzi
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white">
                  <Phone className="h-4 w-4" />
                </div>

                <button
                  type="button"
                  onClick={closeWidget}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/15 hover:text-white"
                  aria-label="Fechar ajuda"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {selectedTutorial ? (
            <TutorialMessage
              tutorial={selectedTutorial}
              onBack={() => setSelectedTutorial(null)}
            />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
                <div className="mb-8 flex justify-start">
                  <div className="max-w-[86%] rounded-[1.25rem] rounded-bl-sm border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm leading-6 text-neutral-600 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300">
                    {initialMessage}
                  </div>
                </div>

                <div className="flex min-h-[250px] flex-col justify-end">
                  {notFoundMessage && (
                    <div className="mb-4 flex justify-start">
                      <div className="max-w-[86%] rounded-[1.25rem] rounded-bl-sm bg-red-50 px-4 py-3 text-sm leading-6 text-red-700 dark:bg-red-500/10 dark:text-red-300">
                        {notFoundMessage}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {themeSuggestions.map((tutorial) => (
                      <button
                        key={tutorial.id}
                        type="button"
                        onClick={() => handleSelectTutorial(tutorial)}
                        className="rounded-full border border-orange-500 bg-white px-4 py-2 text-sm font-medium text-orange-700 transition hover:bg-orange-50 dark:bg-neutral-950 dark:text-orange-400 dark:hover:bg-orange-500/10"
                      >
                        {tutorial.title}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          <form
            onSubmit={handleSubmitMessage}
            className="flex h-[68px] shrink-0 items-center gap-2 border-t border-neutral-200 bg-white px-4 dark:border-neutral-800 dark:bg-neutral-950"
          >
            <input
              type="text"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Digite sua mensagem"
              className="min-w-0 flex-1 bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50 dark:placeholder:text-neutral-500"
            />

            <button
              type="submit"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-500 text-white transition hover:bg-green-600 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={!message.trim()}
              aria-label="Enviar mensagem"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((currentValue) => !currentValue)}
        className="fixed bottom-4 right-4 z-50 flex h-11 w-11 items-center justify-center rounded-full bg-orange-500 text-white shadow-xl shadow-orange-500/25 ring-1 ring-white/20 transition hover:-translate-y-0.5 hover:bg-orange-600 focus:outline-none focus:ring-4 focus:ring-orange-500/25 dark:ring-neutral-950 sm:bottom-5 sm:right-5"
        aria-label={open ? "Fechar ajuda" : "Abrir ajuda"}
      >
        {open ? (
          <X className="h-5 w-5" />
        ) : (
          <MessageCircle className="h-5 w-5" />
        )}

        {!open && (
          <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-green-500 ring-2 ring-white dark:ring-neutral-950" />
        )}
      </button>
    </>
  );
}
