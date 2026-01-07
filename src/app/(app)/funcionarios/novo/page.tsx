
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { EmployeeForm } from "@/components/employees/employee-form";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import type { Employee } from "@/lib/types"; 
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// The form data will be Omit<Employee, 'id' | 'storeId' | 'createdAt'>
// as these are handled server-side or by context
type EmployeeFormData = Omit<Employee, 'id' | 'storeId' | 'createdAt'>;

export default function NovoFuncionarioPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const { selectedStore, loadingStores } = useStore();
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const employeesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "employees");
  }, [user, selectedStore]);

  const handleSubmit = async (data: EmployeeFormData) => {
    if (!employeesCollectionRef || !selectedStore) {
      toast({ title: "Erro de Conexão ou Loja", description: "Não foi possível conectar ao banco de dados ou nenhuma loja selecionada.", variant: "destructive" });
      return;
    }
    setIsSubmitting(true);
    try {
      const employeeDataWithStoreAndTimestamp: Omit<Employee, 'id'> = {
        ...data,
        storeId: selectedStore.id,
        createdAt: serverTimestamp(),
      };
      await addDoc(employeesCollectionRef, employeeDataWithStoreAndTimestamp);
      toast({ title: "Funcionário Adicionado!", description: "Novo funcionário registrado com sucesso.", className: "bg-emerald-600 text-white" });
      router.push("/funcionarios");
    } catch (error) {
      console.error("Error adding employee:", error);
      toast({ title: "Erro ao Adicionar", description: "Não foi possível registrar o novo funcionário.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const coreDataLoading = authLoading || loadingStores;

  if (coreDataLoading) {
    return (
      <div className="container mx-auto py-8 flex justify-center items-center h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
         <p className="ml-4">
            {authLoading && "Verificando autenticação..."}
            {loadingStores && "Carregando dados da loja..."}
        </p>
      </div>
    );
  }

  if (!selectedStore) {
     return (
      <div className="container mx-auto py-8 flex flex-col justify-center items-center h-[calc(100vh-200px)]">
        <p className="mb-4 text-lg">Nenhuma loja selecionada.</p>
        <p className="text-muted-foreground">Por favor, selecione uma loja para adicionar funcionários.</p>
        <Button onClick={() => router.push('/selecionar-loja')} className="mt-4">
          Selecionar Loja
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Novo Funcionário"
        description="Preencha os dados para cadastrar um novo funcionário."
      />
      <Card className="shadow-xl overflow-hidden">
         <CardHeader>
            <CardTitle>Informações do Funcionário</CardTitle>
            <CardDescription>Forneça os detalhes do novo membro da equipe.</CardDescription>
        </CardHeader>
        <EmployeeForm
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          submitButtonText="Salvar Funcionário"
          onCancel={() => router.push("/funcionarios")}
          showCancelButton={true}
        />
      </Card>
    </div>
  );
}
