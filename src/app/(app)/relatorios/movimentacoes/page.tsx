
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { FileText, FileSpreadsheet, Filter, Loader2, Store, ArrowLeft } from "lucide-react";
import type { Sale } from "@/lib/types"; 
import { PageHeader } from "@/components/shared/page-header";
import { DatePickerWithRange } from "@/components/ui/date-picker-range";
import { Card, CardContent } from "@/components/ui/card";
import type { DateRange } from "react-day-picker";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy, Timestamp } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";

interface DisplayTransaction {
  id: string;
  displayDate: string;
  type: string; 
  description: string;
  amount: number;
  employeeName?: string;
}

export default function MovimentacoesPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [transactions, setTransactions] = React.useState<DisplayTransaction[]>([]);
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>(undefined);
  const [isLoading, setIsLoading] = React.useState(true);
  const { user, loading: authLoading } = useAuth();
  const { selectedStore, loadingStores } = useStore();
  

  const salesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "sales"); 
  }, [user, selectedStore]);

  const fetchTransactions = React.useCallback(async () => {
    if (!salesCollectionRef || !selectedStore) {
      setIsLoading(false);
      setTransactions([]);
      return;
    }
    setIsLoading(true);
    try {
      let q = query(salesCollectionRef, where("storeId", "==", selectedStore.id), orderBy("createdAt", "desc"));

      if (dateRange?.from) {
        q = query(q, where("createdAt", ">=", Timestamp.fromDate(new Date(dateRange.from.setHours(0,0,0,0)))));
      }
      if (dateRange?.to) {
        q = query(q, where("createdAt", "<=", Timestamp.fromDate(new Date(dateRange.to.setHours(23,59,59,999)))));
      }
      
      const data = await getDocs(q);
      const fetchedTransactions: DisplayTransaction[] = data.docs.map((doc) => {
        const saleData = doc.data() as Sale;
        return {
          id: doc.id,
          displayDate: (saleData.createdAt as Timestamp)?.toDate().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }) || 'N/A',
          type: "Venda", 
          description: `Venda PDV #${doc.id.substring(0,6)} - ${saleData.items?.length || 0} item(s)${saleData.customerName ? ` - Cliente: ${saleData.customerName}`: ''}${saleData.attendantName && saleData.attendantName !== "Atendente Padrão" ? ` - Func.: ${saleData.attendantName}`: ''}`,
          amount: saleData.total || 0,
          employeeName: saleData.attendantName,
        };
      });
      setTransactions(fetchedTransactions);
    } catch (error) {
      console.error("Error fetching transactions:", error);
      toast({ title: "Erro ao buscar transações", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [salesCollectionRef, selectedStore, dateRange, toast]);
  

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchTransactions();
    } else {
      setIsLoading(false);
      setTransactions([]);
    }
  }, [user, selectedStore, dateRange, fetchTransactions]); 
  
  const globalLoading = isLoading || loadingStores;

  if (globalLoading && !selectedStore && !authLoading) {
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
        title="Relatório de Movimentações Financeiras"
        description={selectedStore ? `Vendas e outras movimentações da loja: ${selectedStore.name}` : "Visualize as movimentações."}
        actionButton={
            <Button variant="outline" onClick={() => router.push('/relatorios')}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para Relatórios
            </Button>
        }
      />

      <Card className="shadow-xl mb-6">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4 items-center">
            <div className="flex items-center gap-2">
              <Filter className="h-5 w-5 text-muted-foreground" />
              <Label htmlFor="date-range">Período:</Label>
            </div>
            <DatePickerWithRange date={dateRange} onDateChange={setDateRange} />
            <div className="md:ml-auto flex gap-2">
              <Button variant="outline" disabled={transactions.length === 0 || !selectedStore || globalLoading}>
                <FileText className="mr-2 h-4 w-4" /> Exportar PDF
              </Button>
              <Button variant="outline" disabled={transactions.length === 0 || !selectedStore || globalLoading}>
                <FileSpreadsheet className="mr-2 h-4 w-4" /> Exportar Excel
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      
      {!selectedStore ? (
         <div className="text-center text-muted-foreground py-12">
          <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
          <p>Por favor, selecione uma loja para visualizar os relatórios.</p>
          <Button onClick={() => router.push('/selecionar-loja')} className="mt-6">
            Selecionar Loja
          </Button>
        </div>
      ) : (
        <Card className="shadow-xl">
            <CardContent className="p-0">
            <Table>
                <TableHeader>
                <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                </TableRow>
                </TableHeader>
                <TableBody>
                {globalLoading && selectedStore ? (
                    <TableRow>
                        <TableCell colSpan={4} className="text-center py-8">
                            <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
                        </TableCell>
                    </TableRow>
                ) : transactions.length > 0 ? (
                    transactions.map((transaction) => (
                    <TableRow key={transaction.id}>
                        <TableCell>{transaction.displayDate}</TableCell>
                        <TableCell>{transaction.type}</TableCell>
                        <TableCell className="font-medium max-w-xs truncate" title={transaction.description}>{transaction.description}</TableCell>
                        <TableCell className={`text-right ${transaction.amount >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                        R$ {transaction.amount.toFixed(2)}
                        </TableCell>
                    </TableRow>
                    ))
                ) : (
                    <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                        Nenhuma transação encontrada para o período e loja selecionados.
                    </TableCell>
                    </TableRow>
                )}
                </TableBody>
            </Table>
            </CardContent>
        </Card>
      )}
    </div>
  );
}
