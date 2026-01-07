
"use client";

import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ReceiptText, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

export default function SaidaProdutosPage() {
  const router = useRouter();
  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Relatório de Saída de Produtos"
        description="Acompanhe a saída de produtos através de vendas e ajustes de estoque."
         actionButton={
            <Button variant="outline" onClick={() => router.push('/relatorios')}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para Relatórios
            </Button>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>Conteúdo do Relatório</CardTitle>
          <CardDescription>
            Este relatório detalhará os produtos que saíram do estoque, seja por venda ou por outros tipos de ajuste.
          </CardDescription>
        </CardHeader>
        <CardContent className="h-[300px] flex items-center justify-center bg-muted/30 rounded-md">
          <div className="text-center text-muted-foreground">
            <ReceiptText className="h-16 w-16 mx-auto mb-2 text-primary" />
            <p>Implementação pendente.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
