
"use client";

import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import Link from "next/link";
import { 
  DollarSign, 
  Package, 
  Users, 
  ClipboardList, 
  ShoppingCart, 
  BarChartBig, 
  PercentCircle, 
  Boxes, 
  FileText,
  TrendingUp,
  TrendingDown, 
  ReceiptText,
  Network,
  List,
  Landmark,
  Scale, // Novo ícone
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Store } from "lucide-react"; 

interface ReportLink {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
  requiresFeature?: string; 
}

const reportLinks: ReportLink[] = [
  {
    href: "/relatorios/movimentacoes",
    title: "Movimentações Financeiras",
    description: "Entradas e saídas gerais, vendas.",
    icon: DollarSign,
  },
  {
    href: "/relatorios/vendas-por-produto",
    title: "Vendas por Produto",
    description: "Analise o desempenho de cada produto.",
    icon: Package,
  },
  {
    href: "/relatorios/lucro-por-periodo",
    title: "Lucro por Período",
    description: "Analise a rentabilidade das vendas.",
    icon: BarChartBig,
  },
   {
    href: "/relatorios/valor-total-estoque",
    title: "Valor Total do Estoque",
    description: "Valor do estoque a preço de custo e de venda.",
    icon: Landmark,
  },
   {
    href: "/relatorios/balanco-anual",
    title: "Balanço Anual de Estoque",
    description: "Inventário de estoque valorado para contabilidade.",
    icon: Scale,
  },
  {
    href: "/relatorios/produtos-em-estoque",
    title: "Produtos em Estoque",
    description: "Liste todos os produtos e suas quantidades.",
    icon: Boxes,
  },
  {
    href: "/relatorios/produtos-estoque-minimo",
    title: "Estoque Mínimo",
    description: "Produtos que precisam de reposição.",
    icon: TrendingUp,
  },
  {
    href: "/relatorios/clientes-cadastrados",
    title: "Clientes Cadastrados",
    description: "Liste e filtre sua base de clientes.",
    icon: Users,
  },
  {
    href: "/relatorios/listagem-geral-produtos",
    title: "Listagem Geral de Produtos",
    description: "Visualize todo o seu catálogo de produtos.",
    icon: List,
  },
  {
    href: "/relatorios/vendas-por-funcionario",
    title: "Vendas por Funcionário",
    description: "Veja o total de vendas por membro da equipe.",
    icon: Users,
  },
  {
    href: "/relatorios/comissoes-por-funcionario",
    title: "Comissões por Funcionário",
    description: "Calcule e visualize as comissões devidas.",
    icon: PercentCircle,
  },
  {
    href: "/relatorios/ordens-de-servico",
    title: "Ordens de Serviço (OS)",
    description: "Acompanhe o status e volume das OS.",
    icon: ClipboardList,
  },
  {
    href: "/relatorios/produtos-mais-vendidos",
    title: "Produtos Mais Vendidos",
    description: "Identifique seus produtos campeões de venda.",
    icon: ShoppingCart,
  },
  {
    href: "/relatorios/entrada-produtos",
    title: "Entrada de Produtos",
    description: "Histórico de compras (via NFe de Compra).",
    icon: FileText, 
  },
  {
    href: "/relatorios/saida-produtos",
    title: "Saída de Produtos",
    description: "Vendas e ajustes de estoque.",
    icon: ReceiptText,
  },
  {
    href: "/relatorios/despesas",
    title: "Despesas Lançadas",
    description: "Visualize todas as despesas registradas.",
    icon: TrendingDown,
  },
  {
    href: "/relatorios/transferencias-entre-lojas", 
    title: "Transferências entre Lojas", 
    description: "Acompanhe as transferências de produtos.", 
    icon: Network, 
  },
];

export default function RelatoriosHubPage() {
  const { selectedStore } = useStore();
  const router = useRouter();

  if (!selectedStore) {
    return (
      <div className="container mx-auto py-8">
        <PageHeader
          title="Relatórios"
          description="Selecione um tipo de relatório para visualizar."
        />
        <div className="text-center text-muted-foreground py-12">
          <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
          <p>Por favor, selecione uma loja para visualizar os relatórios.</p>
          <Button onClick={() => router.push('/selecionar-loja')} className="mt-6">
            Selecionar Loja
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Central de Relatórios"
        description={`Selecione um tipo de relatório para a loja: ${selectedStore.name}`}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {reportLinks.map((report) => (
          <Link 
            href={report.href} 
            key={report.href} 
            className="block hover:no-underline"
          >
            <Card className="shadow-lg hover:shadow-primary/20 transition-all duration-300 h-full flex flex-col">
              <CardHeader className="flex flex-row items-start gap-4 space-y-0 pb-3">
                <div className="p-3 rounded-full bg-primary/10 text-primary">
                  <report.icon className="h-6 w-6" />
                </div>
                <div>
                  <CardTitle className="text-lg font-semibold font-headline">{report.title}</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="flex-grow">
                <CardDescription>{report.description}</CardDescription>
                {report.requiresFeature && (
                  <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                    (Requer: {report.requiresFeature})
                  </p>
                )}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
