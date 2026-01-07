
"use client";

import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TrendingUp, ArrowLeft, Loader2, Store, Search, FileText, FileSpreadsheet, AlertTriangle } from "lucide-react";
import Image from 'next/image';
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy } from "firebase/firestore";
import type { Product } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

const DEFAULT_PLACEHOLDER_IMAGE = "https://placehold.co/40x40.png";

export default function ProdutosEstoqueMinimoPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();
  const { toast } = useToast();

  const [allProducts, setAllProducts] = React.useState<Product[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [searchTerm, setSearchTerm] = React.useState("");

  const productsCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "products");
  }, [user, selectedStore]);

  const fetchProducts = React.useCallback(async () => {
    if (!productsCollectionRef || !selectedStore) {
      setIsLoading(false);
      setAllProducts([]);
      return;
    }
    setIsLoading(true);
    try {
      const q = query(productsCollectionRef, where("storeId", "==", selectedStore.id), orderBy("name"));
      const data = await getDocs(q);
      const fetchedProducts: Product[] = data.docs.map((doc) => ({
        ...(doc.data() as Omit<Product, 'id'>),
        id: doc.id,
      }));
      setAllProducts(fetchedProducts);
    } catch (error) {
      console.error("Error fetching products for low stock report:", error);
      toast({ title: "Erro ao buscar produtos", description: "Tente recarregar a página.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [productsCollectionRef, selectedStore, toast]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchProducts();
    } else {
      setIsLoading(false);
      setAllProducts([]);
    }
  }, [user, selectedStore, fetchProducts]);

  const lowStockProducts = React.useMemo(() => {
    return allProducts.filter(product => {
      const currentStock = typeof product.stock === 'number' ? product.stock : 0;
      const minStock = typeof product.minimumStock === 'number' ? product.minimumStock : 0;
      return product.isActive && minStock > 0 && currentStock < minStock;
    });
  }, [allProducts]);

  const filteredLowStockProducts = React.useMemo(() => {
    if (!searchTerm) return lowStockProducts;
    const lowerSearchTerm = searchTerm.toLowerCase();
    return lowStockProducts.filter(product =>
      product.name.toLowerCase().includes(lowerSearchTerm) ||
      (product.internalCode && product.internalCode.toLowerCase().includes(lowerSearchTerm)) ||
      (product.barcode && product.barcode.toLowerCase().includes(lowerSearchTerm))
    );
  }, [lowStockProducts, searchTerm]);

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
        title="Relatório de Produtos com Estoque Mínimo"
        description={selectedStore ? `Produtos com estoque baixo na loja: ${selectedStore.name}` : "Identifique produtos que necessitam de reposição."}
         actionButton={
            <Button variant="outline" onClick={() => router.push('/relatorios')}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para Relatórios
            </Button>
        }
      />

      <Card className="mb-6 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-medium">Filtros e Exportação</CardTitle>
        </CardHeader>
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-grow w-full md:w-auto">
            <Label htmlFor="searchProduct" className="mb-1 block text-sm font-medium">
              <Search className="inline h-4 w-4 mr-1 align-text-bottom" />
              Buscar Produto
            </Label>
            <Input 
              id="searchProduct" 
              placeholder="Nome, cód. interno, cód. barras..." 
              value={searchTerm} 
              onChange={(e) => setSearchTerm(e.target.value)} 
              className="bg-input h-10"
              disabled={!selectedStore || globalLoading}
            />
          </div>
          <div className="flex gap-2 mt-auto">
            <Button variant="outline" disabled={globalLoading || !selectedStore || filteredLowStockProducts.length === 0}>
                <FileText className="mr-2 h-4 w-4" /> Exportar PDF
            </Button>
            <Button variant="outline" disabled={globalLoading || !selectedStore || filteredLowStockProducts.length === 0}>
                <FileSpreadsheet className="mr-2 h-4 w-4" /> Exportar Excel
            </Button>
          </div>
        </CardContent>
      </Card>

      {!selectedStore ? (
        <div className="text-center text-muted-foreground py-12">
          <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
          <p>Por favor, selecione uma loja para visualizar este relatório.</p>
          <Button onClick={() => router.push('/selecionar-loja')} className="mt-6">
            Selecionar Loja
          </Button>
        </div>
      ) : globalLoading ? (
        <div className="flex justify-center items-center py-10">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </div>
      ) : (
        <Card className="shadow-xl">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[60px] hidden sm:table-cell">Img</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Cód. Interno</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="text-center">Est. Atual</TableHead>
                  <TableHead className="text-center">Est. Mínimo</TableHead>
                  <TableHead className="text-center text-destructive font-semibold">Qtd. a Repor</TableHead>
                  <TableHead>Un.</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLowStockProducts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground py-12">
                      {allProducts.length > 0 ? "Nenhum produto abaixo do estoque mínimo." : "Nenhum produto cadastrado para esta loja."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLowStockProducts.map((product) => {
                    const currentStock = typeof product.stock === 'number' ? product.stock : 0;
                    const minStock = typeof product.minimumStock === 'number' ? product.minimumStock : 0;
                    const toReplenish = Math.max(0, minStock - currentStock);
                    return (
                        <TableRow key={product.id} className="bg-destructive/10 hover:bg-destructive/20">
                        <TableCell className="hidden sm:table-cell">
                            <Image 
                            src={product.imageUrl || DEFAULT_PLACEHOLDER_IMAGE} 
                            alt={product.name} 
                            width={40} height={40} 
                            className="rounded-md object-cover"
                            data-ai-hint="product item" 
                            />
                        </TableCell>
                        <TableCell className="font-medium max-w-[200px] truncate" title={product.name}>{product.name}</TableCell>
                        <TableCell>{product.internalCode || "-"}</TableCell>
                        <TableCell>{product.category}</TableCell>
                        <TableCell className="text-center">{currentStock}</TableCell>
                        <TableCell className="text-center">{minStock}</TableCell>
                        <TableCell className="text-center text-destructive font-bold">
                            <div className="flex items-center justify-center">
                                <AlertTriangle className="h-4 w-4 mr-1.5" />
                                {toReplenish}
                            </div>
                        </TableCell>
                        <TableCell>{product.unitOfMeasure || "UN"}</TableCell>
                        </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
           {filteredLowStockProducts.length > 0 && (
             <CardFooter className="py-4 border-t">
                <p className="text-sm text-muted-foreground">Total de produtos abaixo do estoque mínimo: {filteredLowStockProducts.length}</p>
             </CardFooter>
           )}
        </Card>
      )}
    </div>
  );
}
