
"use client";

import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PercentCircle, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

export default function ComissoesPorFuncionarioPage() {
  const router = useRouter();
  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Relatório de Comissões por Funcionário"
        description="Acompanhe as comissões geradas por cada funcionário."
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
            Aqui serão exibidos os valores de comissão calculados para cada funcionário com base nas vendas.
          </CardDescription>
        </CardHeader>
        <CardContent className="h-[300px] flex items-center justify-center bg-muted/30 rounded-md">
          <div className="text-center text-muted-foreground">
            <PercentCircle className="h-16 w-16 mx-auto mb-2 text-primary" />
            <p>Implementação do relatório de comissões pendente.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
