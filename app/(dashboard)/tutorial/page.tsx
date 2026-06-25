import {
  BookOpenCheck,
  ChefHat,
  ClipboardList,
  CreditCard,
  HelpCircle,
  MessageCircle,
  Package,
  QrCode,
  Settings,
  Store,
  Table2,
  Wallet,
} from "lucide-react";

import { ContentCard } from "@/components/layout/content-card";
import { PageHeader } from "@/components/layout/page-header";

type TutorialStep = {
  title: string;
  description: string;
};

type TutorialSection = {
  title: string;
  description: string;
  icon: typeof Store;
  steps: TutorialStep[];
};

const tutorialSections: TutorialSection[] = [
  {
    title: "Primeiros passos",
    description: "Configure a base da loja antes de começar a vender.",
    icon: Store,
    steps: [
      {
        title: "Complete as configurações da loja",
        description:
          "Acesse Configurações e revise nome do restaurante, WhatsApp, horários, endereço, logo, banner e dados do recibo.",
      },
      {
        title: "Confira o horário de funcionamento",
        description:
          "O cardápio digital respeita os horários cadastrados. Fora do horário, o cliente ainda visualiza o cardápio, mas não consegue finalizar pedidos.",
      },
      {
        title: "Abra o caixa do dia",
        description:
          "Antes de vender, acesse Financeiro e abra o caixa. Isso mantém os pagamentos e movimentações organizados.",
      },
    ],
  },
  {
    title: "Cardápio digital",
    description: "Cadastre produtos, categorias, acréscimos e publique o QR Code.",
    icon: QrCode,
    steps: [
      {
        title: "Cadastre categorias",
        description:
          "Crie categorias como Lanches, Bebidas, Porções, Pratos, Sobremesas ou Combos para organizar o cardápio.",
      },
      {
        title: "Cadastre produtos",
        description:
          "Adicione nome, descrição, preço, imagem e categoria. Marque se o produto deve ou não ir para a cozinha/KDS.",
      },
      {
        title: "Configure acréscimos",
        description:
          "Use grupos de acréscimos para adicionais como bacon, queijo, borda recheada, complementos de açaí e opções similares.",
      },
      {
        title: "Compartilhe o QR Code",
        description:
          "Na aba Publicação, copie o link público ou baixe o QR Code para divulgar aos clientes.",
      },
    ],
  },
  {
    title: "Pedidos",
    description: "Acompanhe pedidos do cardápio, mesas, balcão e delivery.",
    icon: ClipboardList,
    steps: [
      {
        title: "Receba novos pedidos",
        description:
          "Pedidos feitos pelo cardápio digital aparecem como Aguardando confirmação na central de pedidos.",
      },
      {
        title: "Aceite o pedido",
        description:
          "Ao aceitar, os itens configurados para cozinha são enviados ao KDS. Itens prontos, como água ou refrigerante, podem ficar fora da cozinha.",
      },
      {
        title: "Imprima recibos e vias",
        description:
          "Use Resumo para imprimir o recibo detalhado e Via cozinha para imprimir apenas os itens de preparo.",
      },
      {
        title: "Acompanhe status",
        description:
          "Use os status do pedido, pagamento e cozinha para manter a operação organizada.",
      },
    ],
  },
  {
    title: "Mesas e garçom",
    description: "Controle comandas presenciais e atendimento mobile.",
    icon: Table2,
    steps: [
      {
        title: "Abra uma comanda",
        description:
          "Acesse Mesas ou Garçom, selecione a mesa e abra uma comanda para iniciar o atendimento.",
      },
      {
        title: "Adicione itens",
        description:
          "Selecione produtos, quantidade e observações. O sistema envia ao KDS somente o que estiver configurado para cozinha.",
      },
      {
        title: "Acompanhe a preparação",
        description:
          "Itens em preparo, prontos e entregues podem ser acompanhados pela tela da mesa ou pelo módulo de cozinha.",
      },
      {
        title: "Feche a conta",
        description:
          "No fechamento, registre os pagamentos e finalize a comanda. O caixa recebe as movimentações conforme as formas de pagamento.",
      },
    ],
  },
  {
    title: "Cozinha / KDS",
    description: "Organize a produção dos itens preparados.",
    icon: ChefHat,
    steps: [
      {
        title: "Veja apenas itens de preparo",
        description:
          "O KDS deve exibir alimentos e produtos que precisam de produção. Bebidas prontas e produtos industrializados podem ficar fora.",
      },
      {
        title: "Atualize o status dos itens",
        description:
          "Marque os itens como Em preparo, Pronto ou Entregue para manter salão, balcão e cozinha sincronizados.",
      },
      {
        title: "Use a via da cozinha",
        description:
          "A via da cozinha imprime somente os itens enviados para preparo, evitando poluir a produção com itens prontos.",
      },
    ],
  },
  {
    title: "Estoque",
    description: "Controle insumos, custos e baixa automática.",
    icon: Package,
    steps: [
      {
        title: "Cadastre insumos",
        description:
          "Registre os ingredientes e materiais usados na produção, com unidade, custo e quantidade atual.",
      },
      {
        title: "Monte fichas técnicas",
        description:
          "Associe os insumos aos produtos para calcular custo e permitir baixa automática.",
      },
      {
        title: "Acompanhe movimentações",
        description:
          "Entradas, saídas e baixas automáticas ficam registradas no histórico do estoque.",
      },
    ],
  },
  {
    title: "Financeiro e caixa",
    description: "Abra, acompanhe e feche o caixa da operação.",
    icon: Wallet,
    steps: [
      {
        title: "Abra o caixa",
        description:
          "Antes de iniciar as vendas, abra o caixa informando o valor inicial.",
      },
      {
        title: "Registre pagamentos",
        description:
          "Pagamentos de comandas e pedidos entram no caixa conforme a forma selecionada.",
      },
      {
        title: "Feche o caixa",
        description:
          "Ao fim do expediente, confira as movimentações e finalize o caixa do dia.",
      },
    ],
  },
  {
    title: "WhatsApp",
    description: "Configure notificações e automações de atendimento.",
    icon: MessageCircle,
    steps: [
      {
        title: "Conecte uma instância",
        description:
          "Acesse Configurações do WhatsApp, gere o QR Code e conecte o número do restaurante.",
      },
      {
        title: "Teste o envio",
        description:
          "Use o teste seguro para validar se o número consegue enviar mensagens corretamente.",
      },
      {
        title: "Use automações com cuidado",
        description:
          "Evite muitos testes repetidos no mesmo número. Isso reduz risco de instabilidade ou mensagens pendentes.",
      },
    ],
  },
  {
    title: "Configurações",
    description: "Personalize a loja e mantenha os dados atualizados.",
    icon: Settings,
    steps: [
      {
        title: "Atualize identidade visual",
        description:
          "Envie logo, banner e defina a cor principal da marca no cardápio.",
      },
      {
        title: "Configure dados públicos",
        description:
          "Revise descrição, mensagem pública, endereço, horários e telefone.",
      },
      {
        title: "Configure recibo",
        description:
          "Ajuste nome comercial, documento, telefone, endereço e mensagem final dos comprovantes.",
      },
    ],
  },
];

export default function TutorialPage() {
  return (
    <div>
      <PageHeader
        title="Tutorial"
        description="Guia rápido para configurar e usar os principais módulos do Menuzi."
      />

      <div className="mb-6 rounded-3xl border border-orange-200 bg-orange-50 p-5 dark:border-orange-500/20 dark:bg-orange-500/10">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-500 text-white">
            <BookOpenCheck className="h-5 w-5" />
          </div>

          <div>
            <h2 className="font-semibold text-orange-800 dark:text-orange-300">
              Comece por aqui
            </h2>

            <p className="mt-1 text-sm leading-6 text-orange-700/90 dark:text-orange-300/90">
              Este tutorial mostra o fluxo ideal de uso: configurar a loja,
              cadastrar cardápio, receber pedidos, acompanhar cozinha, controlar
              mesas, estoque, caixa e WhatsApp.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {tutorialSections.map((section, sectionIndex) => {
            const Icon = section.icon;

            return (
              <ContentCard
                key={section.title}
                title={`${sectionIndex + 1}. ${section.title}`}
                description={section.description}
              >
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
                  <Icon className="h-6 w-6" />
                </div>

                <div className="space-y-3">
                  {section.steps.map((step, stepIndex) => (
                    <div
                      key={step.title}
                      className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                    >
                      <div className="flex items-start gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-xs font-bold text-white">
                          {stepIndex + 1}
                        </span>

                        <div>
                          <h3 className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                            {step.title}
                          </h3>

                          <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                            {step.description}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ContentCard>
            );
          })}
        </div>

        <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <ContentCard
            title="Fluxo recomendado"
            description="Ordem ideal para usar o sistema no dia a dia."
          >
            <div className="space-y-3">
              {[
                "Abrir caixa",
                "Receber pedido",
                "Aceitar pedido",
                "Produzir no KDS",
                "Entregar/retirar",
                "Registrar pagamento",
                "Fechar caixa",
              ].map((item, index) => (
                <div
                  key={item}
                  className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-xs font-bold text-white">
                    {index + 1}
                  </span>

                  <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    {item}
                  </p>
                </div>
              ))}
            </div>
          </ContentCard>

          <ContentCard
            title="Dicas importantes"
            description="Pontos que evitam erro na operação."
          >
            <div className="space-y-4">
              <Tip
                icon={CreditCard}
                title="Caixa aberto"
                description="Mantenha o caixa aberto antes de finalizar vendas e comandas."
              />

              <Tip
                icon={ChefHat}
                title="KDS limpo"
                description="Marque produtos prontos como fora do KDS para não poluir a cozinha."
              />

              <Tip
                icon={QrCode}
                title="Cardápio público"
                description="Após editar produtos e configurações, teste o link do cardápio como cliente."
              />

              <Tip
                icon={HelpCircle}
                title="Suporte"
                description="Use o botão de suporte no painel para pedir ajuda quando necessário."
              />
            </div>
          </ContentCard>
        </div>
      </div>
    </div>
  );
}

function Tip({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Store;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
        <Icon className="h-4 w-4" />
      </div>

      <div>
        <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
          {title}
        </p>

        <p className="mt-1 text-sm leading-5 text-neutral-500 dark:text-neutral-400">
          {description}
        </p>
      </div>
    </div>
  );
}