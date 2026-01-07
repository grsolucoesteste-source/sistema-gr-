
"use client";

import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Scale, ArrowLeft, Loader2, Store, Search, FileText, FileSpreadsheet, Package } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy } from "firebase/firestore";
import type { Product } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatsCard } from "@/components/dashboard/stats-card";

interface InventoryBalance {
  totalCost: number;
  totalSku: number;
  totalUnits: number;
}

export default function BalancoAnualPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();
  const { toast } = useToast();

  const [products, setProducts] = React.useState<Product[]>([]);
  const [reportData, setReportData] = React.useState<InventoryBalance | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [searchTerm, setSearchTerm] = React.useState("");

  const productsCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "products");
  }, [user, selectedStore]);

  const fetchProducts = React.useCallback(async () => {
    if (!productsCollectionRef || !selectedStore) {
      setIsLoading(false);
      setProducts([]);
      return;
    }
    setIsLoading(true);
    try {
      const q = query(productsCollectionRef, where("storeId", "==", selectedStore.id), orderBy("name"));
      const data = await getDocs(q);
      const fetchedProducts: Product[] = data.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<Product, 'id'>),
      }));
      setProducts(fetchedProducts);
    } catch (error) {
      console.error("Error fetching products for report:", error);
      toast({ title: "Erro ao buscar produtos", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [productsCollectionRef, selectedStore, toast]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchProducts();
    } else {
      setIsLoading(false);
      setProducts([]);
    }
  }, [user, selectedStore, fetchProducts]);

  React.useEffect(() => {
    if (products.length > 0 && !isLoading) {
      let totalCost = 0;
      let totalItemsCount = 0;
      const productsWithStock = products.filter(p => p.stock !== undefined && p.stock > 0);

      productsWithStock.forEach(p => {
        const stock = p.stock ?? 0;
        totalCost += (p.costPrice ?? 0) * stock;
        totalItemsCount += stock;
      });

      setReportData({
        totalCost: totalCost,
        totalSku: productsWithStock.length,
        totalUnits: totalItemsCount,
      });
    } else {
      setReportData(null);
    }
  }, [products, isLoading]);

  const filteredProducts = React.useMemo(() => {
    const productsToFilter = products.filter(p => p.stock !== undefined && p.stock > 0);
    if (!searchTerm) return productsToFilter;
    const lowerSearchTerm = searchTerm.toLowerCase();
    return productsToFilter.filter(product =>
      product.name.toLowerCase().includes(lowerSearchTerm) ||
      (product.internalCode && product.internalCode.toLowerCase().includes(lowerSearchTerm))
    );
  }, [products, searchTerm]);

  const globalLoading = isLoading || loadingStores;

  if (globalLoading && !selectedStore) {
    return (
      <div className="container mx-auto py-8 flex justify-center items-center h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-2">Aguardando seleção da loja...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Balanço Anual de Estoque"
        description="Inventário de estoque valorado a preço de custo para fins contábeis."
        actionButton={
          <Button variant="outline" onClick={() => router.push('/relatorios')}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para Relatórios
          </Button>
        }
      />

      {!selectedStore ? (
        <div className="text-center text-muted-foreground py-12">
          <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
        </div>
      ) : globalLoading ? (
        <div className="flex justify-center items-center py-10"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <StatsCard
              title="Valor Total do Estoque (a Custo)"
              value={`R$ ${(reportData?.totalCost ?? 0).toFixed(2)}`}
              description="Soma do (custo x qtd.) de cada produto."
              icon={Scale}
              iconClassName="text-green-500"
            />
            <StatsCard
              title="Total de Produtos (SKUs)"
              value={`${reportData?.totalSku ?? 0}`}
              description="Quantidade de produtos únicos em estoque."
              icon={FileText}
              iconClassName="text-blue-500"
            />
            <StatsCard
              title="Total de Unidades"
              value={`${reportData?.totalUnits ?? 0}`}
              description="Soma das quantidades de todos os produtos."
              icon={Package}
              iconClassName="text-purple-500"
            />
          </div>
          <Card className="shadow-md">
            <CardHeader>
              <CardTitle className="text-lg font-medium">Filtros e Exportação</CardTitle>
              <div className="flex justify-between items-end">
                <CardDescription>Filtre os produtos e exporte o relatório para seu contador.</CardDescription>
                <div className="flex items-center gap-4">
                  <div className="w-full max-w-sm">
                    <Label htmlFor="searchProduct" className="sr-only">Buscar Produto</Label>
                    <Input
                      id="searchProduct"
                      placeholder="Buscar produto..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="bg-input"
                    />
                  </div>
                  <Button variant="outline" disabled={filteredProducts.length === 0}><FileSpreadsheet className="mr-2 h-4 w-4" /> Exportar</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Produto</TableHead>
                    <TableHead>Código Interno</TableHead>
                    <TableHead className="text-center">Estoque Atual</TableHead>
                    <TableHead className="text-right">Custo Unitário (R$)</TableHead>
                    <TableHead className="text-right">Valor Total (R$)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProducts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-12">
                        {products.length === 0 ? "Nenhum produto cadastrado." : "Nenhum produto em estoque."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredProducts.map(product => {
                      const stock = product.stock ?? 0;
                      const totalCost = (product.costPrice ?? 0) * stock;
                      return (
                        <TableRow key={product.id}>
                          <TableCell className="font-medium">{product.name}</TableCell>
                          <TableCell>{product.internalCode || "-"}</TableCell>
                          <TableCell className="text-center">{stock}</TableCell>
                          <TableCell className="text-right">{(product.costPrice ?? 0).toFixed(2)}</TableCell>
                          <TableCell className="text-right font-semibold">R$ {totalCost.toFixed(2)}</TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
            {filteredProducts.length > 0 && (
              <CardFooter className="py-4 border-t">
                <p className="text-sm text-muted-foreground">Total de produtos listados: {filteredProducts.length}</p>
              </CardFooter>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
