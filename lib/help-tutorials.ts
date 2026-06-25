export type HelpTutorial = {
  id: string;
  title: string;
  category: string;
  summary: string;
  steps: string[];
  tips?: string[];
  actionLabel?: string;
  actionHref?: string;
};

export const helpTutorials: HelpTutorial[] = [
  {
    id: "first-settings",
    title: "Configurar minha loja",
    category: "Primeiros passos",
    summary: "Ajuste nome, WhatsApp, link público, horários, endereço e visual do cardápio.",
    steps: [
      "Acesse Configurações no menu lateral.",
      "Na seção Loja, confira nome, WhatsApp e link do cardápio.",
      "Na seção Visual, envie logo, banner e escolha a cor da marca.",
      "Na seção Operação, configure horários, status da loja e pedido mínimo.",
      "Na seção Endereço, preencha os dados usados no delivery e recibos.",
      "Clique em Salvar configurações.",
    ],
    tips: [
      "A cor da marca aparece no cardápio digital em botões, categorias e destaques.",
      "O slug define o link público do cardápio. Evite alterar depois de divulgar.",
    ],
    actionLabel: "Ir para Configurações",
    actionHref: "/configuracoes",
  },
  {
    id: "create-category",
    title: "Criar categoria",
    category: "Cardápio",
    summary: "Organize produtos por grupos como Hambúrgueres, Bebidas, Porções e Sobremesas.",
    steps: [
      "Acesse Categorias no menu lateral.",
      "Clique em Nova categoria.",
      "Informe o nome da categoria.",
      "Mantenha a categoria ativa para aparecer no cardápio.",
      "Salve a alteração.",
    ],
    actionLabel: "Ir para Categorias",
    actionHref: "/categorias",
  },
  {
    id: "create-product",
    title: "Cadastrar produto",
    category: "Cardápio",
    summary: "Cadastre produtos com preço, imagem, categoria e regra de envio para cozinha.",
    steps: [
      "Acesse Produtos no menu lateral.",
      "Clique em Novo produto.",
      "Preencha nome, descrição, preço e categoria.",
      "Envie uma imagem para facilitar a venda no PDV, garçom e cardápio digital.",
      "Marque se o produto deve ir para o KDS/cozinha.",
      "Salve o produto.",
    ],
    tips: [
      "Itens prontos, como água e refrigerante, geralmente devem ficar sem envio ao KDS.",
      "Produtos preparados, como lanches e pratos, devem ir para a cozinha.",
    ],
    actionLabel: "Ir para Produtos",
    actionHref: "/produtos",
  },
  {
    id: "configure-delivery",
    title: "Configurar delivery",
    category: "Delivery",
    summary: "Configure endereço da loja, área de entrega, taxa e pedido mínimo.",
    steps: [
      "Acesse Configurações e confira o endereço do estabelecimento.",
      "Acesse Delivery no menu lateral.",
      "Crie faixas de entrega por distância.",
      "Informe taxa, pedido mínimo e tempo estimado.",
      "Teste um pedido pelo cardápio digital para validar a entrega.",
    ],
    tips: [
      "O cálculo de entrega depende do endereço da loja preenchido corretamente.",
      "Use faixas simples no começo e refine depois conforme a operação real.",
    ],
    actionLabel: "Ir para Delivery",
    actionHref: "/delivery",
  },
  {
    id: "accept-order",
    title: "Aceitar pedido do cardápio",
    category: "Pedidos",
    summary: "Confirme pedidos recebidos pelo cardápio digital e envie para a cozinha quando necessário.",
    steps: [
      "Acesse Pedidos no menu lateral.",
      "Use o filtro Aguardando confirmação para encontrar novos pedidos.",
      "Clique em Aceitar pedido.",
      "O sistema atualiza o pedido e abre automaticamente a via da cozinha.",
      "Acompanhe o preparo pelo KDS.",
    ],
    tips: [
      "Pedidos com produtos sem KDS não geram card vazio na cozinha.",
      "A via da cozinha mostra apenas itens que realmente precisam de preparo.",
    ],
    actionLabel: "Ir para Pedidos",
    actionHref: "/pedidos",
  },
  {
    id: "print-vias",
    title: "Imprimir vias do pedido",
    category: "Pedidos",
    summary: "Use as vias da cozinha, entregador e cliente conforme a etapa da operação.",
    steps: [
      "Acesse Pedidos.",
      "Localize o pedido desejado.",
      "Clique no botão Vias.",
      "Escolha Via da cozinha, Via do entregador ou Via do cliente.",
      "A impressão será aberta em formato 80mm.",
    ],
    tips: [
      "A via do cliente usa logo e dados configurados em Configurações.",
      "A via do entregador destaca entrega, pagamento e troco quando houver.",
    ],
    actionLabel: "Ir para Pedidos",
    actionHref: "/pedidos",
  },
  {
    id: "use-kds",
    title: "Usar o KDS / cozinha",
    category: "Operação",
    summary: "Controle os pedidos recebidos, em preparo e prontos para retirada ou entrega.",
    steps: [
      "Acesse Cozinha / KDS no menu lateral.",
      "Acompanhe os cards por coluna: Recebidos, Em preparo e Prontos.",
      "Clique no botão de avanço do card para mudar o status.",
      "Use a via da cozinha quando precisar reimprimir.",
      "Finalize os pedidos prontos quando saírem da cozinha.",
    ],
    tips: [
      "O KDS mostra apenas observações por item, não observações gerais de entrega.",
      "Use a tela em modo TV para acompanhar a cozinha em tempo real.",
    ],
    actionLabel: "Ir para KDS",
    actionHref: "/cozinha",
  },
  {
    id: "open-cash",
    title: "Abrir e fechar caixa",
    category: "Financeiro",
    summary: "Controle abertura, pagamentos, reforços, sangrias e fechamento do caixa.",
    steps: [
      "Acesse Financeiro.",
      "Informe o saldo inicial e abra o caixa.",
      "Registre vendas normalmente pelo PDV ou detalhes do pedido.",
      "Use Reforço para entrada manual de dinheiro.",
      "Use Sangria para retirada do caixa.",
      "No fim do expediente, clique em Fechar caixa.",
    ],
    tips: [
      "Pedidos cancelados não devem contar como entrada válida no financeiro.",
      "Mantenha um caixa aberto para registrar pagamentos de pedidos.",
    ],
    actionLabel: "Ir para Financeiro",
    actionHref: "/financeiro",
  },
  {
    id: "use-pdv",
    title: "Vender pelo PDV",
    category: "Operação",
    summary: "Faça vendas rápidas no balcão com imagens, carrinho, pagamento e baixa de estoque.",
    steps: [
      "Acesse Vendas / PDV.",
      "Busque ou filtre produtos por categoria.",
      "Clique nos cards de produto para adicionar ao carrinho.",
      "Ajuste quantidades, observações e desconto se necessário.",
      "Adicione uma ou mais formas de pagamento.",
      "Finalize a venda.",
    ],
    tips: [
      "Produtos com imagem agilizam a seleção no balcão.",
      "Produtos marcados sem KDS entram na venda sem enviar para a cozinha.",
    ],
    actionLabel: "Ir para PDV",
    actionHref: "/vendas",
  },
  {
    id: "waiter-mobile",
    title: "Usar o garçom mobile",
    category: "Mesas",
    summary: "Abra comandas, lance itens e acompanhe a cozinha direto pelo celular.",
    steps: [
      "Acesse Garçom no menu lateral pelo celular.",
      "Escolha a mesa desejada.",
      "Abra a comanda se ainda não existir.",
      "Selecione produtos pelo card visual.",
      "Ajuste quantidade e observação do item.",
      "Envie para a comanda/cozinha.",
    ],
    tips: [
      "Itens sem KDS são adicionados à comanda, mas não aparecem na cozinha.",
      "Use observações por item para instruções como sem cebola ou ponto da carne.",
    ],
    actionLabel: "Ir para Garçom",
    actionHref: "/garcom",
  },
  {
    id: "tables",
    title: "Cadastrar e usar mesas",
    category: "Mesas",
    summary: "Crie mesas, abra comandas e acompanhe consumo por mesa.",
    steps: [
      "Acesse Mesas no menu lateral.",
      "Cadastre as mesas do estabelecimento.",
      "Abra uma comanda quando o cliente ocupar a mesa.",
      "Lance itens pelo painel ou pelo Garçom Mobile.",
      "Finalize a conta quando o atendimento terminar.",
    ],
    actionLabel: "Ir para Mesas",
    actionHref: "/mesas",
  },
];

export const helpTutorialCategories = Array.from(
  new Set(helpTutorials.map((tutorial) => tutorial.category)),
);
