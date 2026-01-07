
"use client";

import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ClipboardList, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

export default function OrdensDeServicoPage() {
  const router = useRouter();
  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Relatório de Ordens de Serviço"
        description="Acompanhe o status e detalhes das Ordens de Serviço."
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
            Aqui serão listadas as Ordens de Serviço com filtros por status, data, técnico, etc.
          </CardDescription>
        </CardHeader>
        <CardContent className="h-[300px] flex items-center justify-center bg-muted/30 rounded-md">
          <div className="text-center text-muted-foreground">
            <ClipboardList className="h-16 w-16 mx-auto mb-2 text-primary" />
            <p>Implementação do relatório de Ordens de Serviço pendente.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
