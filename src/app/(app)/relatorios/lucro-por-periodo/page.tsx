
"use client";

import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BarChartBig, ArrowLeft, DollarSign, TrendingDown, TrendingUp, Percent, Loader2, Store, AlertTriangle, FileText, FileSpreadsheet, MinusCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy, Timestamp } from "firebase/firestore";
import type { Sale, Product, Expense } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { DatePickerWithRange } from "@/components/ui/date-picker-range";
import type { DateRange } from "react-day-picker";
import { StatsCard } from "@/components/dashboard/stats-card"; 
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";


interface ProfitReportData {
  totalRevenue: number;
  totalCogs: number;
  grossProfit: number;
  totalExpenses: number; 
  netProfit: number;     
  netProfitMargin: number; 
  salesWithProfit: DetailedSaleProfitInfo[];
  expensesInPeriod: Expense[]; 
  warnings: string[];
}

interface DetailedSaleProfitInfo extends Sale {
    calculatedCogs: number;
    calculatedProfit: number; 
}


export default function LucroPorPeriodoPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();
  const { toast } = useToast();

  const [sales, setSales] = React.useState<Sale[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [expenses, setExpenses] = React.useState<Expense[]>([]); 
  const [isLoading, setIsLoading] = React.useState(false);
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>({
    from: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    to: new Date(),
  });
  const [reportData, setReportData] = React.useState<ProfitReportData | null>(null);
  const [isExpensesDialogOpen, setIsExpensesDialogOpen] = React.useState(false);

  const salesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "sales");
  }, [user, selectedStore]);

  const productsCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "products");
  }, [user, selectedStore]);

  const expensesCollectionRef = React.useMemo(() => { 
    if (!user || !selectedStore) return null;
    return collection(db, "expenses");
  }, [user, selectedStore]);


  const fetchReportData = React.useCallback(async () => {
    if (!salesCollectionRef || !productsCollectionRef || !expensesCollectionRef || !selectedStore || !dateRange?.from) {
      setSales([]);
      setProducts([]);
      setExpenses([]);
      setReportData(null);
      return;
    }
    setIsLoading(true);
    setReportData(null); 

    try {
      // Fetch Sales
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

      // Fetch Products
      const productsQuery = query(productsCollectionRef, where("storeId", "==", selectedStore.id));
      const productsSnapshot = await getDocs(productsQuery);
      const fetchedProducts: Product[] = productsSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<Product, "id">),
      }));
      setProducts(fetchedProducts);

      // Fetch Expenses
      let expensesQuery = query(
        expensesCollectionRef,
        where("storeId", "==", selectedStore.id),
        where("expenseDate", ">=", format(dateRange.from, "yyyy-MM-dd")),
        orderBy("expenseDate", "desc")
      );
      if (dateRange.to) {
        expensesQuery = query(expensesQuery, where("expenseDate", "<=", format(dateRange.to, "yyyy-MM-dd")));
      }
      const expensesSnapshot = await getDocs(expensesQuery);
      const fetchedExpenses: Expense[] = expensesSnapshot.docs.map((doc) => {
        const docData = doc.data();
        return {
          id: doc.id,
          ...(docData as Omit<Expense, "id" | "createdAt" | "expenseDate">),
          expenseDate: docData.expenseDate, 
          createdAt: (docData.createdAt as Timestamp)?.toDate() || new Date(),
        };
      });
      setExpenses(fetchedExpenses);


      if (fetchedSales.length === 0 && fetchedExpenses.length === 0) {
        toast({ title: "Nenhum Dado", description: "Nenhuma venda ou despesa encontrada para o período selecionado."});
      }

    } catch (error) {
      console.error("Error fetching data for profit report:", error);
      toast({ title: "Erro ao buscar dados", description: "Tente recarregar ou ajustar o período.", variant: "destructive" });
      setSales([]);
      setProducts([]);
      setExpenses([]);
    } finally {
      setIsLoading(false);
    }
  }, [salesCollectionRef, productsCollectionRef, expensesCollectionRef, selectedStore, dateRange, toast]);

  React.useEffect(() => {
    if (user && selectedStore && dateRange?.from) {
      fetchReportData();
    } else {
      setSales([]);
      setProducts([]);
      setExpenses([]);
      setReportData(null);
    }
  }, [user, selectedStore, dateRange, fetchReportData]);


  React.useEffect(() => {
    if (!isLoading && (sales.length > 0 || expenses.length > 0 || (sales.length === 0 && expenses.length === 0 && !isLoading) )) {
      const productMap = new Map(products.map(p => [p.id, p]));
      let currentTotalRevenue = 0;
      let currentTotalCogs = 0;
      const currentSalesWithProfit: DetailedSaleProfitInfo[] = [];
      const currentWarnings: string[] = [];

      sales.forEach(sale => {
        let saleCogs = 0;
        let saleRevenue = sale.total; 
        currentTotalRevenue += saleRevenue;

        sale.items.forEach(item => {
          const product = productMap.get(item.productId);
          if (product && typeof product.costPrice === 'number' && product.costPrice > 0) {
            saleCogs += product.costPrice * item.quantity;
          } else {
            if(!product) {
                currentWarnings.push(`Produto "${item.name}" (ID: ${item.productId.substring(0,8)}...) foi vendido, mas não foi encontrado no catálogo (pode ter sido excluído).`);
            } else { // product exists, but costPrice is missing or zero
                currentWarnings.push(`Produto "${product.name}" não possui um 'Preço de Custo' válido cadastrado. O lucro não pode ser calculado para esta venda.`);
            }
          }
        });
        currentTotalCogs += saleCogs;
        currentSalesWithProfit.push({
            ...sale,
            calculatedCogs: saleCogs,
            calculatedProfit: saleRevenue - saleCogs, 
        });
      });

      const grossProfit = currentTotalRevenue - currentTotalCogs;
      const totalExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0);
      const netProfit = grossProfit - totalExpenses;
      const netProfitMargin = currentTotalRevenue > 0 ? (netProfit / currentTotalRevenue) * 100 : 0;
      
      setReportData({
        totalRevenue: currentTotalRevenue,
        totalCogs: currentTotalCogs,
        grossProfit,
        totalExpenses,
        netProfit,
        netProfitMargin,
        salesWithProfit: currentSalesWithProfit.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
        expensesInPeriod: expenses.sort((a,b) => new Date(b.expenseDate).getTime() - new Date(a.expenseDate).getTime()),
        warnings: [...new Set(currentWarnings)], 
      });
    } else if (sales.length === 0 && expenses.length === 0 && !isLoading) {
        setReportData({ 
            totalRevenue: 0, totalCogs: 0, grossProfit: 0, totalExpenses: 0, 
            netProfit: 0, netProfitMargin: 0, salesWithProfit: [], expensesInPeriod: [], warnings: [] 
        });
    }
  }, [sales, products, expenses, isLoading]);
  
  const globalLoading = isLoading || loadingStores;

  if (!selectedStore && !loadingStores) {
     return (
      <div className="container mx-auto py-8 flex flex-col items-center justify-center h-[calc(100vh-200px)]">
        <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
        <p className="text-xl">Nenhuma loja selecionada.</p>
        <p className="text-muted-foreground">Por favor, selecione uma loja para visualizar este relatório.</p>
        <Button onClick={() => router.push('/selecionar-loja')} className="mt-6">
          Selecionar Loja
        </Button>
      </div>
    );
  }


  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Relatório de Lucro por Período"
        description={selectedStore ? `Rentabilidade das vendas da loja: ${selectedStore.name}` : "Analise a rentabilidade das suas vendas."}
         actionButton={
            <Button variant="outline" onClick={() => router.push('/relatorios')}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para Relatórios
            </Button>
        }
      />

      <Card className="mb-6 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-medium">Selecionar Período</CardTitle>
        </CardHeader>
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-end">
            <DatePickerWithRange date={dateRange} onDateChange={setDateRange} />
             <Button onClick={fetchReportData} disabled={globalLoading || !dateRange?.from} className="h-10">
                {globalLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                Gerar Relatório
            </Button>
            <div className="md:ml-auto flex gap-2">
                <Button variant="outline" disabled={globalLoading || !reportData || (reportData.salesWithProfit.length === 0 && reportData.expensesInPeriod.length === 0)}>
                    <FileText className="mr-2 h-4 w-4" /> Exportar PDF
                </Button>
                <Button variant="outline" disabled={globalLoading || !reportData || (reportData.salesWithProfit.length === 0 && reportData.expensesInPeriod.length === 0)}>
                    <FileSpreadsheet className="mr-2 h-4 w-4" /> Exportar Excel
                </Button>
            </div>
        </CardContent>
      </Card>

      {globalLoading && selectedStore ? (
         <div className="flex justify-center items-center py-10">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
         </div>
      ) : !reportData && !globalLoading ? (
        <Card>
            <CardContent className="h-[200px] flex items-center justify-center bg-muted/30 rounded-md">
            <div className="text-center text-muted-foreground">
                <BarChartBig className="h-16 w-16 mx-auto mb-2 text-primary" />
                <p>Selecione um período e clique em "Gerar Relatório" para ver os dados.</p>
            </div>
            </CardContent>
        </Card>
      ) : reportData ? (
        <>
            {reportData.warnings.length > 0 && (
                <Card className="mb-6 border-amber-500 bg-amber-50 dark:bg-amber-900/30">
                    <CardHeader className="flex flex-row items-center gap-2 pb-2">
                        <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                        <CardTitle className="text-amber-700 dark:text-amber-500 text-base">Avisos no Cálculo do Lucro</CardTitle>
                    </CardHeader>
                    <CardContent className="text-sm text-amber-600 dark:text-amber-400 space-y-1 pl-10">
                        {reportData.warnings.map((warning, index) => (
                            <p key={index}>{warning}</p>
                        ))}
                    </CardContent>
                </Card>
            )}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 mb-6">
                <StatsCard title="Receita Total" value={`R$ ${reportData.totalRevenue.toFixed(2)}`} icon={DollarSign} iconClassName="text-green-500"/>
                <StatsCard title="CPV Total" value={`R$ ${reportData.totalCogs.toFixed(2)}`} icon={TrendingDown} iconClassName="text-orange-500"/>
                <StatsCard title="Lucro Bruto" value={`R$ ${reportData.grossProfit.toFixed(2)}`} icon={TrendingUp} iconClassName="text-sky-500"/>
                <StatsCard 
                    title="Total Despesas" 
                    value={`R$ ${reportData.totalExpenses.toFixed(2)}`} 
                    icon={MinusCircle} 
                    iconClassName="text-red-500"
                    onClick={() => setIsExpensesDialogOpen(true)}
                />
                <StatsCard title="Lucro Líquido" value={`R$ ${reportData.netProfit.toFixed(2)}`} icon={TrendingUp} iconClassName={reportData.netProfit >= 0 ? "text-blue-500" : "text-red-600"}/>
                <StatsCard title="Margem Líquida" value={`${reportData.netProfitMargin.toFixed(2)}%`} icon={Percent} iconClassName={reportData.netProfitMargin >= 0 ? "text-purple-500" : "text-red-600"}/>
            </div>
            <Card className="shadow-xl">
                <CardHeader>
                    <CardTitle>Detalhes das Vendas no Período</CardTitle>
                    <CardDescription>Lista de vendas com receita, custo e lucro bruto calculados. <br/><span className="text-xs text-muted-foreground">Lucro da venda calculado com base nos custos atuais dos produtos.</span></CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                    <TableHeader>
                        <TableRow>
                        <TableHead>Data</TableHead>
                        <TableHead>ID Venda</TableHead>
                        <TableHead>Cliente</TableHead>
                        <TableHead className="text-right">Receita (R$)</TableHead>
                        <TableHead className="text-right">CPV (R$)</TableHead>
                        <TableHead className="text-right">Lucro Bruto (R$)</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {reportData.salesWithProfit.length === 0 ? (
                        <TableRow>
                            <TableCell colSpan={6} className="text-center text-muted-foreground py-12">
                            Nenhuma venda encontrada para o período.
                            </TableCell>
                        </TableRow>
                        ) : (
                        reportData.salesWithProfit.map((sale) => (
                            <TableRow key={sale.id}>
                            <TableCell>{new Date(sale.createdAt).toLocaleDateString('pt-BR')}</TableCell>
                            <TableCell className="font-mono text-xs">{sale.id.substring(0, 8)}...</TableCell>
                            <TableCell>{sale.customerName || "Consumidor Final"}</TableCell>
                            <TableCell className="text-right">{sale.total.toFixed(2)}</TableCell>
                            <TableCell className="text-right">{sale.calculatedCogs.toFixed(2)}</TableCell>
                            <TableCell className={`text-right font-semibold ${sale.calculatedProfit >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                {sale.calculatedProfit.toFixed(2)}
                            </TableCell>
                            </TableRow>
                        ))
                        )}
                    </TableBody>
                    </Table>
                </CardContent>
                 {reportData.salesWithProfit.length > 0 && (
                    <CardFooter className="py-4 border-t">
                        <p className="text-sm text-muted-foreground">Total de vendas no período: {reportData.salesWithProfit.length}</p>
                    </CardFooter>
                )}
            </Card>
        </>
      ) : null}

      <Dialog open={isExpensesDialogOpen} onOpenChange={setIsExpensesDialogOpen}>
        <DialogContent className="sm:max-w-2xl bg-card">
          <DialogHeader>
            <DialogTitle>Detalhes das Despesas no Período</DialogTitle>
            <DialogDescription>
              Lista de despesas consideradas no cálculo do lucro líquido para o período selecionado.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh] p-1 pr-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="text-right">Valor (R$)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reportData?.expensesInPeriod && reportData.expensesInPeriod.length > 0 ? (
                  reportData.expensesInPeriod.map((expense) => (
                    <TableRow key={expense.id}>
                      <TableCell>{format(new Date(expense.expenseDate), "dd/MM/yyyy", { locale: ptBR })}</TableCell>
                      <TableCell className="max-w-xs truncate" title={expense.description}>{expense.description}</TableCell>
                      <TableCell>{expense.category}</TableCell>
                      <TableCell className="text-right text-red-600 dark:text-red-400">
                        - {Number(expense.amount).toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                      Nenhuma despesa encontrada para este período.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsExpensesDialogOpen(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
