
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Store, Eye, HandCoins, User, Calendar, AlertTriangle } from "lucide-react";
import type { Sale, SalePaymentStatus, Customer as CustomerType } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy, Timestamp, doc, writeBatch, increment, getDoc } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import { format, isBefore, startOfToday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";

const formatCurrencyForInput = (value: number | undefined): string => {
  if (value === undefined || value === null || isNaN(value)) {
    return '';
  }
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};


export default function ContasAReceberPage() {
  const router = useRouter();
  const [receivables, setReceivables] = React.useState<Sale[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();

  const [paymentModalOpen, setPaymentModalOpen] = React.useState(false);
  const [selectedReceivable, setSelectedReceivable] = React.useState<Sale | null>(null);
  const [paymentAmount, setPaymentAmount] = React.useState<number | undefined>();
  const [isSubmittingPayment, setIsSubmittingPayment] = React.useState(false);
  const [wppLoadingId, setWppLoadingId] = React.useState<string | null>(null);


  const salesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "sales");
  }, [user, selectedStore]);

  const fetchReceivables = React.useCallback(async () => {
    if (!salesCollectionRef || !selectedStore) {
      setIsLoading(false);
      setReceivables([]);
      return;
    }
    setIsLoading(true);
    try {
      const q = query(salesCollectionRef, where("storeId", "==", selectedStore.id), where("paymentStatus", "==", "Pendente"), orderBy("dueDate", "asc"));
      
      const data = await getDocs(q);
      const fetchedSales: Sale[] = data.docs.map((doc) => {
        const saleData = doc.data();
        return {
          id: doc.id,
          ...(saleData as Omit<Sale, 'id' | 'createdAt' | 'dueDate'>),
          createdAt: (saleData.createdAt as Timestamp)?.toDate() || new Date(),
          dueDate: (saleData.dueDate as Timestamp)?.toDate() || null,
        };
      });
      setReceivables(fetchedSales);
    } catch (error) {
      console.error("Error fetching receivables:", error);
      toast({ title: "Erro ao buscar contas a receber", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [salesCollectionRef, selectedStore, toast]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchReceivables();
    } else {
      setIsLoading(false);
      setReceivables([]);
    }
  }, [user, selectedStore, fetchReceivables]);

  const handleOpenPaymentModal = (sale: Sale) => {
    setSelectedReceivable(sale);
    const amountDue = (sale.total || 0) - (sale.amountPaid || 0);
    setPaymentAmount(amountDue); // Pre-fill with remaining amount
    setPaymentModalOpen(true);
  };
  
  const handleRegisterPayment = async () => {
    if (!selectedReceivable || paymentAmount === undefined || paymentAmount <= 0) {
      toast({ title: "Valor Inválido", description: "Insira um valor de pagamento válido.", variant: "destructive"});
      return;
    }
    
    setIsSubmittingPayment(true);
    try {
        const batch = writeBatch(db);
        const saleRef = doc(db, "sales", selectedReceivable.id);

        const currentAmountPaid = selectedReceivable.amountPaid || 0;
        const newAmountPaid = currentAmountPaid + paymentAmount;
        const isFullyPaid = newAmountPaid >= (selectedReceivable.total || 0);
        
        const updateData: Partial<Sale> = {
            amountPaid: newAmountPaid,
            paymentStatus: isFullyPaid ? 'Pago' : 'Pendente',
        };

        batch.update(saleRef, updateData);
        await batch.commit();

        toast({ title: "Pagamento Registrado!", className: "bg-emerald-600 text-white"});
        fetchReceivables();
        setPaymentModalOpen(false);
    } catch (error) {
        console.error("Error registering payment:", error);
        toast({ title: "Erro ao Registrar Pagamento", variant: "destructive" });
    } finally {
        setIsSubmittingPayment(false);
    }
  };

  const handleSendWpp = async (sale: Sale) => {
    if (!sale.customerId || sale.customerId === 'consumidor_final') {
        toast({ title: "Cliente não identificado", description: "Não é possível enviar mensagem para 'Consumidor Final'.", variant: "destructive" });
        return;
    }
    setWppLoadingId(sale.id);
    try {
        const customerDoc = await getDoc(doc(db, "customers", sale.customerId));
        if (!customerDoc.exists() || !customerDoc.data().phone) {
            toast({ title: "Telefone não encontrado", description: "O cliente selecionado não possui um número de telefone cadastrado.", variant: "destructive" });
            return;
        }
        
        const customerData = customerDoc.data() as CustomerType;
        const phone = customerData.phone!.replace(/\D/g, "");
        const internationalPhone = phone.startsWith('55') ? phone : `55${phone}`;
        
        const amountDue = (sale.total || 0) - (sale.amountPaid || 0);
        const dueDateFormatted = sale.dueDate ? format(new Date(sale.dueDate), "dd/MM/yyyy", { locale: ptBR }) : 'N/A';

        const message = `Olá ${customerData.name}, este é um lembrete amigável sobre sua conta conosco, com vencimento em ${dueDateFormatted}, no valor de R$ ${amountDue.toFixed(2)}. Agradecemos a sua atenção!`;
        const encodedMessage = encodeURIComponent(message);
        
        const url = `https://wa.me/${internationalPhone}?text=${encodedMessage}`;
        window.open(url, "_blank");

    } catch (error) {
        console.error("Error sending WhatsApp message:", error);
        toast({ title: "Erro ao enviar mensagem", description: "Não foi possível buscar os dados do cliente.", variant: "destructive"});
    } finally {
        setWppLoadingId(null);
    }
  };


  const getStatusInfo = (sale: Sale): { text: SalePaymentStatus, variant: "default" | "destructive" | "outline", icon?: React.ReactNode } => {
    if (sale.paymentStatus === 'Pago') {
      return { text: 'Pago', variant: 'default' };
    }
    if (sale.dueDate && isBefore(new Date(sale.dueDate), startOfToday())) {
      return { text: 'Atrasado', variant: 'destructive', icon: <AlertTriangle className="mr-1.5 h-3 w-3" /> };
    }
    return { text: 'Pendente', variant: 'outline' };
  };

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
        title="Contas a Receber"
        description="Gerencie as vendas a prazo e registre os pagamentos recebidos."
      />
      {!selectedStore ? (
        <div className="text-center text-muted-foreground py-12">
          <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
          <p>Por favor, selecione uma loja para visualizar as contas a receber.</p>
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
                  <TableHead>Cliente</TableHead>
                  <TableHead>Data Venda</TableHead>
                  <TableHead>Vencimento</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Pago</TableHead>
                  <TableHead className="text-right">Devido</TableHead>
                  <TableHead className="text-center">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {receivables.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                      Nenhuma conta a receber pendente.
                    </TableCell>
                  </TableRow>
                ) : (
                  receivables.map((sale) => {
                    const statusInfo = getStatusInfo(sale);
                    const amountDue = (sale.total || 0) - (sale.amountPaid || 0);
                    return (
                        <TableRow key={sale.id}>
                            <TableCell className="font-medium">{sale.customerName || "Consumidor Final"}</TableCell>
                            <TableCell>{format(new Date(sale.createdAt), "dd/MM/yyyy", { locale: ptBR })}</TableCell>
                            <TableCell>{sale.dueDate ? format(new Date(sale.dueDate), "dd/MM/yyyy", { locale: ptBR }) : 'N/A'}</TableCell>
                            <TableCell>
                                <Badge variant={statusInfo.variant} className="flex items-center w-fit">
                                  {statusInfo.icon} {statusInfo.text}
                                </Badge>
                            </TableCell>
                            <TableCell className="text-right">R$ {(sale.total || 0).toFixed(2)}</TableCell>
                            <TableCell className="text-right">R$ {(sale.amountPaid || 0).toFixed(2)}</TableCell>
                            <TableCell className="text-right font-semibold text-primary">R$ {amountDue.toFixed(2)}</TableCell>
                            <TableCell className="text-center space-x-2">
                                <Button size="sm" onClick={() => handleOpenPaymentModal(sale)} disabled={isSubmittingPayment}>Receber</Button>
                                <Button variant="outline" size="sm" onClick={() => router.push(`/comprovante/${sale.id}`)}><Eye className="h-4 w-4"/></Button>
                                <Button variant="outline" size="icon" onClick={() => handleSendWpp(sale)} disabled={wppLoadingId === sale.id || !sale.customerId || sale.customerId === 'consumidor_final'} title="Enviar lembrete no WhatsApp">
                                    {wppLoadingId === sale.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <WhatsAppIcon className="text-green-500"/>}
                                </Button>
                            </TableCell>
                        </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
          {receivables.length > 0 && (
             <CardFooter className="py-4 border-t">
                <p className="text-sm text-muted-foreground">Total de contas pendentes: {receivables.length}</p>
             </CardFooter>
          )}
        </Card>
      )}

      {/* Payment Modal */}
      <Dialog open={paymentModalOpen} onOpenChange={setPaymentModalOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Registrar Pagamento</DialogTitle>
                <DialogDescription>
                    Registre o pagamento para a venda de <span className="font-semibold">{selectedReceivable?.customerName}</span>.
                </DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-4">
                <div className="flex justify-between p-3 bg-muted rounded-md">
                    <span>Valor Devido:</span>
                    <span className="font-bold text-primary">R$ {((selectedReceivable?.total || 0) - (selectedReceivable?.amountPaid || 0)).toFixed(2)}</span>
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="paymentAmount">Valor a Pagar (R$)*</Label>
                    <Input
                        id="paymentAmount"
                        type="text"
                        value={formatCurrencyForInput(paymentAmount)}
                        onChange={(e) => {
                            const value = e.target.value.replace(/\D/g, '');
                            setPaymentAmount(value === '' ? undefined : parseFloat(value) / 100);
                        }}
                        className="bg-input text-lg text-right"
                        disabled={isSubmittingPayment}
                    />
                </div>
            </div>
            <DialogFooter>
                <DialogClose asChild>
                    <Button variant="outline" disabled={isSubmittingPayment}>Cancelar</Button>
                </DialogClose>
                <Button onClick={handleRegisterPayment} disabled={isSubmittingPayment || !paymentAmount || paymentAmount <= 0}>
                    {isSubmittingPayment && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Confirmar Pagamento
                </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
