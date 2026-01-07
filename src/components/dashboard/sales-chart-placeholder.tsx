
"use client";
import { BarChart3 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export function SalesChartPlaceholder() {
  return (
    <Card className="col-span-1 md:col-span-2 lg:col-span-4 shadow-lg">
      <CardHeader>
        <CardTitle className="font-headline">Movimentações Recentes</CardTitle>
        <CardDescription>Gráfico de vendas e movimentações (placeholder).</CardDescription>
      </CardHeader>
      <CardContent className="h-[300px] flex items-center justify-center bg-muted/30 rounded-md">
        <div className="text-center text-muted-foreground">
          <BarChart3 className="h-16 w-16 mx-auto mb-2" />
          <p>Dados do gráfico de movimentações aparecerão aqui.</p>
        </div>
      </CardContent>
    </Card>
  );
}
