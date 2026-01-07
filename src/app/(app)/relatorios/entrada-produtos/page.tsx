
"use client";

import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

export default function EntradaProdutosPage() {
  const router = useRouter();
  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Relatório de Entrada de Produtos"
        description="Visualize o histórico de compras e entrada de produtos (via Módulo de Compras/NFe)."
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
            Este relatório mostrará as entradas de produtos registradas através do módulo de Compras e Entrada de NFe.
          </CardDescription>
        </CardHeader>
        <CardContent className="h-[300px] flex items-center justify-center bg-muted/30 rounded-md">
          <div className="text-center text-muted-foreground">
            <FileText className="h-16 w-16 mx-auto mb-2 text-primary" />
            <p>Implementação pendente. Dados virão do Módulo de Compras.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
