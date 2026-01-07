
"use client";

import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Users, ArrowLeft, Loader2, Store, FileText, FileSpreadsheet, ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy, Timestamp } from "firebase/firestore";
import type { Sale, Employee } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { DatePickerWithRange } from "@/components/ui/date-picker-range";
import type { DateRange } from "react-day-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";


interface EmployeeSalesReport {
  employeeId: string;
  name: string;
  salesCount: number;
  totalRevenue: number;
}

type SortableColumn = "name" | "salesCount" | "totalRevenue";
interface SortConfig {
  key: SortableColumn;
  direction: "asc" | "desc";
}

export default function VendasPorFuncionarioPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();
  const { toast } = useToast();

  const [sales, setSales] = React.useState<Sale[]>([]);
  const [employees, setEmployees] = React.useState<Employee[]>([]);
  const [reportData, setReportData] = React.useState<EmployeeSalesReport[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [selectedEmployeeFilter, setSelectedEmployeeFilter] = React.useState<string>("all");
  const [sortConfig, setSortConfig] = React.useState<SortConfig | null>({ key: 'totalRevenue', direction: 'desc' });
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>({
    from: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    to: new Date(),
  });

  const salesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "sales");
  }, [user, selectedStore]);

  const employeesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "employees");
  }, [user, selectedStore]);


  const fetchData = React.useCallback(async () => {
    if (!salesCollectionRef || !employeesCollectionRef || !selectedStore || !dateRange?.from) {
      setSales([]); setEmployees([]); return;
    }
    setIsLoading(true);
    try {
      let salesQuery = query(
        salesCollectionRef, where("storeId", "==", selectedStore.id),
        where("createdAt", ">=", Timestamp.fromDate(new Date(dateRange.from.setHours(0,0,0,0)))),
        orderBy("createdAt", "desc")
      );
      if (dateRange.to) {
        salesQuery = query(salesQuery, where("createdAt", "<=", Timestamp.fromDate(new Date(dateRange.to.setHours(23,59,59,999)))));
      }
      const salesSnapshot = await getDocs(salesQuery);
setSales(salesSnapshot.docs.map((doc) => ({ ...(doc.data() as Sale), id: doc.id })));

const employeesQuery = query(employeesCollectionRef, where("storeId", "==", selectedStore.id), orderBy("name"));
const employeesSnapshot = await getDocs(employeesQuery);
setEmployees(employeesSnapshot.docs.map((doc) => ({ ...(doc.data() as Employee), id: doc.id })));

    } catch (error) {
      toast({ title: "Erro ao buscar dados", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [salesCollectionRef, employeesCollectionRef, selectedStore, dateRange, toast]);

  React.useEffect(() => {
    if (user && selectedStore && dateRange?.from) {
      fetchData();
    } else {
      setSales([]); setEmployees([]);
    }
  }, [user, selectedStore, dateRange, fetchData]);


  React.useEffect(() => {
    if (sales.length > 0) {
      const aggregatedData: Map<string, EmployeeSalesReport> = new Map();
      
      const employeeMap = new Map(employees.map(e => [e.id, e.name]));

      sales.forEach(sale => {
        const employeeId = sale.employeeId || 'unknown';
        const employeeName = employeeMap.get(employeeId) || sale.attendantName || "Desconhecido";
        const currentEntry = aggregatedData.get(employeeId) || { employeeId, name: employeeName, salesCount: 0, totalRevenue: 0 };
        currentEntry.salesCount += 1;
        currentEntry.totalRevenue += sale.total;
        aggregatedData.set(employeeId, currentEntry);
      });
      setReportData(Array.from(aggregatedData.values()));
    } else {
        setReportData([]);
    }
  }, [sales, employees]);


  const filteredAndSortedReportData = React.useMemo(() => {
    let sortedData = [...reportData];
    if (selectedEmployeeFilter !== "all") {
        sortedData = sortedData.filter(item => item.employeeId === selectedEmployeeFilter);
    }
    if (sortConfig !== null) {
      sortedData.sort((a, b) => {
        if (a[sortConfig.key] < b[sortConfig.key]) return sortConfig.direction === 'asc' ? -1 : 1;
        if (a[sortConfig.key] > b[sortConfig.key]) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return sortedData;
  }, [reportData, selectedEmployeeFilter, sortConfig]);

  const requestSort = (key: SortableColumn) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    else if (sortConfig && sortConfig.key === key && sortConfig.direction === 'desc') {setSortConfig(null); return;}
    setSortConfig({ key, direction });
  };
  const getSortIcon = (columnName: SortableColumn) => {
    if (!sortConfig || sortConfig.key !== columnName) return <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />;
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
        title="Relatório de Vendas por Funcionário"
        description="Visualize o total de vendas realizado por cada funcionário."
         actionButton={
            <Button variant="outline" onClick={() => router.push('/relatorios')}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para Relatórios
            </Button>
        }
      />
      <Card className="mb-6 shadow-md">
        <CardHeader><CardTitle className="text-lg font-medium">Filtros e Opções</CardTitle></CardHeader>
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-end">
             <div className="flex-grow w-full md:w-auto space-y-1">
                <Label htmlFor="date-range-picker">Período:</Label>
                <DatePickerWithRange date={dateRange} onDateChange={setDateRange} />
            </div>
            <div className="flex-grow w-full md:w-auto space-y-1">
                <Label htmlFor="employeeFilter">Funcionário:</Label>
                <Select value={selectedEmployeeFilter} onValueChange={setSelectedEmployeeFilter} disabled={globalLoading}>
                    <SelectTrigger id="employeeFilter" className="w-full md:w-[250px] bg-input h-10">
                        <SelectValue placeholder="Todos os funcionários" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Todos os funcionários</SelectItem>
                        {employees.map(emp => <SelectItem key={emp.id} value={emp.id}>{emp.name}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>
        </CardContent>
      </Card>
      {globalLoading ? (
         <div className="flex justify-center items-center py-10"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>
      ) : (
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
                <TableRow>
                  <TableHead><Button variant="ghost" onClick={() => requestSort('name')} className="px-1 hover:bg-muted">Funcionário {getSortIcon('name')}</Button></TableHead>
                  <TableHead className="text-center"><Button variant="ghost" onClick={() => requestSort('salesCount')} className="px-1 hover:bg-muted">Nº de Vendas {getSortIcon('salesCount')}</Button></TableHead>
                  <TableHead className="text-right"><Button variant="ghost" onClick={() => requestSort('totalRevenue')} className="px-1 hover:bg-muted">Receita Total (R$) {getSortIcon('totalRevenue')}</Button></TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {filteredAndSortedReportData.length === 0 ? (
                    <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground py-12">Nenhum dado para exibir.</TableCell></TableRow>
                ) : (
                    filteredAndSortedReportData.map(item => (
                        <TableRow key={item.employeeId}>
                            <TableCell className="font-medium">{item.name}</TableCell>
                            <TableCell className="text-center">{item.salesCount}</TableCell>
                            <TableCell className="text-right font-semibold text-green-600 dark:text-green-400">{item.totalRevenue.toFixed(2)}</TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
          </Table>
        </CardContent>
        {filteredAndSortedReportData.length > 0 && (
             <CardFooter className="py-4 border-t"><p className="text-sm text-muted-foreground">Total de funcionários com vendas no período: {filteredAndSortedReportData.length}</p></CardFooter>
        )}
      </Card>
      )}
    </div>
  );
}
