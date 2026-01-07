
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
import { PlusCircle, Edit, Trash2, Loader2, Store, Filter, FileSignature } from "lucide-react";
import type { Budget, BudgetStatus } from "@/lib/types";
import { BUDGET_STATUSES } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, deleteDoc, doc, Timestamp, query, where, orderBy } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import { format, parseISO } from 'date-fns';

export default function OrcamentosPage() {
  const router = useRouter();
  const [budgets, setBudgets] = React.useState<Budget[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [deletingBudgetId, setDeletingBudgetId] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<BudgetStatus | "all">("all");
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore } = useStore();

  const budgetsCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "budgets");
  }, [user, selectedStore]);

  const fetchBudgets = React.useCallback(async () => {
    if (!budgetsCollectionRef || !selectedStore) {
      setIsLoading(false);
      setBudgets([]);
      return;
    }
    setIsLoading(true);
    try {
      let q = query(budgetsCollectionRef, where("storeId", "==", selectedStore.id), orderBy("createdAt", "desc"));
      if (statusFilter !== "all") {
        q = query(q, where("status", "==", statusFilter));
      }
      const data = await getDocs(q);
      const fetchedBudgets: Budget[] = data.docs.map((doc) => {
        const docData = doc.data();
        return {
          ...(docData as Omit<Budget, 'id' | 'createdAt'>),
          id: doc.id,
          createdAt: (docData.createdAt as Timestamp)?.toDate() || new Date(),
        };
      });
      setBudgets(fetchedBudgets);
    } catch (error) {
      console.error("Error fetching budgets:", error);
      toast({ title: "Erro ao buscar orçamentos", description: "Tente recarregar a página.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [budgetsCollectionRef, selectedStore, toast, statusFilter]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchBudgets();
    } else {
      setIsLoading(false);
      setBudgets([]);
    }
  }, [user, selectedStore, fetchBudgets]);

  const handleDelete = async (budgetId: string) => {
    if (!selectedStore) {
        toast({ title: "Erro", description: "Nenhuma loja selecionada.", variant: "destructive" });
        return;
    }
    setDeletingBudgetId(budgetId);
    try {
      const budgetDoc = doc(db, "budgets", budgetId);
      await deleteDoc(budgetDoc);
      toast({ title: "Orçamento excluído!", description: "O orçamento foi removido com sucesso." });
      fetchBudgets();
    } catch (error) {
      console.error("Error deleting budget:", error);
      toast({ title: "Erro ao excluir", description: "Não foi possível remover o orçamento.", variant: "destructive" });
    } finally {
      setDeletingBudgetId(null);
    }
  };

  const getStatusBadgeVariant = (status: BudgetStatus) => {
    switch (status) {
      case "Pendente": return "outline";
      case "Aprovado": return "secondary";
      case "Faturado": return "default";
      case "Cancelado":
      case "Expirado":
        return "destructive";
      default: return "outline";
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
        title="Orçamentos"
        description={selectedStore ? `Gerencie os orçamentos da loja: ${selectedStore.name}` : "Gerencie seus orçamentos."}
        actionButton={
          <Button onClick={() => router.push('/orcamentos/novo')} className="bg-primary hover:bg-primary/90 text-primary-foreground" disabled={!selectedStore || isLoading}>
            <PlusCircle className="mr-2 h-4 w-4" /> Novo Orçamento
          </Button>
        }
      />
      
       <div className="mb-4 flex items-center gap-4">
        <Filter className="h-5 w-5 text-muted-foreground" />
        <Select 
            value={statusFilter} 
            onValueChange={(value: BudgetStatus | "all") => setStatusFilter(value)}
            disabled={!selectedStore || isLoading}
        >
          <SelectTrigger className="w-[180px] bg-card">
            <SelectValue placeholder="Filtrar por status..." />
          </SelectTrigger>
          <SelectContent className="bg-popover">
            <SelectItem value="all">Todos os Status</SelectItem>
            {BUDGET_STATUSES.map(status => (
              <SelectItem key={status} value={status}>{status}</SelectItem>
            ))}
          </SelectContent>
        </Select>
         {isLoading && selectedStore && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
      </div>

      {!selectedStore ? (
        <div className="text-center text-muted-foreground py-12">
          <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
          <p>Por favor, selecione uma loja para gerenciar os orçamentos.</p>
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
                    <TableHead>Cliente</TableHead>
                    <TableHead>Validade</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Total (R$)</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                </TableRow>
                </TableHeader>
                <TableBody>
                {budgets.length === 0 ? (
                    <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        Nenhum orçamento encontrado {statusFilter !== "all" ? `com o status "${statusFilter}"` : ""} para esta loja.
                    </TableCell>
                    </TableRow>
                ) : (
                    budgets.map((budget) => (
                    <TableRow key={budget.id}>
                        <TableCell>{new Date(budget.createdAt).toLocaleDateString()}</TableCell>
                        <TableCell className="font-medium">{budget.customerName || "Consumidor Final"}</TableCell>
                        <TableCell>{budget.validUntil ? format(parseISO(budget.validUntil), 'dd/MM/yyyy') : "N/A"}</TableCell>
                        <TableCell>
                            <Badge variant={getStatusBadgeVariant(budget.status)}>{budget.status}</Badge>
                        </TableCell>
                        <TableCell className="font-semibold">R$ {budget.total.toFixed(2)}</TableCell>
                        <TableCell className="text-right space-x-2">
                        <Button variant="outline" size="icon" onClick={() => router.push(`/orcamentos/${budget.id}/editar`)} disabled={!!deletingBudgetId} title="Editar Orçamento">
                            <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="destructive" size="icon" onClick={() => handleDelete(budget.id)} disabled={!!deletingBudgetId} title="Excluir Orçamento">
                           {deletingBudgetId === budget.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Trash2 className="h-4 w-4" />}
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
    </div>
  );
}
