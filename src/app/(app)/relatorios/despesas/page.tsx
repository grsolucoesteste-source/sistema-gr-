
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
import { TrendingDown, ArrowLeft, Loader2, Store, FileText, FileSpreadsheet, Filter } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy, Timestamp } from "firebase/firestore";
import type { Expense } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { DatePickerWithRange } from "@/components/ui/date-picker-range";
import type { DateRange } from "react-day-picker";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function DespesasReportPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();
  const { toast } = useToast();

  const [expenses, setExpenses] = React.useState<Expense[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>({
    from: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    to: new Date(),
  });

  const expensesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "expenses");
  }, [user, selectedStore]);

  const fetchExpenses = React.useCallback(async () => {
    if (!expensesCollectionRef || !selectedStore || !dateRange?.from) {
      setIsLoading(false);
      setExpenses([]);
      return;
    }
    setIsLoading(true);
    try {
      let q = query(
        expensesCollectionRef,
        where("storeId", "==", selectedStore.id),
        where("expenseDate", ">=", format(dateRange.from, "yyyy-MM-dd")),
        orderBy("expenseDate", "desc")
      );
      if (dateRange.to) {
        q = query(q, where("expenseDate", "<=", format(dateRange.to, "yyyy-MM-dd")));
      }
      const data = await getDocs(q);
      const fetchedExpenses: Expense[] = data.docs.map((doc) => {
        const docData = doc.data();
        return {
          id: doc.id,
          ...(docData as Omit<Expense, 'id' | 'createdAt' | 'expenseDate'>),
          expenseDate: docData.expenseDate,
          createdAt: (docData.createdAt as Timestamp)?.toDate() || new Date(),
        };
      });
      setExpenses(fetchedExpenses);
    } catch (error) {
      console.error("Error fetching expenses for report:", error);
      toast({ title: "Erro ao buscar despesas", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [expensesCollectionRef, selectedStore, dateRange, toast]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchExpenses();
    } else {
      setIsLoading(false);
      setExpenses([]);
    }
  }, [user, selectedStore, dateRange, fetchExpenses]);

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
        title="Relatório de Despesas Lançadas"
        description="Visualize todas as despesas registradas pela sua loja."
        actionButton={
          <Button variant="outline" onClick={() => router.push('/relatorios')}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para Relatórios
          </Button>
        }
      />
      <Card className="mb-6 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-medium flex items-center gap-2">
            <Filter className="h-5 w-5 text-primary" /> Filtro por Período
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-end">
          <DatePickerWithRange date={dateRange} onDateChange={setDateRange} />
          <div className="md:ml-auto flex gap-2">
            <Button variant="outline" disabled={globalLoading || expenses.length === 0}>
                <FileText className="mr-2 h-4 w-4" /> Exportar PDF
            </Button>
            <Button variant="outline" disabled={globalLoading || expenses.length === 0}>
                <FileSpreadsheet className="mr-2 h-4 w-4" /> Exportar Excel
            </Button>
          </div>
        </CardContent>
      </Card>
      {!selectedStore ? (
        <div className="text-center text-muted-foreground py-12">
          <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
          <Button onClick={() => router.push('/selecionar-loja')} className="mt-6">
            Selecionar Loja
          </Button>
        </div>
      ) : globalLoading ? (
        <div className="flex justify-center items-center py-10"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>
      ) : (
        <Card className="shadow-xl">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Forma Pgto.</TableHead>
                  <TableHead className="text-right">Valor (R$)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-12">
                      Nenhuma despesa encontrada para o período selecionado.
                    </TableCell>
                  </TableRow>
                ) : (
                  expenses.map((expense) => (
                    <TableRow key={expense.id}>
                      <TableCell>{format(parseISO(expense.expenseDate), 'dd/MM/yyyy', { locale: ptBR })}</TableCell>
                      <TableCell className="font-medium max-w-xs truncate" title={expense.description}>{expense.description}</TableCell>
                      <TableCell>{expense.category}</TableCell>
                      <TableCell>{expense.paymentMethod}</TableCell>
                      <TableCell className="text-right text-red-600 dark:text-red-400">
                        - {Number(expense.amount).toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
          {expenses.length > 0 && (
            <CardFooter className="py-4 border-t">
              <p className="text-sm text-muted-foreground">Total de despesas exibidas: {expenses.length}</p>
            </CardFooter>
          )}
        </Card>
      )}
    </div>
  );
}
