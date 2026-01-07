
"use client";

import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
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
import { Package, ArrowLeft, Loader2, Store, Search, FileText, FileSpreadsheet, ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import Image from 'next/image';
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy, Timestamp } from "firebase/firestore";
import type { Sale, Product as ProductType } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { DatePickerWithRange } from "@/components/ui/date-picker-range";
import type { DateRange } from "react-day-picker";

const DEFAULT_PLACEHOLDER_IMAGE = "https://placehold.co/40x40.png";

interface ProductSalesReport {
  productId: string;
  name: string;
  imageUrl?: string;
  category?: string;
  quantitySold: number;
  totalRevenue: number;
}

type SortableColumn = "name" | "category" | "quantitySold" | "totalRevenue";
interface SortConfig {
  key: SortableColumn;
  direction: "asc" | "desc";
}

export default function VendasPorProdutoPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();
  const { toast } = useToast();

  const [sales, setSales] = React.useState<Sale[]>([]);
  const [products, setProducts] = React.useState<ProductType[]>([]);
  const [reportData, setReportData] = React.useState<ProductSalesReport[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [sortConfig, setSortConfig] = React.useState<SortConfig | null>({ key: 'totalRevenue', direction: 'desc' });
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>({
    from: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    to: new Date(),
  });

  const salesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "sales");
  }, [user, selectedStore]);

  const productsCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "products");
  }, [user, selectedStore]);

  const fetchSalesAndProducts = React.useCallback(async () => {
    if (!salesCollectionRef || !productsCollectionRef || !selectedStore || !dateRange?.from) {
      setSales([]);
      setProducts([]);
      return;
    }
    setIsLoading(true);
    try {
      let salesQuery = query(
        salesCollectionRef,
        where("storeId", "==", selectedStore.id),
        where("createdAt", ">=", Timestamp.fromDate(new Date(dateRange.from.setHours(0,0,0,0)))),
        orderBy("createdAt", "desc")
      );
      if (dateRange.to) {
        salesQuery = query(salesQuery, where("createdAt", "<=", Timestamp.fromDate(new Date(dateRange.to.setHours(23,59,59,999)))));
      }
      const salesSnapshot = await getDocs(salesQuery);
      const fetchedSales: Sale[] = salesSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<Sale, "id" | "createdAt">),
        createdAt: (doc.data().createdAt as Timestamp)?.toDate() || new Date(),
      }));
      setSales(fetchedSales);

      const productsQuery = query(productsCollectionRef, where("storeId", "==", selectedStore.id));
      const productsSnapshot = await getDocs(productsQuery);
      const fetchedProducts: ProductType[] = productsSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<ProductType, "id">),
      }));
      setProducts(fetchedProducts);

      if (fetchedSales.length === 0) {
         toast({ title: "Nenhuma Venda", description: "Nenhuma venda encontrada para o período selecionado."});
      }

    } catch (error) {
      console.error("Error fetching data:", error);
      toast({ title: "Erro ao buscar dados", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [salesCollectionRef, productsCollectionRef, selectedStore, dateRange, toast]);

  React.useEffect(() => {
    if (user && selectedStore && dateRange?.from) {
      fetchSalesAndProducts();
    } else {
      setSales([]);
      setProducts([]);
      setReportData([]);
    }
  }, [user, selectedStore, dateRange, fetchSalesAndProducts]);

  React.useEffect(() => {
    if (sales.length > 0 && products.length > 0) {
      const productMap = new Map(products.map(p => [p.id, p]));
      const aggregatedData: Map<string, ProductSalesReport> = new Map();

      sales.forEach(sale => {
        sale.items.forEach(item => {
          const productDetails = productMap.get(item.productId);
          const currentEntry = aggregatedData.get(item.productId);
          if (currentEntry) {
            currentEntry.quantitySold += item.quantity;
            currentEntry.totalRevenue += item.itemTotal;
          } else {
            aggregatedData.set(item.productId, {
              productId: item.productId,
              name: productDetails?.name || item.name,
              imageUrl: productDetails?.imageUrl || item.imageUrl || DEFAULT_PLACEHOLDER_IMAGE,
              category: productDetails?.category || item.category || "Sem Categoria",
              quantitySold: item.quantity,
              totalRevenue: item.itemTotal,
            });
          }
        });
      });
      setReportData(Array.from(aggregatedData.values()));
    } else if (sales.length === 0 && !isLoading) {
        setReportData([]);
    }
  }, [sales, products, isLoading]);

  const filteredAndSortedReportData = React.useMemo(() => {
    let sortedData = [...reportData];
    if (searchTerm) {
      const lowerSearchTerm = searchTerm.toLowerCase();
      sortedData = sortedData.filter(item =>
        item.name.toLowerCase().includes(lowerSearchTerm) ||
        (item.category && item.category.toLowerCase().includes(lowerSearchTerm))
      );
    }
    if (sortConfig !== null) {
      sortedData.sort((a, b) => {
        let valA = a[sortConfig.key];
        let valB = b[sortConfig.key];
        if (typeof valA === 'string' || valA === undefined || valA === null) valA = valA || "";
        if (typeof valB === 'string' || valB === undefined || valB === null) valB = valB || "";
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
        }
        if (typeof valA === 'string' && typeof valB === 'string') {
          return sortConfig.direction === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        return 0;
      });
    }
    return sortedData;
  }, [reportData, searchTerm, sortConfig]);

  const requestSort = (key: SortableColumn) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    } else if (sortConfig && sortConfig.key === key && sortConfig.direction === 'desc') {
      setSortConfig(null);
      return;
    }
    setSortConfig({ key, direction });
  };

  const getSortIcon = (columnName: SortableColumn) => {
    if (!sortConfig || sortConfig.key !== columnName) {
      return <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />;
    }
    return sortConfig.direction === 'asc' ? <ArrowUp className="ml-2 h-4 w-4" /> : <ArrowDown className="ml-2 h-4 w-4" />;
  };

  const globalLoading = isLoading || loadingStores;

  if (!selectedStore && !loadingStores) {
     return (
      <div className="container mx-auto py-8 flex flex-col items-center justify-center h-[calc(100vh-200px)]">
        <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
        <p className="text-xl">Nenhuma loja selecionada.</p>
        <Button onClick={() => router.push('/selecionar-loja')} className="mt-6">
          Selecionar Loja
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Relatório de Vendas por Produto"
        description="Analise o desempenho de vendas de cada produto em um período."
         actionButton={
            <Button variant="outline" onClick={() => router.push('/relatorios')}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para Relatórios
            </Button>
        }
      />

       <Card className="mb-6 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-medium">Filtros e Opções</CardTitle>
        </CardHeader>
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-end">
            <div className="flex-grow w-full md:w-auto space-y-1">
                <Label htmlFor="date-range-picker">Período:</Label>
                <DatePickerWithRange date={dateRange} onDateChange={setDateRange} />
            </div>
            <div className="flex-grow w-full md:w-auto space-y-1">
                <Label htmlFor="searchProductReport">Buscar Produto:</Label>
                <Input 
                id="searchProductReport" 
                placeholder="Nome, categoria..." 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                className="bg-input h-10"
                disabled={!selectedStore || globalLoading}
                />
            </div>
            <div className="flex gap-2 self-end">
                <Button variant="outline" disabled={globalLoading || !selectedStore || filteredAndSortedReportData.length === 0}>
                    <FileText className="mr-2 h-4 w-4" /> PDF
                </Button>
                <Button variant="outline" disabled={globalLoading || !selectedStore || filteredAndSortedReportData.length === 0}>
                    <FileSpreadsheet className="mr-2 h-4 w-4" /> Excel
                </Button>
            </div>
        </CardContent>
      </Card>
      
       {globalLoading && selectedStore ? (
        <div className="flex justify-center items-center py-10">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </div>
      ) : (
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
                <TableRow>
                  <TableHead className="w-[60px] hidden sm:table-cell">Img</TableHead>
                  <TableHead>
                    <Button variant="ghost" onClick={() => requestSort('name')} className="px-1 hover:bg-muted">
                      Produto {getSortIcon('name')}
                    </Button>
                  </TableHead>
                  <TableHead>
                     <Button variant="ghost" onClick={() => requestSort('category')} className="px-1 hover:bg-muted">
                       Categoria {getSortIcon('category')}
                    </Button>
                  </TableHead>
                  <TableHead className="text-center">
                    <Button variant="ghost" onClick={() => requestSort('quantitySold')} className="px-1 hover:bg-muted">
                      Qtd. Vendida {getSortIcon('quantitySold')}
                    </Button>
                  </TableHead>
                  <TableHead className="text-right">
                     <Button variant="ghost" onClick={() => requestSort('totalRevenue')} className="px-1 hover:bg-muted">
                        Receita Total (R$) {getSortIcon('totalRevenue')}
                    </Button>
                  </TableHead>
                </TableRow>
              </TableHeader>
            <TableBody>
                 {filteredAndSortedReportData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-12">
                      Nenhum dado de venda de produto para exibir.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredAndSortedReportData.map((item) => (
                    <TableRow key={item.productId}>
                      <TableCell className="hidden sm:table-cell">
                        <Image 
                          src={item.imageUrl || DEFAULT_PLACEHOLDER_IMAGE} 
                          alt={item.name} 
                          width={40} height={40} 
                          className="rounded-md object-cover"
                          data-ai-hint="product item" 
                        />
                      </TableCell>
                      <TableCell className="font-medium max-w-[250px] truncate" title={item.name}>{item.name}</TableCell>
                      <TableCell className="max-w-[150px] truncate" title={item.category}>{item.category}</TableCell>
                      <TableCell className="text-center">{item.quantitySold}</TableCell>
                      <TableCell className="text-right font-semibold text-green-600 dark:text-green-400">
                        {item.totalRevenue.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
            </TableBody>
          </Table>
        </CardContent>
         {filteredAndSortedReportData.length > 0 && (
             <CardFooter className="py-4 border-t">
                <p className="text-sm text-muted-foreground">Exibindo os produtos vendidos no período.</p>
             </CardFooter>
           )}
      </Card>
      )}
    </div>
  );
}
