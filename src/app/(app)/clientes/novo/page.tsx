
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CustomerForm } from "@/components/customers/customer-form";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, addDoc } from "firebase/firestore";
import type { Customer } from "@/lib/types"; 
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type CustomerFormData = Omit<Customer, 'id' | 'storeId'>;

export default function NovoClientePage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const { selectedStore, loadingStores } = useStore();
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const customersCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    // Assuming top-level 'customers' collection
    return collection(db, "customers");
  }, [user, selectedStore]);

  const handleSubmit = async (data: CustomerFormData) => {
    if (!customersCollectionRef || !selectedStore) {
      toast({ title: "Erro de Conexão ou Loja", description: "Não foi possível conectar ao banco de dados ou nenhuma loja selecionada.", variant: "destructive" });
      return;
    }
    setIsSubmitting(true);
    try {
      const customerDataWithStore: Omit<Customer, 'id'> = {
        ...data,
        storeId: selectedStore.id,
      };
      await addDoc(customersCollectionRef, customerDataWithStore);
      toast({ title: "Cliente Adicionado!", description: "Novo cliente registrado com sucesso." });
      router.push("/clientes");
    } catch (error) {
      console.error("Error adding customer:", error);
      toast({ title: "Erro ao Adicionar", description: "Não foi possível registrar o novo cliente.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  if (authLoading || loadingStores) {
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
        <p className="text-muted-foreground">Por favor, selecione uma loja para continuar.</p>
        <Button onClick={() => router.push('/selecionar-loja')} className="mt-4">
          Selecionar Loja
        </Button>
      </div>
    );
  }


  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Novo Cliente"
        description="Preencha os dados para cadastrar um novo cliente."
      />
      <Card className="shadow-xl overflow-hidden">
        <CustomerForm
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          submitButtonText="Salvar Cliente"
          onCancel={() => router.push("/clientes")}
          showCancelButton={true}
        />
      </Card>
    </div>
  );
}
