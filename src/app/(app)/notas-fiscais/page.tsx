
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Store as StoreIcon, Eye, Filter, FileText, CheckCircle2, AlertCircle, XCircle, Clock, Download, Repeat, MoreHorizontal, ShieldOff, FileSpreadsheet, PlusCircle, Pencil } from "lucide-react";
import type { FiscalNote, FiscalNoteStatus, Sale, NFeData, Customer, CompanySettings, NFeEmitente } from "@/lib/types";
import { BRAZILIAN_STATES } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy, Timestamp, doc, getDoc, limit } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { DatePickerWithRange } from "@/components/ui/date-picker-range";
import type { DateRange } from "react-day-picker";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { emitNFe, cancelNFe, inutilizarNumeracaoNFe, type EmitNFeInput, type CancelNFeInput, type InutilizarNFeInput } from "@/ai/flows/emit-nfe-flow";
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
} from "@/components/ui/alert-dialog";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

const ALL_STATUSES: FiscalNoteStatus[] = ["Rascunho", "autorizado", "processando_autorizacao", "erro_autorizacao", "cancelado", "denegado"];

const getStatusInfo = (status: FiscalNoteStatus): { text: string; variant: "default" | "destructive" | "secondary" | "outline"; icon: React.ReactNode } => {
  switch (status) {
    case "autorizado":
      return { text: "Autorizado", variant: "default", icon: <CheckCircle2 className="h-3.5 w-3.5" /> };
    case "processando_autorizacao":
      return { text: "Processando", variant: "secondary", icon: <Clock className="h-3.5 w-3.5" /> };
    case "erro_autorizacao":
      return { text: "Rejeitado", variant: "destructive", icon: <AlertCircle className="h-3.5 w-3.5" /> };
    case "cancelado":
        return { text: "Cancelado", variant: "destructive", icon: <XCircle className="h-3.5 w-3.5" /> };
    case "denegado":
        return { text: "Denegado", variant: "destructive", icon: <XCircle className="h-3.5 w-3.5" /> };
    case "Rascunho":
        return { text: "Rascunho", variant: "outline", icon: <Pencil className="h-3.5 w-3.5" /> };
    default:
      return { text: status, variant: "outline", icon: <FileText className="h-3.5 w-3.5" /> };
  }
};


export default function NotasFiscaisPage() {
  const router = useRouter();
  const [fiscalNotes, setFiscalNotes] = React.useState<FiscalNote[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isResubmittingId, setIsResubmittingId] = React.useState<string | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>({
    from: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    to: new Date(),
  });
  const [statusFilter, setStatusFilter] = React.useState<FiscalNoteStatus | "all">("all");
  
  const [noteToCancel, setNoteToCancel] = React.useState<FiscalNote | null>(null);
  const [justificativa, setJustificativa] = React.useState("");
  const [isCancelling, setIsCancelling] = React.useState(false);

  // State for Inutilizar Modal
  const [isVoidModalOpen, setIsVoidModalOpen] = React.useState(false);
  const [voidFormData, setVoidFormData] = React.useState<Partial<InutilizarNFeInput>>({});
  const [isVoiding, setIsVoiding] = React.useState(false);

  const fiscalNotesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore || !db) return null;
    return collection(db, "fiscalNotes");
  }, [user, selectedStore]);


  const fetchData = React.useCallback(async () => {
    if (!fiscalNotesCollectionRef || !selectedStore) {
      setIsLoading(false);
      setFiscalNotes([]);
      return;
    }
    setIsLoading(true);
    try {
      let q = query(
        fiscalNotesCollectionRef,
        where("storeId", "==", selectedStore.id),
        orderBy("issueDate", "desc")
      );

      if (dateRange?.from) {
        q = query(q, where("issueDate", ">=", Timestamp.fromDate(dateRange.from)));
      }
      if (dateRange?.to) {
        const toDate = new Date(dateRange.to);
        toDate.setHours(23, 59, 59, 999);
        q = query(q, where("issueDate", "<=", Timestamp.fromDate(toDate)));
      }

      if (statusFilter !== 'all') {
        q = query(q, where("status", "==", statusFilter));
      }

      const data = await getDocs(q);
      const fetchedNotes: FiscalNote[] = data.docs.map((docSnapshot) => {
        const noteData = docSnapshot.data();
        return {
          id: docSnapshot.id,
          ...(noteData as Omit<FiscalNote, 'id' | 'issueDate' | 'lastUpdatedAt'>),
          issueDate: (noteData.issueDate as Timestamp)?.toDate() || new Date(),
          lastUpdatedAt: (noteData.lastUpdatedAt as Timestamp)?.toDate() || new Date(),
        };
      });
      setFiscalNotes(fetchedNotes);

    } catch (error) {
      console.error("Error fetching fiscal notes:", error);
      toast({ title: "Erro ao buscar notas fiscais", description: "Tente recarregar a página ou ajustar o período.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [fiscalNotesCollectionRef, selectedStore, toast, dateRange, statusFilter]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchData();
    } else {
      setIsLoading(false);
      setFiscalNotes([]);
    }
  }, [user, selectedStore, dateRange, fetchData, statusFilter]);
  
  const handleResubmit = async (note: FiscalNote) => {
    if (!db || !selectedStore) return;

    setIsResubmittingId(note.id!);

    try {
      let nfeDataToSubmit: EmitNFeInput;

      if (note.saleId) { // It's from a sale
          const saleDocRef = doc(db, 'sales', note.saleId);
          const saleSnap = await getDoc(saleDocRef);
          if (!saleSnap.exists()) throw new Error("Venda original não encontrada para reenvio.");
          const saleData = { id: saleSnap.id, ...saleSnap.data() } as Sale;

          const settingsDocRef = doc(db, "companySettings", selectedStore.id);
          const customerDocRef = saleData.customerId ? doc(db, "customers", saleData.customerId) : null;
          
          const [settingsSnap, customerSnap] = await Promise.all([
            getDoc(settingsDocRef),
            customerDocRef ? getDoc(customerDocRef) : Promise.resolve(null)
          ]);
          
          if (!settingsSnap.exists()) throw new Error("Configurações da empresa não encontradas.");
          const companySettings = settingsSnap.data() as CompanySettings;

          let customerData: Customer | null = null;
          if (customerSnap?.exists()) {
              customerData = { id: customerSnap.id, ...customerSnap.data() } as Customer;
          } else if (saleData.customerId && saleData.customerId !== 'consumidor_final') {
              throw new Error("Cliente da venda não encontrado para reenvio.");
          }
          
          nfeDataToSubmit = {
            naturezaOperacao: 'Venda de mercadoria',
            finalidadeEmissao: saleData.finalidadeNFe || '1 - NF-e normal',
            dataEmissao: format(new Date(), 'yyyy-MM-dd'),
            emitente: companySettings,
            destinatario: {
                nomeRazaoSocial: customerData?.name || saleData.customerName || "Consumidor Final",
                cpfCnpj: customerData?.cnpj ?? customerData?.cpf ?? "",
                logradouro: customerData?.address?.street,
                numero: customerData?.address?.number,
                bairro: customerData?.address?.neighborhood,
                nomeMunicipio: customerData?.address?.city,
                uf: customerData?.address?.state as any,
                cep: customerData?.address?.zipCode,
                email: customerData?.email,
                telefone: customerData?.phone,
            },
            itens: saleData.items.map(item => ({
                id: item.productId,
                codigoProduto: item.productId,
                descricao: item.name,
                ncm: "00000000",
                cfop: "5102",
                unidadeComercial: "UN",
                quantidadeComercial: item.quantity,
                valorUnitarioComercial: item.price,
                valorTotalBruto: item.itemTotal,
            })),
            cobranca: { formaPagamento: saleData.paymentMethod, valorPagamento: saleData.total },
            transporte: { modalidadeFrete: '9' },
            informacoesAdicionais: { infCpl: saleData.saleNotes },
            focusNfeToken: companySettings.focusNfeToken,
            storeId: selectedStore.id,
            ref: note.id!,
          };
      } else if (note.requestPayload) { // It's a manual or draft note
          nfeDataToSubmit = JSON.parse(note.requestPayload) as NFeData;
          nfeDataToSubmit.ref = note.id!; // Ensure ref is the note ID
      } else {
        throw new Error("Não foi possível encontrar os dados originais da nota para reenviar.");
      }

      const result = await emitNFe(nfeDataToSubmit);

      if (result.success) {
        toast({ title: "Nota Reenviada com Sucesso!", description: result.message, className: "bg-emerald-600 text-white" });
      } else {
        toast({ title: "Falha no Reenvio", description: result.message, variant: "destructive" });
      }

      await fetchData();

    } catch (error) {
       console.error("Error resubmitting fiscal note:", error);
       const errorMessage = error instanceof Error ? error.message : "Ocorreu um erro desconhecido.";
       toast({ title: "Erro Crítico ao Reenviar", description: errorMessage, variant: "destructive" });
    } finally {
        setIsResubmittingId(null);
    }
  };
  
  const handleConfirmCancel = async () => {
    if (!noteToCancel || !noteToCancel.accessKey || !db || !selectedStore) return;
    setIsCancelling(true);
    try {
        const settingsDoc = await getDoc(doc(db, "companySettings", selectedStore.id));
        if (!settingsDoc.exists() || !settingsDoc.data().focusNfeToken) {
            throw new Error("Token da API Focus NFe não configurado nas Configurações da Empresa.");
        }
        const focusNfeToken = settingsDoc.data().focusNfeToken;

        const input: CancelNFeInput = {
            nfeKey: noteToCancel.accessKey,
            justificativa: justificativa,
            focusNfeToken: focusNfeToken,
            noteId: noteToCancel.id!,
            saleId: noteToCancel.saleId,
        };
        const result = await cancelNFe(input);
        if (result.success) {
            toast({ title: "Nota Cancelada!", description: result.message, className: "bg-emerald-600 text-white" });
            fetchData();
        } else {
            toast({ title: "Falha ao Cancelar", description: result.message, variant: "destructive" });
        }
    } catch(error) {
        const errorMessage = error instanceof Error ? error.message : "Ocorreu um erro desconhecido.";
        toast({ title: "Erro Crítico ao Cancelar", description: errorMessage, variant: "destructive" });
    } finally {
        setIsCancelling(false);
        setNoteToCancel(null);
        setJustificativa("");
    }
  };
  
  const handleConfirmVoid = async () => {
    if (!voidFormData.serie || !voidFormData.numero_inicial || !voidFormData.justificativa) {
        toast({ title: "Dados Incompletos", description: "Série, número inicial e justificativa são obrigatórios.", variant: "destructive" });
        return;
    }
     if (!db || !selectedStore) return;
    setIsVoiding(true);
     try {
        const settingsDoc = await getDoc(doc(db, "companySettings", selectedStore.id));
        if (!settingsDoc.exists() || !settingsDoc.data().focusNfeToken) {
            throw new Error("Token da API Focus NFe não configurado.");
        }
        const focusNfeToken = settingsDoc.data().focusNfeToken;

        const input: InutilizarNFeInput = {
            ...voidFormData,
            serie: Number(voidFormData.serie),
            numero_inicial: Number(voidFormData.numero_inicial),
            numero_final: Number(voidFormData.numero_final),
            justificativa: voidFormData.justificativa,
            focusNfeToken,
            storeId: selectedStore.id,
        };

        const result = await inutilizarNumeracaoNFe(input);

        if (result.success) {
            toast({ title: "Numeração Inutilizada!", description: result.message, className: "bg-emerald-600 text-white" });
            setIsVoidModalOpen(false);
            setVoidFormData({});
        } else {
            toast({ title: "Falha na Inutilização", description: result.message, variant: "destructive" });
        }
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Ocorreu um erro desconhecido.";
        toast({ title: "Erro Crítico ao Inutilizar", description: errorMessage, variant: "destructive" });
    } finally {
        setIsVoiding(false);
    }
  };
  
  const handleExportCSV = () => {
    if (fiscalNotes.length === 0) {
      toast({ title: "Nenhum dado para exportar", variant: "default" });
      return;
    }

    const headers = [
        "id", "nfeNumber", "series", "customerName", "status", "total", "issueDate", 
        "accessKey", "danfeUrl", "xmlUrl", "apiMessage", "requestPayload"
    ];
    
    let csvContent = headers.join(",") + "\n";

    fiscalNotes.forEach(note => {
        const cleanText = (text?: string) => `"${(text || "").replace(/"/g, '""').replace(/\n|\r/g, ' ')}"`;
        const row = [
            note.id || "",
            note.nfeNumber || "",
            note.series || "",
            cleanText(note.customerName),
            note.status || "",
            (note.total ?? 0).toFixed(2),
            format(new Date(note.issueDate), "yyyy-MM-dd HH:mm:ss"),
            note.accessKey || "",
            note.danfeUrl || "",
            note.xmlUrl || "",
            cleanText(note.apiMessage),
            cleanText(note.requestPayload)
        ];
        csvContent += row.join(",") + "\n";
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        const dateStr = format(new Date(), "yyyy-MM-dd");
        link.setAttribute("href", url);
        link.setAttribute("download", `relatorio_notas_fiscais_${dateStr}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
  };

  const globalLoading = isLoading || loadingStores;

  return (
    <div className="container mx-auto py-8 space-y-6">
      <PageHeader
        title="Histórico de NF-e"
        description={selectedStore ? `Gerencie as NF-e da loja: ${selectedStore.name}` : "Gerencie suas notas fiscais eletrônicas."}
        actionButton={
            <div className="flex gap-2">
                <Button asChild variant="default" disabled={globalLoading}>
                    <Link href="/notas-fiscais/nova">
                        <PlusCircle className="mr-2 h-4 w-4"/> Emitir NF-e Avulsa
                    </Link>
                </Button>
                 <Dialog open={isVoidModalOpen} onOpenChange={setIsVoidModalOpen}>
                    <DialogTrigger asChild>
                        <Button variant="outline" disabled={globalLoading}>
                            <ShieldOff className="mr-2 h-4 w-4"/> Inutilizar Numeração
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Inutilizar Faixa de Numeração</DialogTitle>
                            <DialogDescription>
                                Este processo é irreversível e deve ser usado para inutilizar números de notas que não foram e não serão utilizados, devido a uma quebra na sequência.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-3 gap-4">
                                <div className="space-y-1 col-span-1">
                                    <Label htmlFor="void-serie">Série*</Label>
                                    <Input id="void-serie" type="number" value={voidFormData.serie || ""} onChange={(e) => setVoidFormData(p => ({...p, serie: Number(e.target.value)}))} disabled={isVoiding} />
                                </div>
                                <div className="space-y-1 col-span-1">
                                    <Label htmlFor="void-numero_inicial">Nº Inicial*</Label>
                                    <Input id="void-numero_inicial" type="number" value={voidFormData.numero_inicial || ""} onChange={(e) => setVoidFormData(p => ({...p, numero_inicial: Number(e.target.value)}))} disabled={isVoiding} />
                                </div>
                                 <div className="space-y-1 col-span-1">
                                    <Label htmlFor="void-numero_final">Nº Final</Label>
                                    <Input id="void-numero_final" type="number" value={voidFormData.numero_final || ""} onChange={(e) => setVoidFormData(p => ({...p, numero_final: Number(e.target.value)}))} disabled={isVoiding} />
                                </div>
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="void-justificativa">Justificativa*</Label>
                                <Textarea id="void-justificativa" value={voidFormData.justificativa || ""} onChange={(e) => setVoidFormData(p => ({...p, justificativa: e.target.value}))} placeholder="Mínimo 15 caracteres" className="min-h-[100px]" disabled={isVoiding} />
                            </div>
                        </div>
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button variant="outline" disabled={isVoiding}>Cancelar</Button>
                            </DialogClose>
                            <Button onClick={handleConfirmVoid} disabled={isVoiding || !voidFormData.serie || !voidFormData.numero_inicial || (voidFormData.justificativa?.trim()?.length ?? 0) < 15}>
                                {isVoiding && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                Inutilizar
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                 </Dialog>
            </div>
        }
      />

      <Card className="mb-6 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-medium flex items-center gap-2">
            <Filter className="h-5 w-5 text-primary" />
            Filtros e Exportação
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-end">
          <div className="w-full md:w-auto">
             <label className="text-sm font-medium">Período</label>
             <DatePickerWithRange date={dateRange || { from: new Date(), to: new Date() }} onDateChange={setDateRange} />
          </div>
          <div className="w-full md:w-auto">
             <label className="text-sm font-medium">Status</label>
            <Select 
                value={statusFilter} 
                onValueChange={(value: FiscalNoteStatus | "all") => setStatusFilter(value)}
                disabled={!selectedStore || globalLoading}
            >
              <SelectTrigger className="w-full md:w-[180px] bg-card mt-1">
                <SelectValue placeholder="Filtrar por status..." />
              </SelectTrigger>
              <SelectContent className="bg-popover">
                <SelectItem value="all">Todos</SelectItem>
                {ALL_STATUSES.map(status => (
                  <SelectItem key={status} value={status} className="capitalize">{status.replace(/_/g, " ")}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="md:ml-auto flex gap-2">
            <Button variant="outline" disabled={globalLoading || fiscalNotes.length === 0} onClick={() => toast({ title: "Em desenvolvimento" })}>
                <FileText className="mr-2 h-4 w-4" /> Exportar PDF
            </Button>
            <Button variant="outline" disabled={globalLoading || fiscalNotes.length === 0} onClick={handleExportCSV}>
                <FileSpreadsheet className="mr-2 h-4 w-4" /> Exportar Excel (CSV)
            </Button>
          </div>
        </CardContent>
      </Card>

      {!selectedStore && !globalLoading ? (
          <div className="text-center text-muted-foreground py-12">
          <StoreIcon className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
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
          <CardHeader>
              <CardTitle>Notas Emitidas</CardTitle>
              <CardDescription>
                Lista de notas fiscais eletrônicas (NF-e) emitidas.
              </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <TooltipProvider>
              <Table>
              <TableHeader>
                  <TableRow>
                    <TableHead>Número</TableHead>
                    <TableHead>Data Emissão</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead className="text-center">Ações</TableHead>
                  </TableRow>
              </TableHeader>
              <TableBody>
                  {fiscalNotes.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Nenhuma nota fiscal encontrada para o período selecionado.</TableCell></TableRow>
                  ) : (
                  fiscalNotes.map((note) => {
                    const statusInfo = getStatusInfo(note.status);
                    const isRej = note.status === 'erro_autorizacao';
                    return (
                        <TableRow key={note.id}>
                            <TableCell className="font-mono text-xs">{note.nfeNumber || 'N/A'}</TableCell>
                            <TableCell>{format(new Date(note.issueDate), "dd/MM/yyyy HH:mm", { locale: ptBR })}</TableCell>
                            <TableCell className="max-w-[200px] truncate" title={note.customerName || "Não identificado"}>
                                {note.customerName || "Não identificado"}
                            </TableCell>
                            <TableCell>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Badge variant={statusInfo.variant} className="flex items-center w-fit gap-1.5 cursor-help">
                                            {statusInfo.icon} {statusInfo.text}
                                        </Badge>
                                    </TooltipTrigger>
                                    {note.apiMessage && (
                                    <TooltipContent className="bg-popover text-popover-foreground max-w-xs">
                                        <p>{note.apiMessage}</p>
                                    </TooltipContent>
                                    )}
                                </Tooltip>
                            </TableCell>
                            <TableCell className="text-right font-semibold text-primary">R$ {(note.total ?? 0).toFixed(2)}</TableCell>
                            <TableCell className="text-center space-x-1">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" className="h-8 w-8 p-0" disabled={isResubmittingId === note.id}>
                                            <span className="sr-only">Abrir menu</span>
                                            {isResubmittingId === note.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <MoreHorizontal className="h-4 w-4" />}
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="bg-popover">
                                        <DropdownMenuLabel>Ações</DropdownMenuLabel>
                                         {note.status === 'autorizado' && note.danfeUrl && (
                                            <DropdownMenuItem asChild><Link href={note.danfeUrl} target="_blank" rel="noopener noreferrer"><Eye className="mr-2 h-4 w-4" /> Ver DANFE</Link></DropdownMenuItem>
                                        )}
                                        {note.status === 'autorizado' && note.xmlUrl && (
                                            <DropdownMenuItem asChild><Link href={note.xmlUrl} target="_blank" rel="noopener noreferrer"><Download className="mr-2 h-4 w-4" /> Baixar XML</Link></DropdownMenuItem>
                                        )}
                                         {isRej && (
                                            <DropdownMenuItem onClick={() => handleResubmit(note)}><Repeat className="mr-2 h-4 w-4" /> Reenviar Nota</DropdownMenuItem>
                                        )}
                                         {note.status === 'autorizado' && (
                                            <>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem className="text-destructive focus:bg-destructive/10" onClick={() => { setNoteToCancel(note); setJustificativa(""); }}>
                                                <XCircle className="mr-2 h-4 w-4"/> Cancelar Nota
                                            </DropdownMenuItem>
                                            </>
                                        )}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </TableCell>
                        </TableRow>
                    )
                  })
                  )}
              </TableBody>
              </Table>
            </TooltipProvider>
          </CardContent>
          {fiscalNotes.length > 0 && (
              <CardFooter className="py-4 border-t">
              <p className="text-sm text-muted-foreground">Total de notas listadas: {fiscalNotes.length}</p>
              </CardFooter>
          )}
          </Card>
      )}

    <AlertDialog open={!!noteToCancel} onOpenChange={(open) => !open && setNoteToCancel(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Cancelar Nota Fiscal</AlertDialogTitle>
                <AlertDialogDescription>
                   Para cancelar a NF-e <span className="font-bold">#{noteToCancel?.nfeNumber}</span>, por favor, insira uma justificativa com no mínimo 15 caracteres.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="py-2">
                <Textarea
                    placeholder="Ex: Erro de digitação nos valores da nota"
                    value={justificativa}
                    onChange={(e) => setJustificativa(e.target.value)}
                    className="min-h-[100px]"
                    disabled={isCancelling}
                />
            </div>
            <AlertDialogFooter>
                <AlertDialogCancel disabled={isCancelling}>Voltar</AlertDialogCancel>
                <AlertDialogAction 
                    onClick={handleConfirmCancel}
                    disabled={isCancelling || justificativa.trim().length < 15}
                    className="bg-destructive hover:bg-destructive/90"
                >
                    {isCancelling ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                    Confirmar Cancelamento
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>

    </div>
  );
}

    