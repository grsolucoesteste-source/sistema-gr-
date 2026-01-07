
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Loader2, Store, Eye, Filter, MoreHorizontal, FileText, Ban, AlertCircle, CheckCircle2, Clock } from "lucide-react";
import type { Sale, FiscalNoteStatus } from "@/lib/types"; 
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy, Timestamp, doc, writeBatch, increment, limit } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import { DatePickerWithRange } from "@/components/ui/date-picker-range";
import type { DateRange } from "react-day-picker";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type FiscalFilterType = 'all' | 'NFe' | 'NFCe' | 'None';

const getFiscalNoteStatusInfo = (status?: FiscalNoteStatus): { text: string; variant: "default" | "destructive" | "secondary" | "outline"; icon: React.ReactNode } | null => {
  if (!status) return null;
  switch (status) {
    case "autorizado":
      return { text: "Autorizado", variant: "default", icon: <CheckCircle2 className="h-3 w-3" /> };
    case "processando_autorizacao":
      return { text: "Processando", variant: "secondary", icon: <Clock className="h-3 w-3" /> };
    case "erro_autorizacao":
      return { text: "Rejeitado", variant: "destructive", icon: <AlertCircle className="h-3 w-3" /> };
    case "cancelado":
        return { text: "Cancelado", variant: "destructive", icon: <Ban className="h-3 w-3" /> };
    case "denegado":
        return { text: "Denegado", variant: "destructive", icon: <Ban className="h-3 w-3" /> };
    default:
      return null;
  }
};


export default function VendasPage() {
  const router = useRouter();
  const [sales, setSales] = React.useState<Sale[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();
  
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>({
    from: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    to: new Date(),
  });
  const [fiscalFilter, setFiscalFilter] = React.useState<FiscalFilterType>('all');
  
  const [saleToCancel, setSaleToCancel] = React.useState<Sale | null>(null);
  const [isCancelling, setIsCancelling] = React.useState(false);


  const salesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "sales");
  }, [user, selectedStore]);

  const fetchSales = React.useCallback(async () => {
    if (!salesCollectionRef || !selectedStore) {
      setIsLoading(false);
      setSales([]);
      return;
    }
    setIsLoading(true);
    try {
      let q = query(salesCollectionRef, where("storeId", "==", selectedStore.id), orderBy("createdAt", "desc"));

      if (dateRange?.from) {
        q = query(q, where("createdAt", ">=", Timestamp.fromDate(new Date(dateRange.from.setHours(0,0,0,0)))));
      }
      if (dateRange?.to) {
        const toDate = new Date(dateRange.to);
        q = query(q, where("createdAt", "<=", Timestamp.fromDate(new Date(toDate.setHours(23,59,59,999)))));
      }
      if (fiscalFilter !== 'all') {
        q = query(q, where("fiscalDocumentOptionSelected", "==", fiscalFilter));
      }
      
      const data = await getDocs(q);
      const fetchedSales: Sale[] = data.docs.map((doc) => {
        const saleData = doc.data();
        return {
          id: doc.id,
          ...(saleData as Omit<Sale, 'id' | 'createdAt'>),
          createdAt: (saleData.createdAt as Timestamp)?.toDate() || new Date(),
        };
      });
      setSales(fetchedSales);
      if (fetchedSales.length === 0 && dateRange?.from) {
         toast({ title: "Nenhuma Venda", description: "Nenhuma venda encontrada para os filtros selecionados.", variant: "default"});
      }
    } catch (error) {
      console.error("Error fetching sales:", error);
      toast({ title: "Erro ao buscar vendas", description: "Tente recarregar a página ou ajustar o período.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [salesCollectionRef, selectedStore, toast, dateRange, fiscalFilter]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchSales();
    } else {
      setIsLoading(false);
      setSales([]);
    }
  }, [user, selectedStore, dateRange, fiscalFilter, fetchSales]);

  const handleConfirmCancel = async () => {
    if (!saleToCancel) return;
    if (!db) {
      toast({ title: "Erro de Conexão", variant: "destructive"});
      return;
    }

    setIsCancelling(true);
    try {
        const batch = writeBatch(db);

        // 1. Update Sale status
        const saleRef = doc(db, "sales", saleToCancel.id);
        batch.update(saleRef, { status: "Canceled" });

        // 2. Revert stock for each item
        for (const item of saleToCancel.items) {
            if (item.productId !== 'SERVICE_ITEM') { // Don't try to revert stock for service items
                const productRef = doc(db, "products", item.productId);
                batch.update(productRef, { stock: increment(item.quantity) });
            }
        }

        // 3. Find fiscal note and update its status if it exists and is not already canceled.
        const fiscalNotesRef = collection(db, "fiscalNotes");
        const q = query(fiscalNotesRef, where("saleId", "==", saleToCancel.id), limit(1));
        const fiscalNotesSnapshot = await getDocs(q);

        if (!fiscalNotesSnapshot.empty) {
            const fiscalNoteDoc = fiscalNotesSnapshot.docs[0];
            if (fiscalNoteDoc.data().status !== 'cancelado') {
                // Here you should ideally call the `cancelNFe` flow if the note is 'autorizado'.
                // For now, we'll just mark it internally, but a full solution requires API call.
                // This part of the logic is complex as it depends on API call.
                // For simplicity now we just update our internal record. A real scenario
                // would require a warning if trying to cancel an 'Active' sale with an 'autorizado' note
                // without using the proper API cancellation flow.
                 toast({ title: "Atenção", description: "Esta venda possui uma nota fiscal associada. Cancele a nota fiscal primeiro na tela de 'Notas Fiscais' para manter a consistência com a SEFAZ.", variant: "destructive", duration: 8000 });
            }
        }

        await batch.commit();

        toast({ title: "Venda Cancelada", description: "O estoque dos produtos foi revertido.", className: "bg-emerald-600 text-white" });
        fetchSales(); // Refresh the sales list
    } catch (error) {
        console.error("Error cancelling sale:", error);
        toast({ title: "Erro ao Cancelar", description: "Não foi possível cancelar a venda.", variant: "destructive"});
    } finally {
        setIsCancelling(false);
        setSaleToCancel(null);
    }
  };

  const getStatusBadgeVariant = (status?: 'Active' | 'Canceled') => {
    switch (status) {
      case 'Active':
        return 'default';
      case 'Canceled':
        return 'destructive';
      default:
        return 'outline';
    }
  };
  
  const getFiscalDocInfo = (option: Sale['fiscalDocumentOptionSelected']) => {
    switch (option) {
        case 'NFe': return { text: 'NF-e', variant: 'secondary' as const };
        case 'NFCe': return { text: 'NFC-e', variant: 'secondary' as const };
        case 'None':
        default: return { text: 'Pedido', variant: 'outline' as const };
    }
  }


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
        title="Histórico de Vendas"
        description={selectedStore ? `Visualize as vendas realizadas na loja: ${selectedStore.name}` : "Visualize as vendas realizadas."}
      />

      <Card className="mb-6 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-medium flex items-center gap-2">
            <Filter className="h-5 w-5 text-primary"/>
            Filtros
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-end">
            <div className="w-full md:w-auto">
                <label className="text-sm font-medium">Período</label>
                <DatePickerWithRange date={dateRange} onDateChange={setDateRange} />
            </div>
            <div className="w-full md:w-auto">
                <label className="text-sm font-medium">Tipo de Documento</label>
                 <Select 
                    value={fiscalFilter} 
                    onValueChange={(value: FiscalFilterType) => setFiscalFilter(value)}
                    disabled={!selectedStore || globalLoading}
                >
                  <SelectTrigger className="w-full md:w-[180px] bg-card mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover">
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="NFe">NF-e</SelectItem>
                    <SelectItem value="NFCe">NFC-e</SelectItem>
                    <SelectItem value="None">Pedido (Sem Nota)</SelectItem>
                  </SelectContent>
                </Select>
            </div>
        </CardContent>
      </Card>

      {!selectedStore ? (
        <div className="text-center text-muted-foreground py-12">
          <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
          <p>Por favor, selecione uma loja para visualizar o histórico de vendas.</p>
          <Button onClick={() => router.push('/selecionar-loja')} className="mt-6">
            Selecionar Loja
          </Button>
        </div>
      ) : globalLoading ? (
         <div className="flex justify-center items-center py-10">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
         </div>
      ) : (
        <Card className="shadow-xl">
            <CardContent className="p-0">
            <Table>
                <TableHeader>
                <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Documento</TableHead>
                    <TableHead>Status Fiscal</TableHead>
                    <TableHead>Pgto.</TableHead>
                    <TableHead>Status Venda</TableHead>
                    <TableHead className="text-right">Total (R$)</TableHead>
                    <TableHead className="text-center">Ações</TableHead>
                </TableRow>
                </TableHeader>
                <TableBody>
                {sales.length === 0 ? (
                    <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                        {dateRange?.from ? "Nenhuma venda encontrada para os filtros selecionados." : "Nenhuma venda registrada ainda."}
                    </TableCell>
                    </TableRow>
                ) : (
                    sales.map((sale) => {
                      const docInfo = getFiscalDocInfo(sale.fiscalDocumentOptionSelected);
                      const fiscalStatusInfo = getFiscalNoteStatusInfo(sale.fiscalNoteStatus);
                      return (
                        <TableRow key={sale.id} className={sale.status === 'Canceled' ? 'bg-muted/50 text-muted-foreground' : ''}>
                            <TableCell>{format(new Date(sale.createdAt), "dd/MM/yy HH:mm", { locale: ptBR })}</TableCell>
                            <TableCell className="max-w-[150px] truncate" title={sale.customerName || "Consumidor Final"}>
                                {sale.customerName || "Consumidor Final"}
                            </TableCell>
                            <TableCell>
                                <Badge variant={docInfo.variant}>{docInfo.text}</Badge>
                            </TableCell>
                             <TableCell>
                                {fiscalStatusInfo ? (
                                    <Badge variant={fiscalStatusInfo.variant} className="flex items-center w-fit gap-1 text-xs">
                                        {fiscalStatusInfo.icon} {fiscalStatusInfo.text}
                                    </Badge>
                                ) : (
                                    <span className="text-xs text-muted-foreground">-</span>
                                )}
                            </TableCell>
                            <TableCell>{sale.paymentMethod}</TableCell>
                            <TableCell>
                                <Badge variant={getStatusBadgeVariant(sale.status)}>{sale.status || 'Active'}</Badge>
                            </TableCell>
                            <TableCell className="text-right font-semibold text-primary">{sale.total.toFixed(2)}</TableCell>
                            <TableCell className="text-center">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" className="h-8 w-8 p-0" disabled={isCancelling}>
                                            <span className="sr-only">Abrir menu</span>
                                            <MoreHorizontal className="h-4 w-4" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="bg-popover">
                                        <DropdownMenuLabel>Ações</DropdownMenuLabel>
                                        <DropdownMenuItem onClick={() => router.push(`/comprovante/${sale.id}`)}>
                                            <Eye className="mr-2 h-4 w-4"/> Ver Comprovante
                                        </DropdownMenuItem>
                                        <DropdownMenuItem 
                                            onClick={() => router.push('/notas-fiscais')}
                                            disabled={sale.status === 'Canceled'}
                                        >
                                            <FileText className="mr-2 h-4 w-4"/> Gerenciar Nota Fiscal
                                        </DropdownMenuItem>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem 
                                            className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                                            onClick={() => setSaleToCancel(sale)}
                                            disabled={sale.status === 'Canceled' || isCancelling}
                                        >
                                            <Ban className="mr-2 h-4 w-4"/> Cancelar Venda
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </TableCell>
                        </TableRow>
                      );
                    })
                )}
                </TableBody>
            </Table>
            </CardContent>
            {sales.length > 0 && (
                 <CardFooter className="py-4 border-t">
                    <p className="text-sm text-muted-foreground">Total de vendas exibidas: {sales.length}</p>
                </CardFooter>
            )}
        </Card>
      )}

      <AlertDialog open={!!saleToCancel} onOpenChange={(open) => !open && setSaleToCancel(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Cancelamento</AlertDialogTitle>
            <AlertDialogDescription>
                Tem certeza que deseja cancelar esta venda? Esta ação não pode ser desfeita.
                <br/><br/>
                O estoque dos produtos desta venda será revertido (devolvido).
                 <br/><br/>
                <span className="font-semibold text-destructive">Atenção:</span> Se uma nota fiscal já foi autorizada para esta venda, ela deve ser cancelada separadamente na tela de "Notas Fiscais".
            </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
            <AlertDialogCancel disabled={isCancelling}>Voltar</AlertDialogCancel>
            <AlertDialogAction 
                onClick={handleConfirmCancel}
                disabled={isCancelling}
                className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
            >
                {isCancelling ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                Sim, Cancelar Venda
            </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}
