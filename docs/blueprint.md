# **App Name**: VendaRapida

## Core Features:

- Lista de Produtos: Interface simples para adicionar produtos e seus preços a uma lista.
- Totais em Tempo Real: Exibe o subtotal, o total incluindo impostos e o total geral da venda em tempo real.
- Sugestões Inteligentes: Com base no histórico de compras, sugere itens que um cliente também pode querer. LLM usa sua tool para contexto e conhecimento do estoque de produtos.
- Aplicar Descontos: Registre descontos para aplicar a itens únicos ou a toda a venda.
- Entrada de Pagamento: Registre o método de pagamento dos clientes.
- Tela de Login: Tela de Login: Formulário centralizado com campos de e-mail e senha, logo no topo (/assets/images/logo.jpg), botão “Entrar”.
- Layout Base: Layout base: Sidebar fixa com ícones e links (Dashboard, Produtos, Clientes, OS, PDV, Relatórios), Header superior com nome do usuário e botão de logout, Área de conteúdo principal com `outlet` para rotas.
- Dashboard: Dashboard: Cards para: Vendas do dia, Caixa atual, Produtos com estoque mínimo, Ordens de serviço em andamento, Gráfico de movimentações (placeholder).
- Tela de Produtos: Tela de Produtos: Tabela com listagem de produtos, Botão “Novo Produto”, Modal para cadastro com campos: nome, preço, categoria, imagens (upload), código de barras.
- Tela de PDV: Tela de PDV: Campo de busca com autocomplete (nome ou código de barras), Lista de itens adicionados, Seletor de forma de pagamento (Pix, cartão, dinheiro), Botão “Finalizar venda”, Campo de troco automático (somente visual).
- Tela de Ordem de Serviço: Tela de Ordem de Serviço: Lista com filtros por status (Recebido, Em andamento, Pronto, Finalizado), Botão “Nova OS”, Modal com campos: cliente, técnico, descrição do problema, produto, status.
- Tela de Clientes: Tela de Clientes: Lista com nome, telefone e CPF, Botão para adicionar ou editar cliente.
- Tela de Relatórios: Tela de Relatórios: Filtros por período, Tabela de movimentações, Botões “Exportar PDF” e “Exportar Excel”.

## Style Guidelines:

- Cor primária: Azul moderado (#5982FF) para transmitir confiança e eficiência.
- Cor de fundo: Azul claro (#E5EAF2), muito dessaturado e claro.
- Cor de destaque: Violeta (#A06BFF) para um visual moderno.
- Fonte do corpo e do título: 'Inter' (sans-serif) para um visual moderno e preciso.
- Ícones de linha limpos e simples para categorias de produtos e ações.
- Layout tabular claro para os itens do pedido, com exibição proeminente dos totais.
- Transições sutis nas adições e atualizações de itens.
- Fundo principal: bg-gray-900
- Cartões e seções: bg-gray-800 com bordas border-gray-700
- Textos: text-white para títulos, text-gray-400 para descrições
- Botões: “Finalizar Venda”: bg-green-600 hover:bg-green-700
- Botões: “Cancelar Venda”: bg-red-600 hover:bg-red-700
- Entradas e buscas: bg-gray-700 text-white placeholder:text-gray-400
- Alerta de sucesso: bg-emerald-600 text-white
- Alerta de erro: bg-red-600 text-white
- Campo de busca com placeholder "Nome ou Código de Barras"
- Lista de produtos adicionados com: nome, quantidade, valor, botão de remover
- Seletor de forma de pagamento (Pix, Crédito, Débito, Dinheiro)
- Campo para informar valor recebido (com borda destacada)
- Campo de troco calculado (estilizado, apenas visual)
- Botão “Finalizar Venda” fixo no rodapé
- Painel lateral com resumo da venda (subtotal, desconto, total)