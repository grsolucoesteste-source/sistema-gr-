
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PlusCircle, Edit, Trash2, Loader2, Store, UsersRound } from "lucide-react";
import type { Employee, EmployeeStatus } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle as ShadcnCardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, deleteDoc, doc, query, where, orderBy } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";

const ALL_STATUSES_EMPLOYEE: EmployeeStatus[] = ["Ativo", "Inativo", "Afastado"];

export default function FuncionariosPage() {
  const router = useRouter();
  const [employees, setEmployees] = React.useState<Employee[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [deletingEmployeeId, setDeletingEmployeeId] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<EmployeeStatus | "all">("all");
  const [searchTerm, setSearchTerm] = React.useState("");
  const { toast } = useToast();
  const { user, employee } = useAuth();
  const { selectedStore, loadingStores } = useStore();

  const isManager = employee?.role === 'Gerente';

  const employeesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "employees");
  }, [user, selectedStore]);

  const fetchEmployees = React.useCallback(async () => {
    if (!employeesCollectionRef || !selectedStore) {
      setIsLoading(false);
      setEmployees([]);
      return;
    }
    setIsLoading(true);
    try {
      let q = query(employeesCollectionRef, where("storeId", "==", selectedStore.id), orderBy("name"));
      if (statusFilter !== "all") {
        q = query(q, where("status", "==", statusFilter));
      }
      const data = await getDocs(q);
      const fetchedEmployees: Employee[] = data.docs.map((doc) => ({
        ...(doc.data() as Omit<Employee, 'id' | 'createdAt'>),
        id: doc.id,
        createdAt: doc.data().createdAt?.toDate() || new Date(), // Ensure createdAt is a Date
      }));
      setEmployees(fetchedEmployees);
    } catch (error) {
      console.error("Error fetching employees:", error);
      toast({ title: "Erro ao buscar funcionários", description: "Tente recarregar a página.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [employeesCollectionRef, selectedStore, toast, statusFilter]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchEmployees();
    } else {
      setIsLoading(false);
      setEmployees([]);
    }
  }, [user, selectedStore, fetchEmployees]);

  const handleDelete = async (employeeId: string) => {
    if (!selectedStore) {
        toast({ title: "Erro", description: "Nenhuma loja selecionada.", variant: "destructive" });
        return;
    }
    setDeletingEmployeeId(employeeId);
    try {
      const employeeDoc = doc(db, "employees", employeeId);
      await deleteDoc(employeeDoc);
      toast({ title: "Funcionário excluído!", description: "O funcionário foi removido com sucesso." });
      fetchEmployees(); 
    } catch (error) {
      console.error("Error deleting employee:", error);
      toast({ title: "Erro ao excluir", description: "Não foi possível remover o funcionário.", variant: "destructive" });
    } finally {
      setDeletingEmployeeId(null);
    }
  };

  const getStatusBadgeVariant = (status: EmployeeStatus) => {
    switch (status) {
      case "Ativo": return "default";
      case "Inativo": return "destructive";
      case "Afastado": return "secondary";
      default: return "outline";
    }
  };
  
  const globalLoading = isLoading || loadingStores;

  const filteredEmployees = employees.filter(employee => 
    employee.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (employee.email && employee.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (employee.role && employee.role.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (employee.cpf && employee.cpf.includes(searchTerm))
  );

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
        title="Funcionários"
        description={selectedStore ? `Gerencie os funcionários da loja: ${selectedStore.name}` : "Gerencie sua equipe."}
        actionButton={
          <Button 
            onClick={() => router.push('/funcionarios/novo')} 
            className="bg-primary hover:bg-primary/90 text-primary-foreground" 
            disabled={!selectedStore || globalLoading || !isManager}
            title={!isManager ? "Apenas Gerentes podem adicionar funcionários" : "Adicionar novo funcionário"}
          >
            <PlusCircle className="mr-2 h-4 w-4" /> Novo Funcionário
          </Button>
        }
      />
      
      <Card className="mb-6 shadow-md">
        <CardHeader className="p-4 border-b">
          <ShadcnCardTitle className="text-lg font-medium">Filtros e Busca</ShadcnCardTitle>
        </CardHeader>
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-grow w-full md:w-auto">
            <Label htmlFor="searchTerm" className="mb-1 block text-sm font-medium">Buscar Funcionário</Label>
            <Input 
              id="searchTerm" 
              placeholder="Nome, e-mail, cargo, CPF..." 
              value={searchTerm} 
              onChange={(e) => setSearchTerm(e.target.value)} 
              className="bg-input h-10"
              disabled={!selectedStore || globalLoading}
            />
          </div>
          <div className="w-full md:w-auto md:min-w-[200px]">
            <Label htmlFor="statusFilter" className="mb-1 block text-sm font-medium">Filtrar por Situação:</Label>
            <Select 
                value={statusFilter} 
                onValueChange={(value: EmployeeStatus | "all") => setStatusFilter(value)}
                disabled={!selectedStore || globalLoading}
            >
              <SelectTrigger id="statusFilter" className="w-full md:w-[180px] bg-input h-10">
                <SelectValue placeholder="Filtrar por status..." />
              </SelectTrigger>
              <SelectContent className="bg-popover">
                <SelectItem value="all">Todos</SelectItem>
                {ALL_STATUSES_EMPLOYEE.map(status => (
                   <SelectItem key={status} value={status}>{status}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {globalLoading && selectedStore && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
        </CardContent>
      </Card>

      {!selectedStore ? (
        <div className="text-center text-muted-foreground py-12">
          <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
          <p>Por favor, selecione uma loja para visualizar os funcionários.</p>
          <Button onClick={() => router.push('/selecionar-loja')} className="mt-6">
            Selecionar Loja
          </Button>
        </div>
      ) : globalLoading ? (
         <div className="flex justify-center items-center h-[calc(100vh-400px)]"> 
           <Loader2 className="h-12 w-12 animate-spin text-primary" />
         </div>
      ) : !globalLoading && filteredEmployees.length === 0 ? (
        <div className="text-center text-muted-foreground py-12">
          <UsersRound className="h-16 w-16 mx-auto mb-4 text-primary" />
          Nenhum funcionário encontrado {statusFilter !== "all" || searchTerm ? `com os filtros aplicados` : ""} para esta loja.
        </div>
      ) : (
        <Card className="shadow-xl">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Telefone</TableHead>
                  <TableHead>Cargo</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEmployees.map((employee) => (
                  <TableRow key={employee.id}>
                    <TableCell className="font-medium">{employee.name}</TableCell>
                    <TableCell>{employee.email || "-"}</TableCell>
                    <TableCell>{employee.phone || "-"}</TableCell>
                    <TableCell>{employee.role}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusBadgeVariant(employee.status)}>{employee.status}</Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button 
                        variant="outline" 
                        size="icon" 
                        onClick={() => router.push(`/funcionarios/${employee.id}/editar`)} 
                        disabled={!!deletingEmployeeId || !isManager}
                        title={!isManager ? "Apenas Gerentes podem editar" : "Editar Funcionário"}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="destructive" 
                        size="icon" 
                        onClick={() => handleDelete(employee.id)} 
                        disabled={!!deletingEmployeeId || !isManager}
                        title={!isManager ? "Apenas Gerentes podem excluir" : "Excluir Funcionário"}
                      >
                        {deletingEmployeeId === employee.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Trash2 className="h-4 w-4" />}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
