
"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { EmployeeForm } from "@/components/employees/employee-form";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import type { Employee } from "@/lib/types";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";

type EmployeeFormData = Omit<Employee, 'id' | 'storeId' | 'createdAt'>;

export default function EditarFuncionarioPage() {
  const params = useParams();
  const employeeId = params.employeeId as string;
  const router = useRouter();
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const { selectedStore, loadingStores } = useStore();

  const [employee, setEmployee] = React.useState<Employee | null>(null);
  const [isLoadingData, setIsLoadingData] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (authLoading || loadingStores || !selectedStore) return;

    if (!user) {
      setIsLoadingData(false);
      router.replace("/login");
      return;
    }

    if (employeeId && selectedStore) {
      const fetchEmployee = async () => {
        setIsLoadingData(true);
        try {
          const employeeDocRef = doc(db, "employees", employeeId);
          const employeeDocSnap = await getDoc(employeeDocRef);

          if (employeeDocSnap.exists()) {
            const employeeData = employeeDocSnap.data() as Employee;
            if (employeeData.storeId === selectedStore.id) {
              setEmployee({
                ...employeeData,
                id: employeeDocSnap.id,
                birthDate: employeeData.birthDate
                  ? typeof employeeData.birthDate === 'string'
                    ? employeeData.birthDate
                    : new Date(employeeData.birthDate).toISOString().split('T')[0]
                  : undefined,
                admissionDate: employeeData.admissionDate
                  ? typeof employeeData.admissionDate === 'string'
                    ? employeeData.admissionDate
                    : new Date(employeeData.admissionDate).toISOString().split('T')[0]
                  : undefined,
              });
            } else {
              toast({ title: "Erro", description: "Funcionário não encontrado nesta loja.", variant: "destructive" });
              router.replace("/funcionarios");
            }
          } else {
            toast({ title: "Erro", description: "Funcionário não encontrado.", variant: "destructive" });
            router.replace("/funcionarios");
          }
        } catch (error) {
          console.error("Error fetching employee:", error);
          toast({ title: "Erro ao Carregar", description: "Não foi possível carregar os dados do funcionário.", variant: "destructive" });
          router.replace("/funcionarios");
        } finally {
          setIsLoadingData(false);
        }
      };
      fetchEmployee();
    } else {
      setIsLoadingData(false);
      if (!employeeId) toast({ title: "Erro", description: "ID do funcionário não fornecido.", variant: "destructive" });
      if (!selectedStore) toast({ title: "Erro", description: "Nenhuma loja selecionada.", variant: "destructive" });
      router.replace("/funcionarios");
    }
  }, [employeeId, user, authLoading, selectedStore, loadingStores, router, toast]);

  const handleSubmit = async (data: EmployeeFormData) => {
    if (!user || !selectedStore) {
      toast({ title: "Erro de Autenticação/Loja", variant: "destructive" });
      return;
    }
    if (!employeeId) {
      toast({ title: "Erro", description: "ID do funcionário não encontrado.", variant: "destructive" });
      return;
    }
    setIsSubmitting(true);
    try {
      const employeeDocRef = doc(db, "employees", employeeId);
      await updateDoc(employeeDocRef, data as Partial<Omit<Employee, 'storeId' | 'createdAt'>>);
      toast({ title: "Funcionário Atualizado!", description: "Os dados do funcionário foram salvos.", className: "bg-emerald-600 text-white" });
      router.push("/funcionarios");
    } catch (error) {
      console.error("Error updating employee:", error);
      toast({ title: "Erro ao Atualizar", description: "Não foi possível salvar as alterações.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const showLoader = authLoading || loadingStores || isLoadingData || !selectedStore;

  if (showLoader) {
    return (
      <div className="container mx-auto py-8 flex justify-center items-center h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-4">
          {authLoading && "Verificando autenticação..."}
          {!authLoading && loadingStores && "Carregando dados da loja..."}
          {!authLoading && !loadingStores && !selectedStore && "Aguardando seleção de loja..."}
          {!authLoading && !loadingStores && selectedStore && isLoadingData && "Carregando dados..."}
        </p>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="container mx-auto py-8 flex flex-col justify-center items-center h-[calc(100vh-200px)]">
        <p className="mb-4">Funcionário não encontrado ou erro ao carregar.</p>
        <Button onClick={() => router.replace("/funcionarios")} variant="outline">
          Voltar para Funcionários
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Editar Funcionário"
        description="Atualize os dados do funcionário selecionado."
      />
      <Card className="shadow-xl overflow-hidden">
        <CardHeader>
          <CardTitle>Informações do Funcionário</CardTitle>
          <CardDescription>Modifique os detalhes do membro da equipe.</CardDescription>
        </CardHeader>
        <EmployeeForm
          initialData={employee}
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          submitButtonText="Salvar Alterações"
          onCancel={() => router.push("/funcionarios")}
          showCancelButton={true}
        />
      </Card>
    </div>
  );
}
