
"use client";

import * as React from "react";
import { StatsCard } from "@/components/dashboard/stats-card";
import { DollarSign, ShoppingCart, Package, Wrench, Eye, ReceiptText, Loader2, Store as StoreIcon, TrendingUp, AlertTriangle, ListChecks, FilePlus, PackagePlus, ClipboardPlus, PieChart as PieChartIcon, LineChart as LineChartIcon, Filter, GripVertical, Edit, X, Settings, BarChart3 } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { db } from "@/lib/firebase";
import { collection, query, where, orderBy, getDocs, Timestamp, limit, getCountFromServer } from "firebase/firestore";
import type { Sale, Product, ServiceOrder, ServiceOrderStatus, PaymentMethod, CashRegisterSession, CashDropRecord, Expense } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
  LabelList,
} from "recharts";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DatePickerWithRange } from "@/components/ui/date-picker-range";
import type { DateRange } from "react-day-picker";
import { startOfDay, endOfDay, format, isSameDay, eachDayOfInterval, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useRouter } from "next/navigation";
import { DndContext, closestCenter, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { FirestorePermissionError } from '@/lib/firebase/errors';
import { errorEmitter } from '@/lib/firebase/error-emitter';


interface DailySalesInfo {
  totalAmount: number;
  count: number;
}

interface PieChartEntry {
  name: string;
  value: number;
  fill: string;
}

interface LineChartEntry {
    date: string;
    total: number;
}

interface DashboardCard {
    id: string;
    label: string;
    component: React.ReactNode;
    gridClasses: string;
}

const PENDING_OS_STATUSES: ServiceOrderStatus[] = ["Recebido", "Em andamento", "Aguardando Peças", "Aguardando Aprovação"];
const PIE_CHART_COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#FF69B4', '#20B2AA', '#DA70D6', '#FF4500', '#3CB371'];
const TOP_PRODUCTS_COUNT = 7;

// Wrapper for making cards draggable
const DraggableCardWrapper = ({ id, children, isEditMode }: { id: string, children: React.ReactNode, isEditMode: boolean }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 'auto',
    opacity: isDragging ? 0.9 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className="h-full">
      <div className={cn("relative h-full", isEditMode && "ring-2 ring-dashed ring-primary/50 rounded-lg")}>
        {isEditMode && (
          <div
            {...attributes}
            {...listeners}
            className="absolute top-2 right-2 p-2 cursor-grab bg-muted/70 rounded-md hover:bg-muted active:cursor-grabbing z-10"
            title="Mover card"
          >
            <GripVertical className="h-5 w-5 text-muted-foreground" />
          </div>
        )}
        {children}
      </div>
    </div>
  );
};

export default function DashboardPage() {
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();
  const { toast } = useToast();
  const router = useRouter();

  // Date Range and Data States
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>({
    from: startOfDay(new Date(new Date().setDate(new Date().getDate() - 29))),
    to: endOfDay(new Date()),
  });

  const [dailySales, setDailySales] = React.useState<DailySalesInfo>({ totalAmount: 0, count: 0 });
  const [salesForDateRangeList, setSalesForDateRangeList] = React.useState<Sale[]>([]);
  const [isDailySalesDialogOpen, setIsDailySalesDialogOpen] = React.useState(false);
  
  const [salesByCategoryData, setSalesByCategoryData] = React.useState<PieChartEntry[]>([]);
  const [salesByPaymentMethodData, setSalesByPaymentMethodData] = React.useState<PieChartEntry[]>([]);
  const [dailySalesTrendData, setDailySalesTrendData] = React.useState<LineChartEntry[]>([]);
  const [topProductsData, setTopProductsData] = React.useState<PieChartEntry[]>([]);
  
  const [recentSales, setRecentSales] = React.useState<Sale[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  const [lowStockProductsCount, setLowStockProductsCount] = React.useState(0);
  const [pendingServiceOrdersCount, setPendingServiceOrdersCount] = React.useState(0);
  const [currentCashValue, setCurrentCashValue] = React.useState<number | null>(null);

  // New states for profit chart
  const [expenses, setExpenses] = React.useState<Expense[]>([]);
  const [allProducts, setAllProducts] = React.useState<Product[]>([]);
  const [profitBarChartData, setProfitBarChartData] = React.useState<any[]>([]);


  // Dashboard Customization States
  const [isEditMode, setIsEditMode] = React.useState(false);
  const [isManageWidgetsDialogOpen, setIsManageWidgetsDialogOpen] = React.useState(false);
  const [cardConfig, setCardConfig] = React.useState<Array<{id: string, visible: boolean}>>([]);


  // Master config of all available cards
  const ALL_CARDS: Omit<DashboardCard, 'component'>[] = React.useMemo(() => [
    // Row 1 (LG): 3 stats cards
    { id: 'dailySales', label: 'Vendas do Dia', gridClasses: 'md:col-span-1 lg:col-span-1' },
    { id: 'currentCash', label: 'Caixa Atual', gridClasses: 'md:col-span-1 lg:col-span-1' },
    { id: 'pendingOS', label: 'OS em Andamento', gridClasses: 'md:col-span-1 lg:col-span-1' },
    
    // Row 2 (LG): full-width chart
    { id: 'salesTrend', label: 'Vendas no Período', gridClasses: 'md:col-span-2 lg:col-span-3' }, 
    
    // Row 3 (LG): 2/3 + 1/3
    { id: 'profitBreakdown', label: 'Resultado do Período', gridClasses: 'md:col-span-2 lg:col-span-2' }, 
    { id: 'lowStock', label: 'Estoque Mínimo', gridClasses: 'md:col-span-1 lg:col-span-1' }, 
    
    // Row 4 (LG): full-width table
    { id: 'recentSales', label: 'Vendas Recentes', gridClasses: 'md:col-span-2 lg:col-span-3' },
    
    // Row 5 (LG): THE THREE PIE CHARTS
    { id: 'topProducts', label: 'Produtos Mais Vendidos', gridClasses: 'md:col-span-1 lg:col-span-1' },
    { id: 'salesByCategory', label: 'Vendas por Categoria', gridClasses: 'md:col-span-1 lg:col-span-1' },
    { id: 'salesByPayment', label: 'Vendas por Pagamento', gridClasses: 'md:col-span-1 lg:col-span-1' },
    
    // Row 6 (LG): Quick actions, can be on its own
    { id: 'quickActions', label: 'Ações Rápidas', gridClasses: 'md:col-span-1 lg:col-span-1' },
  ], []);

  // Hydrate card config from localStorage on mount
  React.useEffect(() => {
    try {
      const savedConfig = localStorage.getItem('dashboard-layout-config');
      if (savedConfig) {
        const parsedConfig: Array<{id: string, visible: boolean}> = JSON.parse(savedConfig);
        // Sync with ALL_CARDS to add new cards or remove old ones
        const syncedConfig = ALL_CARDS.map(card => {
            const savedCard = parsedConfig.find(c => c.id === card.id);
            return savedCard || { id: card.id, visible: true };
        });
        setCardConfig(syncedConfig);
      } else {
        setCardConfig(ALL_CARDS.map(c => ({ id: c.id, visible: true })));
      }
    } catch (e) {
      console.error("Failed to parse dashboard layout config from localStorage", e);
      setCardConfig(ALL_CARDS.map(c => ({ id: c.id, visible: true })));
    }
  }, [ALL_CARDS]);


  const fetchDashboardData = React.useCallback(async (currentDateRange: DateRange | undefined) => {
    if (!selectedStore || !user || !currentDateRange?.from) {
      setIsLoading(false);
      setDailySales({ totalAmount: 0, count: 0 }); setSalesForDateRangeList([]); setSalesByCategoryData([]); setSalesByPaymentMethodData([]); setDailySalesTrendData([]); setTopProductsData([]); setRecentSales([]); setLowStockProductsCount(0); setPendingServiceOrdersCount(0);
      setCurrentCashValue(null); setExpenses([]); setAllProducts([]);
      return;
    }
    setIsLoading(true);
    try {
      const salesCollectionRef = collection(db, "sales");
      let salesQuery = query( salesCollectionRef, where("storeId", "==", selectedStore.id), where("createdAt", ">=", Timestamp.fromDate(startOfDay(currentDateRange.from))), orderBy("createdAt", "desc"));
      if (currentDateRange.to) { salesQuery = query(salesQuery, where("createdAt", "<=", Timestamp.fromDate(endOfDay(currentDateRange.to)))); }
      
      const salesSnapshot = await getDocs(salesQuery).catch(error => {
          errorEmitter.emit('permission-error', new FirestorePermissionError({ path: salesCollectionRef.path, operation: 'list', error }));
          throw error;
      });

      const allFetchedSales: Sale[] = salesSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data(), createdAt: (doc.data().createdAt as Timestamp)?.toDate() || new Date() } as Sale));
      setSalesForDateRangeList(allFetchedSales);
      const referenceDateForDaily = currentDateRange.to ? endOfDay(currentDateRange.to) : endOfDay(new Date());
      const salesForDailyStats = allFetchedSales.filter(sale => isSameDay(new Date(sale.createdAt), referenceDateForDaily));
      const totalSalesForDailyStats = salesForDailyStats.reduce((sum, sale) => sum + sale.total, 0);
      setDailySales({ totalAmount: totalSalesForDailyStats, count: salesForDailyStats.length });
      const categoryMap: Map<string, number> = new Map();
      allFetchedSales.forEach(sale => sale.items.forEach(item => categoryMap.set(item.category || "Sem Categoria", (categoryMap.get(item.category || "Sem Categoria") || 0) + item.itemTotal)));
      setSalesByCategoryData(Array.from(categoryMap.entries()).map(([name, value], index) => ({ name, value, fill: PIE_CHART_COLORS[index % PIE_CHART_COLORS.length] })));
      const paymentMethodMap: Map<PaymentMethod, number> = new Map();
      allFetchedSales.forEach(sale => paymentMethodMap.set(sale.paymentMethod, (paymentMethodMap.get(sale.paymentMethod) || 0) + sale.total));
      setSalesByPaymentMethodData(Array.from(paymentMethodMap.entries()).map(([name, value], index) => ({ name, value, fill: PIE_CHART_COLORS[index % PIE_CHART_COLORS.length] })));
      setRecentSales(allFetchedSales.slice(0, 5));
      const salesByDate: { [date: string]: number } = {};
      const intervalDays = eachDayOfInterval({ start: currentDateRange.from, end: currentDateRange.to || currentDateRange.from });
      intervalDays.forEach(day => { salesByDate[format(day, "yyyy-MM-dd")] = 0; });
      allFetchedSales.forEach(sale => { const saleDate = format(new Date(sale.createdAt), "yyyy-MM-dd"); if (salesByDate[saleDate] !== undefined) { salesByDate[saleDate] += sale.total; } });
      setDailySalesTrendData(Object.entries(salesByDate).map(([date, total]) => ({ date: format(parseISO(date), "dd/MM"), total })).sort((a,b) => parseISO(a.date.split('/').reverse().join('-')).getTime() - parseISO(b.date.split('/').reverse().join('-')).getTime()));
      const productSalesMap: Map<string, { name: string; revenue: number }> = new Map();
      allFetchedSales.forEach(sale => sale.items.forEach(item => { const current = productSalesMap.get(item.productId) || { name: item.name, revenue: 0 }; current.revenue += item.itemTotal; productSalesMap.set(item.productId, current); }));
      const sortedTopProducts = Array.from(productSalesMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, TOP_PRODUCTS_COUNT);
      setTopProductsData(sortedTopProducts.map((p, index) => ({ name: p.name, value: p.revenue, fill: PIE_CHART_COLORS[index % PIE_CHART_COLORS.length] })));
      
      const productsCollectionRef = collection(db, "products");
      const productsQuery = query(productsCollectionRef, where("storeId", "==", selectedStore.id));
      const productsSnapshot = await getDocs(productsQuery).catch(error => {
          errorEmitter.emit('permission-error', new FirestorePermissionError({ path: productsCollectionRef.path, operation: 'list', error }));
          throw error;
      });
      const fetchedProducts: Product[] = productsSnapshot.docs.map((doc) => ({ ...(doc.data() as Omit<Product, 'id'>), id: doc.id }));
      setAllProducts(fetchedProducts);
      let lowStockCount = 0;
      fetchedProducts.forEach(product => { if (typeof product.stock === 'number' && typeof product.minimumStock === 'number' && product.minimumStock > 0 && product.stock < product.minimumStock) { lowStockCount++; } });
      setLowStockProductsCount(lowStockCount);

      const serviceOrdersCollectionRef = collection(db, "serviceOrders");
      const osQuery = query(serviceOrdersCollectionRef, where("storeId", "==", selectedStore.id), where("status", "in", PENDING_OS_STATUSES));
      const osSnapshot = await getCountFromServer(osQuery).catch(error => {
          errorEmitter.emit('permission-error', new FirestorePermissionError({ path: serviceOrdersCollectionRef.path, operation: 'list', error }));
          throw error;
      });
      setPendingServiceOrdersCount(osSnapshot.data().count);
      
      const expensesCollectionRef = collection(db, "expenses");
      const expensesQuery = query(
          expensesCollectionRef,
          where("storeId", "==", selectedStore.id),
          where("expenseDate", ">=", format(currentDateRange.from, "yyyy-MM-dd")),
          where("expenseDate", "<=", format(currentDateRange.to || new Date(), "yyyy-MM-dd"))
      );
      const expensesSnapshot = await getDocs(expensesQuery).catch(error => {
          errorEmitter.emit('permission-error', new FirestorePermissionError({ path: expensesCollectionRef.path, operation: 'list', error }));
          throw error;
      });
      const allFetchedExpenses: Expense[] = expensesSnapshot.docs.map(doc => {
          const docData = doc.data();
          return {
              id: doc.id,
              ...(docData as Omit<Expense, 'id' | 'createdAt' | 'expenseDate'>),
              expenseDate: docData.expenseDate,
              createdAt: (docData.createdAt as Timestamp)?.toDate() || new Date(),
          };
      });
      setExpenses(allFetchedExpenses);


      // Fetch Current Cash Balance
      try {
        const cashRegisterSessionsCollectionRef = collection(db, "cashRegisterSessions");
        const q = query(
            cashRegisterSessionsCollectionRef,
            where("storeId", "==", selectedStore.id),
            where("status", "==", "Open"),
            limit(1)
        );

        const sessionSnapshot = await getDocs(q);
        if (!sessionSnapshot.empty) {
            const sessionDoc = sessionSnapshot.docs[0];
            const sessionData = sessionDoc.data() as CashRegisterSession;
            const sessionId = sessionDoc.id;
            const openingBalance = sessionData.openingBalance || 0;

            const totalSalesInCash = allFetchedSales
                .filter(sale => sale.cashRegisterSessionId === sessionId && sale.paymentMethod === 'Dinheiro')
                .reduce((sum, sale) => sum + sale.total, 0);

            const cashDropsQuery = query(collection(db, "cashDrops"), where("cashRegisterSessionId", "==", sessionId));
            const cashDropsSnapshot = await getDocs(cashDropsQuery);
            const totalCashDrops = cashDropsSnapshot.docs.reduce((sum, doc) => sum + (doc.data() as CashDropRecord).amount, 0);

            const currentBalance = openingBalance + totalSalesInCash - totalCashDrops;
            setCurrentCashValue(currentBalance);

        } else {
            setCurrentCashValue(null); // No open session
        }
      } catch (cashError) {
          console.error("Error fetching current cash balance:", cashError);
          setCurrentCashValue(null);
      }


    } catch (error) { console.error("Error fetching dashboard data:", error); toast({ title: "Erro ao carregar dados do dashboard", variant: "destructive" });
    } finally { setIsLoading(false); }
  }, [selectedStore, user, toast]);

  React.useEffect(() => {
    if (selectedStore && user && dateRange?.from) {
      fetchDashboardData(dateRange);
    } else if (!loadingStores && !selectedStore) {
        setIsLoading(false);
        setDailySales({ totalAmount: 0, count: 0}); setSalesForDateRangeList([]); setSalesByCategoryData([]); setSalesByPaymentMethodData([]); setDailySalesTrendData([]); setTopProductsData([]); setRecentSales([]); setLowStockProductsCount(0); setPendingServiceOrdersCount(0);
        setCurrentCashValue(null); setExpenses([]); setAllProducts([]); setProfitBarChartData([]);
    }
  }, [selectedStore, user, dateRange, fetchDashboardData, loadingStores]);

  React.useEffect(() => {
    if (isLoading) return;

    const productMap = new Map(allProducts.map(p => [p.id, p]));
    const totalRevenue = salesForDateRangeList.reduce((sum, sale) => sum + sale.total, 0);
    const totalCogs = salesForDateRangeList.reduce((cogsSum, sale) => {
        const saleCogs = sale.items.reduce((itemCogs, item) => {
            const product = productMap.get(item.productId);
            if (product && typeof product.costPrice === 'number' && product.costPrice > 0) {
                return itemCogs + (product.costPrice * item.quantity);
            }
            return itemCogs;
        }, 0);
        return cogsSum + saleCogs;
    }, 0);
    const totalExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0);
    const netProfit = totalRevenue - totalCogs - totalExpenses;
    
    const barData = [
        { name: 'Receita', valor: parseFloat(totalRevenue.toFixed(2)), fill: PIE_CHART_COLORS[4] },
        { name: 'Custos', valor: parseFloat(totalCogs.toFixed(2)), fill: PIE_CHART_COLORS[3] },
        { name: 'Despesas', valor: parseFloat(totalExpenses.toFixed(2)), fill: PIE_CHART_COLORS[0] },
        { name: 'Lucro Líquido', valor: parseFloat(netProfit.toFixed(2)), fill: netProfit >= 0 ? PIE_CHART_COLORS[1] : '#ef4444'  },
    ];
    setProfitBarChartData(barData);
    
  }, [salesForDateRangeList, allProducts, expenses, isLoading]);


  // Drag and drop handler
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setCardConfig((items) => {
        const oldIndex = items.findIndex(item => item.id === active.id);
        const newIndex = items.findIndex(item => item.id === over.id);
        const newOrder = arrayMove(items, oldIndex, newIndex);
        localStorage.setItem('dashboard-layout-config', JSON.stringify(newOrder));
        return newOrder;
      });
    }
  };
  
  // Widget visibility handler
  const handleWidgetVisibilityChange = (cardId: string, isVisible: boolean) => {
    setCardConfig(prevConfig => {
      const newConfig = prevConfig.map(card => 
        card.id === cardId ? { ...card, visible: isVisible } : card
      );
      localStorage.setItem('dashboard-layout-config', JSON.stringify(newConfig));
      return newConfig;
    });
  };

  const visibleCards = React.useMemo(() => cardConfig.filter(c => c.visible), [cardConfig]);

  if (loadingStores) {
    return ( <div className="flex items-center justify-center h-[calc(100vh-200px)]"><Loader2 className="h-12 w-12 animate-spin text-primary" /><p className="ml-2">Carregando dados da loja...</p></div> );
  }

  if (!selectedStore && !loadingStores) {
     return ( <div className="container mx-auto py-8 flex flex-col items-center justify-center h-[calc(100vh-200px)]"><StoreIcon className="h-16 w-16 mx-auto mb-4 text-primary" /><p className="text-xl">Nenhuma loja selecionada.</p><p className="text-muted-foreground">Por favor, selecione uma loja para visualizar o dashboard.</p><Button onClick={() => router.push('/selecionar-loja')} className="mt-6">Selecionar Loja</Button></div> );
  }
  
  const displayDailySales = `R$ ${dailySales.totalAmount.toFixed(2)}`;
  const dailySalesDescription = dailySales.count > 0 ? `${dailySales.count} venda(s) em ${format(dateRange?.to || new Date(), 'dd/MM/yy', {locale: ptBR})}` : `Nenhuma venda em ${format(dateRange?.to || new Date(), 'dd/MM/yy', {locale: ptBR})}`;

  const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.55;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);
    const percentage = (percent * 100).toFixed(0);
    if (parseFloat(percentage) < 5) return null;
    return ( <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" className="text-xs font-medium">{`${percentage}%`}</text> );
  };

  const cashValueDisplay = currentCashValue !== null ? `R$ ${currentCashValue.toFixed(2)}` : "Fechado";
  const cashDescription = currentCashValue !== null ? "Saldo estimado em caixa" : "Nenhum caixa aberto";
  const cashIconColor = currentCashValue !== null ? "text-blue-500" : "text-muted-foreground";

  const cardComponents: {[key: string]: React.ReactNode} = {
    dailySales: <StatsCard title={`Vendas (${format(dateRange?.to || new Date(), 'dd/MM/yy')})`} value={displayDailySales} icon={DollarSign} description={dailySalesDescription} iconClassName="text-green-500" onClick={() => setIsDailySalesDialogOpen(true)} />,
    currentCash: <StatsCard title="Caixa Atual" value={cashValueDisplay} icon={ShoppingCart} description={cashDescription} iconClassName={cashIconColor} />,
    lowStock: <StatsCard title="Estoque Mínimo" value={`${lowStockProductsCount} produtos`} icon={Package} description={lowStockProductsCount > 0 ? "Necessário repor" : "Nenhum item crítico"} iconClassName={lowStockProductsCount > 0 ? "text-destructive" : "text-green-500"} className={lowStockProductsCount > 0 ? "border-destructive/50 dark:border-destructive" : ""} onClick={() => router.push('/relatorios/produtos-estoque-minimo')}>{lowStockProductsCount > 0 && <AlertTriangle className="h-4 w-4 text-destructive absolute right-3 bottom-3" />}</StatsCard>,
    pendingOS: <StatsCard title="OS em Andamento" value={`${pendingServiceOrdersCount} ordens`} icon={Wrench} description={pendingServiceOrdersCount > 0 ? "Acompanhe as pendências" : "Nenhuma OS pendente"} iconClassName={pendingServiceOrdersCount > 0 ? "text-amber-500" : "text-green-500"} className={pendingServiceOrdersCount > 0 ? "border-amber-500/50 dark:border-amber-500" : ""} onClick={() => router.push('/os')}/>,
    salesTrend: <Card className="shadow-lg h-full"><CardHeader><CardTitle className="font-headline flex items-center gap-2"><LineChartIcon className="h-5 w-5 text-primary"/> Vendas no Período</CardTitle><CardDescription>Total de vendas diárias no período selecionado.</CardDescription></CardHeader><CardContent className="h-[350px]"><ResponsiveContainer width="100%" height="100%"><LineChart data={dailySalesTrendData} margin={{ top: 5, right: 20, left: -20, bottom: 5 }}><CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" /><XAxis dataKey="date" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} /><YAxis tickFormatter={(value) => `R$${value}`} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} /><Tooltip formatter={(value: number) => [`R$ ${value.toFixed(2)}`, "Total Vendas"]} labelStyle={{ color: 'hsl(var(--foreground))' }} contentStyle={{ backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))', borderRadius: 'var(--radius)' }} /><Legend wrapperStyle={{ fontSize: "0.8rem" }} /><Line type="monotone" dataKey="total" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4, fill: "hsl(var(--primary))" }} activeDot={{ r: 6 }} name="Vendas Diárias" /></LineChart></ResponsiveContainer></CardContent></Card>,
    topProducts: <Card className="shadow-lg h-full"><CardHeader><CardTitle className="font-headline flex items-center gap-2"><PieChartIcon className="h-5 w-5 text-primary"/> Produtos Mais Vendidos</CardTitle><CardDescription>Top {TOP_PRODUCTS_COUNT} produtos por receita no período.</CardDescription></CardHeader><CardContent className="h-[300px] w-full"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={topProductsData} cx="50%" cy="50%" labelLine={false} label={renderCustomizedLabel} outerRadius="80%" fill="#8884d8" dataKey="value" nameKey="name">{topProductsData.map((entry, index) => (<Cell key={`cell-tp-${index}`} fill={entry.fill} stroke={entry.fill} />))}</Pie><Tooltip formatter={(value: number, name: string) => [`R$ ${value.toFixed(2)}`, name]} /><Legend iconSize={10} wrapperStyle={{ fontSize: "0.75rem", lineHeight: "1rem" }} layout="horizontal" verticalAlign="bottom" align="center"/></PieChart></ResponsiveContainer></CardContent></Card>,
    salesByCategory: <Card className="shadow-lg h-full"><CardHeader><CardTitle className="font-headline flex items-center gap-2"><PieChartIcon className="h-5 w-5 text-primary"/> Vendas por Categoria</CardTitle><CardDescription>Faturamento por categoria no período.</CardDescription></CardHeader><CardContent className="h-[300px] w-full"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={salesByCategoryData} cx="50%" cy="50%" labelLine={false} label={renderCustomizedLabel} outerRadius="80%" fill="#8884d8" dataKey="value" nameKey="name">{salesByCategoryData.map((entry, index) => (<Cell key={`cell-cat-${index}`} fill={entry.fill} stroke={entry.fill} />))}</Pie><Tooltip formatter={(value: number, name: string) => [`R$ ${value.toFixed(2)}`, name]} /><Legend iconSize={10} wrapperStyle={{ fontSize: "0.75rem", lineHeight: "1rem" }} layout="horizontal" verticalAlign="bottom" align="center" /></PieChart></ResponsiveContainer></CardContent></Card>,
    salesByPayment: <Card className="shadow-lg h-full"><CardHeader><CardTitle className="font-headline flex items-center gap-2"><PieChartIcon className="h-5 w-5 text-primary"/> Vendas por Pagamento</CardTitle><CardDescription>Faturamento por forma de pagamento no período.</CardDescription></CardHeader><CardContent className="h-[300px] w-full"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={salesByPaymentMethodData} cx="50%" cy="50%" labelLine={false} label={renderCustomizedLabel} outerRadius="80%" fill="#8884d8" dataKey="value" nameKey="name">{salesByPaymentMethodData.map((entry, index) => (<Cell key={`cell-pm-${index}`} fill={entry.fill} stroke={entry.fill} />))}</Pie><Tooltip formatter={(value: number, name: string) => [`R$ ${value.toFixed(2)}`, name]} /><Legend iconSize={10} wrapperStyle={{ fontSize: "0.75rem", lineHeight: "1rem" }} layout="horizontal" verticalAlign="bottom" align="center"/></PieChart></ResponsiveContainer></CardContent></Card>,
    quickActions: (
    <Card className="shadow-lg h-full">
        <CardHeader>
            <CardTitle className="font-headline">Ações Rápidas</CardTitle>
            <CardDescription>Atalhos para as principais operações.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3">
            <Button onClick={() => router.push('/pdv')} size="lg" className="w-full justify-center sm:justify-start text-base" title="Nova Venda (PDV)">
                <ShoppingCart className="mr-0 sm:mr-3 h-5 w-5"/>
                <span className="hidden sm:inline">Nova Venda</span>
            </Button>
            <Button onClick={() => router.push('/produtos')} variant="outline" size="lg" className="w-full justify-center sm:justify-start text-base" title="Cadastrar Produto">
                <PackagePlus className="mr-0 sm:mr-3 h-5 w-5"/>
                <span className="hidden sm:inline">Cadastrar Produto</span>
            </Button>
            <Button onClick={() => router.push('/os')} variant="outline" size="lg" className="w-full justify-center sm:justify-start text-base" title="Abrir Ordem de Serviço">
                <ClipboardPlus className="mr-0 sm:mr-3 h-5 w-5"/>
                <span className="hidden sm:inline">Abrir Ordem de Serviço</span>
            </Button>
            <Button onClick={() => router.push('/compras')} variant="outline" size="lg" className="w-full justify-center sm:justify-start text-base" title="Importar NFe Compra">
                <FilePlus className="mr-0 sm:mr-3 h-5 w-5"/>
                <span className="hidden sm:inline">Importar NFe Compra</span>
            </Button>
        </CardContent>
    </Card>
),
    recentSales: <Card className="shadow-lg h-full"><CardHeader><CardTitle className="font-headline">Vendas Recentes</CardTitle><CardDescription>As últimas 5 vendas registradas no período.</CardDescription></CardHeader><CardContent className="p-0"><Table><TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Cliente</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="text-center">Recibo</TableHead></TableRow></TableHeader><TableBody>{recentSales.map((sale) => (<TableRow key={sale.id}><TableCell>{format(new Date(sale.createdAt), "dd/MM/yy HH:mm", {locale: ptBR})}</TableCell><TableCell className="truncate max-w-xs">{sale.customerName || "Consumidor Final"}</TableCell><TableCell className="text-right font-medium">R$ {sale.total.toFixed(2)}</TableCell><TableCell className="text-center"><Button asChild variant="outline" size="sm"><Link href={`/comprovante/${sale.id}`}><Eye className="h-4 w-4" /></Link></Button></TableCell></TableRow>))}</TableBody></Table></CardContent>{recentSales.length > 0 && (<CardFooter className="py-4 border-t"><p className="text-sm text-muted-foreground">Exibindo as últimas {recentSales.length} vendas do período.</p></CardFooter>)}</Card>,
    profitBreakdown: (
        <Card className="shadow-lg h-full">
            <CardHeader>
                <CardTitle className="font-headline flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-primary"/> Resultado do Período
                </CardTitle>
                <CardDescription>Receita, Custos, Despesas e Lucro no período.</CardDescription>
            </CardHeader>
            <CardContent className="h-[300px] w-full">
                {profitBarChartData.some(d => d.valor !== 0) ? (
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={profitBarChartData} margin={{ top: 30, right: 10, left: -20, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} />
                            <YAxis tickFormatter={(value) => `R$${new Intl.NumberFormat('pt-BR', { notation: 'compact', compactDisplay: 'short' }).format(value)}`} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} width={80} />
                            <Tooltip
                                formatter={(value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                                cursor={{ fill: 'hsl(var(--muted))' }}
                                contentStyle={{ backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))', borderRadius: 'var(--radius)' }}
                            />
                            <Bar dataKey="valor" name="Valor" radius={[4, 4, 0, 0]}>
                                <LabelList dataKey="valor" position="top" offset={4} className="fill-foreground text-xs" formatter={(value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} />
                                {profitBarChartData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.fill} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                ) : (
                    <div className="flex items-center justify-center h-full text-center text-muted-foreground">
                        <p>Sem dados suficientes para exibir o gráfico.</p>
                    </div>
                )}
            </CardContent>
        </Card>
    ),
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-foreground font-headline">
          Dashboard {selectedStore ? `- ${selectedStore.name}` : ""}
        </h1>
        <div className="flex items-center gap-2">
            <DatePickerWithRange date={dateRange} onDateChange={setDateRange} />
            <Button variant={isEditMode ? "default" : "outline"} onClick={() => setIsEditMode(!isEditMode)} title="Editar Layout">
                {isEditMode ? <X className="h-4 w-4"/> : <Edit className="h-4 w-4"/>}
            </Button>
            {isEditMode && (
                <Button variant="outline" onClick={() => setIsManageWidgetsDialogOpen(true)}>
                    <Settings className="mr-2 h-4 w-4"/> Gerenciar Módulos
                </Button>
            )}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[...Array(8)].map((_,i) => <Card key={i} className="shadow-lg h-[150px]"><CardHeader className="pb-2"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground"/></CardHeader><CardContent><div className="h-8 w-3/4 bg-muted rounded animate-pulse"></div><div className="h-4 w-1/2 bg-muted rounded mt-1 animate-pulse"></div></CardContent></Card>)}
        </div>
      ) : (
        <DndContext sensors={[]} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={visibleCards.map(c => c.id)} strategy={verticalListSortingStrategy}>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleCards.map(cardInfo => {
                 const cardDetails = ALL_CARDS.find(c => c.id === cardInfo.id);
                 if (!cardDetails) return null;
                 const ComponentToRender = cardComponents[cardInfo.id];
                 return (
                    <div key={cardInfo.id} className={cn("min-h-[150px]", cardDetails.gridClasses)}>
                       <DraggableCardWrapper id={cardInfo.id} isEditMode={isEditMode}>
                          {ComponentToRender}
                       </DraggableCardWrapper>
                    </div>
                 );
              })}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* Daily Sales Dialog remains the same */}
      <Dialog open={isDailySalesDialogOpen} onOpenChange={setIsDailySalesDialogOpen}>
            <DialogContent className="sm:max-w-2xl bg-card">
                <DialogHeader>
                    <DialogTitle className="font-headline">Vendas ({format(dateRange?.to || new Date(), "dd/MM/yyyy", { locale: ptBR })})</DialogTitle>
                    <DialogDescription>
                        Vendas realizadas em {format(dateRange?.to || new Date(), "dd/MM/yyyy", { locale: ptBR })}.
                    </DialogDescription>
                </DialogHeader>
                <ScrollArea className="max-h-[60vh] p-1 pr-2">
                    {salesForDateRangeList.filter(sale => isSameDay(new Date(sale.createdAt), dateRange?.to || new Date())).length === 0 ? (
                         <div className="flex flex-col items-center justify-center h-[200px] text-muted-foreground p-6 text-center">
                            <ReceiptText className="h-12 w-12 mb-2" /> <p>Nenhuma venda registrada neste dia.</p>
                        </div>
                    ) : (
                    <Table>
                        <TableHeader>
                            <TableRow><TableHead>Hora</TableHead><TableHead>ID Venda</TableHead><TableHead>Cliente</TableHead><TableHead className="text-right">Total (R$)</TableHead><TableHead className="text-center">Recibo</TableHead></TableRow>
                        </TableHeader>
                        <TableBody>
                            {salesForDateRangeList.filter(sale => isSameDay(new Date(sale.createdAt), dateRange?.to || new Date())).map((sale) => (
                                <TableRow key={sale.id}>
                                    <TableCell>{format(new Date(sale.createdAt), "HH:mm:ss", { locale: ptBR })}</TableCell>
                                    <TableCell className="font-mono text-xs">{sale.id.substring(0, 8)}...</TableCell>
                                    <TableCell className="truncate max-w-xs">{sale.customerName || "Consumidor Final"}</TableCell>
                                    <TableCell className="text-right font-medium">R$ {sale.total.toFixed(2)}</TableCell>
                                    <TableCell className="text-center">
                                        <Button asChild variant="outline" size="sm">
                                            <Link href={`/comprovante/${sale.id}`} target="_blank"><Eye className="h-4 w-4" /></Link>
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                    )}
                </ScrollArea>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setIsDailySalesDialogOpen(false)}>Fechar</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
      
      {/* Manage Widgets Dialog */}
      <Dialog open={isManageWidgetsDialogOpen} onOpenChange={setIsManageWidgetsDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Gerenciar Módulos do Dashboard</DialogTitle>
                <DialogDescription>Selecione os cards que você deseja exibir no seu dashboard.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4 py-4">
                {cardConfig.map((card) => {
                    const cardDetails = ALL_CARDS.find(c => c.id === card.id);
                    return (
                        <div key={card.id} className="flex items-center space-x-2">
                            <Checkbox
                                id={`widget-${card.id}`}
                                checked={card.visible}
                                onCheckedChange={(checked) => handleWidgetVisibilityChange(card.id, !!checked)}
                            />
                            <Label htmlFor={`widget-${card.id}`} className="font-normal">
                                {cardDetails?.label || card.id}
                            </Label>
                        </div>
                    );
                })}
            </div>
             <DialogFooter>
                <Button onClick={() => setIsManageWidgetsDialogOpen(false)}>Fechar</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
