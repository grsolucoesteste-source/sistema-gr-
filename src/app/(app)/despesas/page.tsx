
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, PlusCircle, Edit, Trash2, Loader2, Store, Wallet, Upload, FileText } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { Expense, ExpenseCategoryType, ExpensePaymentMethodType } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { db, storage } from "@/lib/firebase";
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, Timestamp, serverTimestamp, query, where, orderBy, setDoc } from "firebase/firestore";
import { ref as storageRef, uploadBytesResumable, getDownloadURL, deleteObject } from "firebase/storage";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import Link from "next/link";


type ExpenseFormData = Omit<Expense, 'id' | 'storeId' | 'userId' | 'createdAt'>;

const EXPENSE_CATEGORIES: ExpenseCategoryType[] = ["Aluguel", "Salários", "Fornecedores", "Marketing", "Contas (Água, Luz, Internet)", "Impostos", "Material de Escritório", "Manutenção", "Transporte", "Viagens", "Outras"];
const EXPENSE_PAYMENT_METHODS: ExpensePaymentMethodType[] = ["Pix", "Cartão de Crédito", "Cartão de Débito", "Dinheiro", "Transferência Bancária", "Boleto"];

const formatCurrencyForInput = (value: number | undefined): string => {
  if (value === undefined || value === null || isNaN(value)) {
    return '';
  }
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};


export default function DespesasPage() {
  const router = useRouter();
  const [expenses, setExpenses] = React.useState<Expense[]>([]);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingExpense, setEditingExpense] = React.useState<Expense | null>(null);
  
  const defaultFormData: Partial<ExpenseFormData> = {
    description: "",
    amount: 0,
    category: EXPENSE_CATEGORIES[0],
    paymentMethod: EXPENSE_PAYMENT_METHODS[0],
    expenseDate: format(new Date(), 'yyyy-MM-dd'),
    notes: "",
  };
  const [formData, setFormData] = React.useState<Partial<ExpenseFormData>>(defaultFormData);

  const [isLoading, setIsLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore } = useStore();
  
  const [receiptFile, setReceiptFile] = React.useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = React.useState<number>(0);


  const expensesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "expenses");
  }, [user, selectedStore]);

  const fetchExpenses = React.useCallback(async () => {
    if (!expensesCollectionRef || !selectedStore) {
      setIsLoading(false);
      setExpenses([]);
      return;
    }
    setIsLoading(true);
    try {
      const q = query(expensesCollectionRef, where("storeId", "==", selectedStore.id), orderBy("expenseDate", "desc"));
      const data = await getDocs(q);
      const fetchedExpenses: Expense[] = data.docs.map((doc) => {
        const docData = doc.data();
        return {
          ...(docData as Omit<Expense, 'id' | 'createdAt' | 'expenseDate'>),
          id: doc.id,
          expenseDate: docData.expenseDate, // Keep as string from Firestore
          createdAt: (docData.createdAt as Timestamp)?.toDate()?.toISOString() || new Date().toISOString(),
        };
      });
      setExpenses(fetchedExpenses);
    } catch (error) {
      console.error("Error fetching expenses:", error);
      toast({ title: "Erro ao buscar despesas", description: "Tente recarregar a página.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [expensesCollectionRef, selectedStore, toast]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchExpenses();
    } else {
      setIsLoading(false);
      setExpenses([]);
    }
  }, [user, selectedStore, fetchExpenses]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'amount') {
      const cleanedValue = value.replace(/\D/g, '');
      if (cleanedValue === '') {
        setFormData(prev => ({ ...prev, [name]: undefined }));
      } else {
        const numberValue = parseFloat(cleanedValue) / 100;
        setFormData(prev => ({ ...prev, [name]: numberValue }));
      }
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSelectChange = (name: keyof ExpenseFormData, value: string) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };
  
  const handleDateChange = (date: Date | undefined) => {
    if (date) {
      setFormData(prev => ({ ...prev, expenseDate: format(date, 'yyyy-MM-dd') }));
    }
  };
  
  const handleReceiptFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type === "application/pdf") {
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        toast({ title: "Arquivo muito grande", description: "O PDF não pode exceder 5MB.", variant: "destructive"});
        e.target.value = "";
        return;
      }
      setReceiptFile(file);
    } else if (file) {
      toast({ title: "Formato inválido", description: "Por favor, selecione um arquivo PDF.", variant: "destructive"});
      setReceiptFile(null);
      if (e.target) e.target.value = "";
    } else {
      setReceiptFile(null);
    }
  };

  const handleSubmit = async () => {
    if (!formData.description?.trim()) { toast({ title: "Erro de Validação", description: "A descrição da despesa é obrigatória.", variant: "destructive" }); return; }
    if (formData.amount === undefined || isNaN(formData.amount) || formData.amount <= 0) { toast({ title: "Erro de Validação", description: "O valor da despesa deve ser maior que zero.", variant: "destructive" }); return; }
    if (!formData.expenseDate) { toast({ title: "Erro de Validação", description: "A data da despesa é obrigatória.", variant: "destructive" }); return; }
    if (!expensesCollectionRef || !selectedStore || !user) { toast({ title: "Erro", description: "Não foi possível conectar ao banco de dados, ou loja/usuário não selecionado(a).", variant: "destructive" }); return; }

    setIsSubmitting(true);
    setUploadProgress(0);

    try {
      let docId = editingExpense?.id;
      let expenseData: Omit<Expense, 'id'> = {
        storeId: selectedStore.id,
        userId: user.uid,
        description: formData.description,
        amount: Number(formData.amount),
        category: formData.category || EXPENSE_CATEGORIES[0],
        paymentMethod: formData.paymentMethod || EXPENSE_PAYMENT_METHODS[0],
        expenseDate: formData.expenseDate,
        notes: formData.notes || "",
        receiptUrl: editingExpense?.receiptUrl,
        receiptFileName: editingExpense?.receiptFileName,
        createdAt: editingExpense ? editingExpense.createdAt : serverTimestamp(),
      };

      if (!editingExpense) {
        const newDocRef = doc(expensesCollectionRef);
        docId = newDocRef.id;
        await setDoc(newDocRef, expenseData);
      } else {
        await updateDoc(doc(db, "expenses", docId!), expenseData as Partial<Expense>);
      }
      
      if (receiptFile && docId) {
        const receiptRefPath = `expense_receipts/${selectedStore.id}/${docId}/${receiptFile.name}`;
        const receiptSRef = storageRef(storage, receiptRefPath);
        const uploadTask = uploadBytesResumable(receiptSRef, receiptFile);

        const downloadURL = await new Promise<string>((resolve, reject) => {
          uploadTask.on('state_changed',
            (snapshot) => setUploadProgress((snapshot.bytesTransferred / snapshot.totalBytes) * 100),
            reject,
            async () => {
              try {
                const url = await getDownloadURL(uploadTask.snapshot.ref);
                if (editingExpense?.receiptUrl && editingExpense.receiptUrl !== url) {
                  try { await deleteObject(storageRef(storage, editingExpense.receiptUrl)); } catch (e) { console.warn("Old receipt deletion failed:", e); }
                }
                resolve(url);
              } catch (urlError) { reject(urlError); }
            }
          );
        });

        await updateDoc(doc(db, "expenses", docId), {
          receiptUrl: downloadURL,
          receiptFileName: receiptFile.name,
        });
      }

      toast({ title: editingExpense ? "Despesa atualizada!" : "Despesa adicionada!", description: editingExpense ? "Os dados da despesa foram salvos." : "Nova despesa registrada com sucesso." });
      fetchExpenses();
      closeModal();
    } catch (error) {
      console.error("Error submitting expense:", error);
      toast({ title: "Erro ao salvar", description: "Não foi possível salvar os dados da despesa.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
      setUploadProgress(0);
    }
  };


  const openModal = (expense?: Expense) => {
    setReceiptFile(null);
    setUploadProgress(0);
    if (expense) {
      setEditingExpense(expense);
      setFormData({ 
        description: expense.description,
        amount: expense.amount,
        category: expense.category,
        paymentMethod: expense.paymentMethod,
        expenseDate: expense.expenseDate,
        notes: expense.notes,
        receiptUrl: expense.receiptUrl,
        receiptFileName: expense.receiptFileName,
      });
    } else {
      setEditingExpense(null);
      setFormData(defaultFormData);
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingExpense(null);
    setFormData(defaultFormData);
    setReceiptFile(null);
    setUploadProgress(0);
  };

  const handleDelete = async (expenseId: string) => {
    if (!selectedStore) return;
    setIsSubmitting(true); 
    try {
      const expenseDoc = doc(db, "expenses", expenseId);
      await deleteDoc(expenseDoc);
      toast({ title: "Despesa excluída!", description: "A despesa foi removida com sucesso." });
      fetchExpenses();
    } catch (error) {
      console.error("Error deleting expense:", error);
      toast({ title: "Erro ao excluir", description: "Não foi possível remover a despesa.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  if (isLoading && !selectedStore) {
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
        title="Gestão de Despesas"
        description={selectedStore ? `Registre e acompanhe as despesas da loja: ${selectedStore.name}` : "Registre e acompanhe suas despesas."}
        actionButton={
          <Button onClick={() => openModal()} className="bg-primary hover:bg-primary/90 text-primary-foreground" disabled={!selectedStore || isLoading}>
            <PlusCircle className="mr-2 h-4 w-4" /> Nova Despesa
          </Button>
        }
      />

      {!selectedStore ? (
        <div className="text-center text-muted-foreground py-12">
          <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
          <p>Por favor, selecione uma loja para gerenciar as despesas.</p>
          <Button onClick={() => router.push('/selecionar-loja')} className="mt-6">
            Selecionar Loja
          </Button>
        </div>
      ) : isLoading ? (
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
                    <TableHead>Descrição</TableHead>
                    <TableHead>Categoria</TableHead>
                    <TableHead>Forma Pgto.</TableHead>
                    <TableHead className="text-right">Valor (R$)</TableHead>
                    <TableHead className="text-center">Comprovante</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                </TableRow>
                </TableHeader>
                <TableBody>
                {expenses.length === 0 ? (
                    <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                        Nenhuma despesa registrada para esta loja.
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
                        <TableCell className="text-center">
                            {expense.receiptUrl ? (
                                <Button asChild variant="outline" size="icon" title={expense.receiptFileName || "Ver comprovante"}>
                                    <Link href={expense.receiptUrl} target="_blank" rel="noopener noreferrer">
                                        <FileText className="h-4 w-4"/>
                                    </Link>
                                </Button>
                            ) : null}
                        </TableCell>
                        <TableCell className="text-right space-x-2">
                        <Button variant="outline" size="icon" onClick={() => openModal(expense)} disabled={isSubmitting}>
                            <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="destructive" size="icon" onClick={() => handleDelete(expense.id)} disabled={isSubmitting}>
                            {isSubmitting && editingExpense?.id === expense.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Trash2 className="h-4 w-4" />}
                        </Button>
                        </TableCell>
                    </TableRow>
                    ))
                )}
                </TableBody>
            </Table>
            </CardContent>
        </Card>
      )}

      {/* Manual Expense Modal */}
      <Dialog open={isModalOpen} onOpenChange={(isOpen) => { if (!isOpen) closeModal(); else setIsModalOpen(isOpen);}}>
        <DialogContent className="sm:max-w-lg bg-card">
          <DialogHeader>
            <DialogTitle className="font-headline">{editingExpense ? "Editar Despesa" : "Nova Despesa"}</DialogTitle>
            <DialogDescription>
              {editingExpense ? "Atualize os detalhes da despesa." : "Adicione uma nova despesa."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto pr-2">
            <div className="space-y-1.5">
              <Label htmlFor="description">Descrição*</Label>
              <Input id="description" name="description" value={formData.description || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
            </div>
            <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                    <Label htmlFor="amount">Valor (R$)*</Label>
                    <Input id="amount" name="amount" type="text" value={formatCurrencyForInput(formData.amount)} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} placeholder="0,00" />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="expenseDate">Data da Despesa*</Label>
                    <Popover>
                        <PopoverTrigger asChild>
                        <Button
                            variant={"outline"}
                            className={`w-full justify-start text-left font-normal bg-input ${!formData.expenseDate && "text-muted-foreground"}`}
                            disabled={isSubmitting}
                        >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {formData.expenseDate ? format(parseISO(formData.expenseDate), "PPP", { locale: ptBR }) : <span>Escolha uma data</span>}
                        </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0 bg-popover" align="start">
                        <Calendar
                            mode="single"
                            selected={formData.expenseDate ? parseISO(formData.expenseDate) : undefined}
                            onSelect={handleDateChange}
                            initialFocus
                            locale={ptBR}
                            disabled={isSubmitting}
                        />
                        </PopoverContent>
                    </Popover>
                </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="category">Categoria*</Label>
              <Select value={formData.category} onValueChange={(v) => handleSelectChange('category', v)} disabled={isSubmitting}>
                <SelectTrigger className="bg-input"><SelectValue placeholder="Selecione uma categoria" /></SelectTrigger>
                <SelectContent className="bg-popover">
                  {EXPENSE_CATEGORIES.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="paymentMethod">Forma de Pagamento*</Label>
              <Select value={formData.paymentMethod} onValueChange={(v) => handleSelectChange('paymentMethod', v)} disabled={isSubmitting}>
                <SelectTrigger className="bg-input"><SelectValue placeholder="Selecione uma forma de pagamento" /></SelectTrigger>
                <SelectContent className="bg-popover">
                  {EXPENSE_PAYMENT_METHODS.map(pm => <SelectItem key={pm} value={pm}>{pm}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notes">Observações</Label>
              <Textarea id="notes" name="notes" value={formData.notes || ""} onChange={handleInputChange} className="bg-input min-h-[80px]" disabled={isSubmitting} />
            </div>
             <div className="space-y-1.5">
              <Label htmlFor="receiptFile">Anexar Comprovante (PDF)</Label>
              <Input id="receiptFile" type="file" accept=".pdf" onChange={handleReceiptFileChange} className="bg-input file:text-primary file:font-semibold" disabled={isSubmitting} />
              {isSubmitting && uploadProgress > 0 && uploadProgress < 100 && (
                  <div className="w-full bg-muted rounded-full h-1.5 mt-1">
                      <div className="bg-primary h-1.5 rounded-full" style={{ width: `${uploadProgress}%` }}></div>
                  </div>
              )}
              {editingExpense?.receiptFileName && !receiptFile && (
                  <div className="text-xs text-muted-foreground pt-1">
                    Arquivo atual: <Link href={editingExpense.receiptUrl!} target="_blank" className="underline text-primary">{editingExpense.receiptFileName}</Link>
                  </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" onClick={closeModal} disabled={isSubmitting}>Cancelar</Button>
            </DialogClose>
            <Button onClick={handleSubmit} className="bg-primary hover:bg-primary/90 text-primary-foreground" disabled={isSubmitting}>
               {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {editingExpense ? "Salvar Alterações" : "Adicionar Despesa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
